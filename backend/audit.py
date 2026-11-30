"""Sanitized security audit logger (R10) backed by Amazon DynamoDB (persistent) or SQLite fallback and CloudWatch Logs."""

from __future__ import annotations

import json
import re
import sqlite3
import threading
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List, Optional

import boto3
from boto3.dynamodb.conditions import Attr, Key
from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError, ProfileNotFound

from config import get_boto_session, settings
from models import ActivityEvent

_SENSITIVE_SCRUB_PATTERNS = [
    (re.compile(r"\b\d{3}-\d{2}-\d{4}\b"), "[REDACTED-TAX-ID]"),
    (re.compile(r"\b(?:SYN|SSN)[:\-]?\d{3,9}\b", re.IGNORECASE), "[REDACTED-ID]"),
    (re.compile(r"\$\s?\d{2,3},\d{3}(?:\.\d{2})?"), "[REDACTED-COMPENSATION]"),
    (re.compile(r"(?:base_salary|annual_bonus|salary|routing_last4)\s*[:=]\s*[^\s,;]+", re.IGNORECASE), "[REDACTED-FIELD]"),
    (re.compile(r"s3://[a-z0-9.\-]+/", re.IGNORECASE), "s3://[redacted-bucket]/"),
    (re.compile(r"arn:aws:[a-z0-9\-]+:[a-z0-9\-]*:\d{12}:[^\s,;\"']+", re.IGNORECASE), "[redacted-aws-arn]"),
    (re.compile(r"\b\d{12}\b"), "[redacted-aws-account]"),
    (re.compile(r"(?:[A-Za-z0-9+/]{32,}={0,2})"), "[REDACTED-ENCODED-PAYLOAD]"),
]


def scrub_sensitive_text(text: str, max_len: int = 400) -> str:
    """Remove PII, compensation numbers, or confidential payload fragments before logging (R10)."""
    cleaned = text or ""
    for pattern, replacement in _SENSITIVE_SCRUB_PATTERNS:
        cleaned = pattern.sub(replacement, cleaned)
    cleaned = " ".join(cleaned.split())
    if len(cleaned) > max_len:
        cleaned = cleaned[: max_len - 3] + "..."
    return cleaned


class AuditLogger:
    """Thread-safe security event recorder backed by DynamoDB (stateless) or local SQLite."""

    def __init__(
        self,
        db_path: Optional[str] = None,
        dynamodb_table: Optional[str] = None,
    ) -> None:
        self._lock = threading.Lock()
        self._db_path = Path(db_path or settings.redacted_audit_db_path)
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._dynamodb_table_override = dynamodb_table
        self._cw_sequence_token: Optional[str] = None
        self._init_db()

    @property
    def _table_name(self) -> str:
        if self._dynamodb_table_override is not None:
            return self._dynamodb_table_override.strip()
        return (settings.audit_dynamodb_table or "").strip()

    def _get_ddb_table(self) -> Any:
        ddb = get_boto_session().resource("dynamodb", region_name=settings.aws_region)
        return ddb.Table(self._table_name)

    def set_db_path(self, db_path: str) -> None:
        with self._lock:
            self._db_path = Path(db_path)
            self._db_path.parent.mkdir(parents=True, exist_ok=True)
            self._init_db()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(str(self._db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_db(self) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS security_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    timestamp TEXT NOT NULL,
                    request_id TEXT NOT NULL,
                    user_id TEXT NOT NULL,
                    user_role TEXT NOT NULL,
                    operation TEXT NOT NULL,
                    access_decision TEXT NOT NULL,
                    triggered_rule TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    doc_id TEXT,
                    tool_name TEXT,
                    aws_trace_id TEXT
                )
                """
            )
            conn.commit()

    def log_event(
        self,
        *,
        request_id: str,
        user_id: str,
        user_role: str,
        operation: str,
        access_decision: str,
        triggered_rule: str,
        reason: str,
        doc_id: Optional[str] = None,
        tool_name: Optional[str] = None,
        aws_trace_id: Optional[str] = None,
        emit_cloudwatch: bool = True,
    ) -> ActivityEvent:
        now = datetime.now(timezone.utc)
        ts = now.isoformat()
        safe_reason = scrub_sensitive_text(reason)
        safe_op = scrub_sensitive_text(operation, max_len=120)
        event_id = int(now.timestamp() * 1_000_000)

        ddb_written = False
        if self._table_name:
            ddb_written = self._put_dynamodb_event(
                event_id=event_id,
                ts=ts,
                request_id=request_id,
                user_id=user_id,
                user_role=user_role,
                operation=safe_op,
                access_decision=access_decision,
                triggered_rule=triggered_rule,
                reason=safe_reason,
                doc_id=doc_id,
                tool_name=tool_name,
                aws_trace_id=aws_trace_id,
            )

        if not ddb_written:
            with self._lock:
                with self._connect() as conn:
                    cur = conn.execute(
                        """
                        INSERT INTO security_events (
                            timestamp, request_id, user_id, user_role, operation,
                            access_decision, triggered_rule, reason, doc_id, tool_name, aws_trace_id
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            ts,
                            request_id,
                            user_id,
                            user_role,
                            safe_op,
                            access_decision,
                            triggered_rule,
                            safe_reason,
                            doc_id,
                            tool_name,
                            aws_trace_id,
                        ),
                    )
                    event_id = int(cur.lastrowid or 0)
                    conn.commit()

        event = ActivityEvent(
            id=event_id,
            timestamp=ts,
            request_id=request_id,
            user_id=user_id,
            user_role=user_role,
            operation=safe_op,
            access_decision=access_decision,  # type: ignore[arg-type]
            triggered_rule=triggered_rule,
            reason=safe_reason,
            doc_id=doc_id,
            tool_name=tool_name,
            aws_trace_id=aws_trace_id,
        )

        if emit_cloudwatch:
            self._ship_to_cloudwatch(event)

        return event

    def _put_dynamodb_event(
        self,
        *,
        event_id: int,
        ts: str,
        request_id: str,
        user_id: str,
        user_role: str,
        operation: str,
        access_decision: str,
        triggered_rule: str,
        reason: str,
        doc_id: Optional[str],
        tool_name: Optional[str],
        aws_trace_id: Optional[str],
    ) -> bool:
        """Persist a scrubbed audit event to DynamoDB; return False on error to allow SQLite fallback."""
        try:
            item: dict[str, Any] = {
                "user_id": user_id,
                "event_sk": f"{ts}#{request_id}#{uuid.uuid4().hex[:8]}",
                "id": event_id,
                "timestamp": ts,
                "request_id": request_id,
                "user_role": user_role,
                "operation": operation,
                "access_decision": access_decision,
                "triggered_rule": triggered_rule,
                "reason": reason,
            }
            if doc_id is not None:
                item["doc_id"] = doc_id
            if tool_name is not None:
                item["tool_name"] = tool_name
            if aws_trace_id is not None:
                item["aws_trace_id"] = aws_trace_id
            self._get_ddb_table().put_item(Item=item)
            return True
        except (NoCredentialsError, ProfileNotFound, ClientError, BotoCoreError, Exception):
            return False

    def _ship_to_cloudwatch(self, event: ActivityEvent) -> None:
        """Best-effort shipping to Amazon CloudWatch Logs without sensitive content (R10)."""
        if not settings.cloudwatch_log_group:
            return
        try:
            client = get_boto_session().client("logs", region_name=settings.aws_region)
            payload = {
                "timestamp": event.timestamp,
                "request_id": event.request_id,
                "user_id": event.user_id,
                "user_role": event.user_role,
                "operation": event.operation,
                "access_decision": event.access_decision,
                "triggered_rule": event.triggered_rule,
                "reason": event.reason,
                "doc_id": event.doc_id,
                "tool_name": event.tool_name,
                "aws_trace_id": event.aws_trace_id,
            }
            kwargs = {
                "logGroupName": settings.cloudwatch_log_group,
                "logStreamName": settings.cloudwatch_log_stream,
                "logEvents": [
                    {
                        "timestamp": int(datetime.now(timezone.utc).timestamp() * 1000),
                        "message": json.dumps(payload, separators=(",", ":")),
                    }
                ],
            }
            if self._cw_sequence_token:
                kwargs["sequenceToken"] = self._cw_sequence_token
            resp = client.put_log_events(**kwargs)
            self._cw_sequence_token = resp.get("nextSequenceToken")
        except (NoCredentialsError, ClientError, BotoCoreError, Exception):
            return

    def _row_to_event(self, row: Any) -> ActivityEvent:
        """Convert a SQLite Row or DynamoDB item dict into a scrubbed ActivityEvent."""
        return ActivityEvent(
            id=int(row["id"]),
            timestamp=str(row["timestamp"]),
            request_id=str(row["request_id"]),
            user_id=str(row["user_id"]),
            user_role=str(row["user_role"]),
            operation=scrub_sensitive_text(str(row["operation"]), max_len=120),
            access_decision=row["access_decision"],
            triggered_rule=str(row["triggered_rule"]),
            reason=scrub_sensitive_text(str(row["reason"])),
            doc_id=row.get("doc_id") if isinstance(row, dict) else row["doc_id"],
            tool_name=row.get("tool_name") if isinstance(row, dict) else row["tool_name"],
            aws_trace_id=row.get("aws_trace_id") if isinstance(row, dict) else row["aws_trace_id"],
        )

    def _list_dynamodb_events(
        self,
        limit: int,
        decision: Optional[str],
        user_id: Optional[str],
    ) -> Optional[tuple[List[ActivityEvent], int]]:
        """Query DynamoDB for audit events; return None on error to allow SQLite fallback."""
        try:
            table = self._get_ddb_table()
            kwargs: dict[str, Any] = {}
            if decision:
                kwargs["FilterExpression"] = Attr("access_decision").eq(decision)
            if user_id:
                kwargs["KeyConditionExpression"] = Key("user_id").eq(user_id)
                kwargs["ScanIndexForward"] = False
                kwargs["Limit"] = limit
                resp = table.query(**kwargs)
                items = list(resp.get("Items", []))
            else:
                resp = table.scan(**kwargs)
                items = list(resp.get("Items", []))
                items.sort(key=lambda x: str(x.get("timestamp", "")), reverse=True)
                items = items[:limit]
            events = [self._row_to_event(item) for item in items]
            return events, len(events)
        except (NoCredentialsError, ProfileNotFound, ClientError, BotoCoreError, Exception):
            return None

    def list_events(
        self,
        limit: int = 150,
        decision: Optional[str] = None,
        user_id: Optional[str] = None,
    ) -> tuple[List[ActivityEvent], int]:
        if self._table_name:
            ddb_result = self._list_dynamodb_events(limit=limit, decision=decision, user_id=user_id)
            if ddb_result is not None:
                return ddb_result

        clauses: List[str] = []
        params: List[object] = []
        if decision:
            clauses.append("access_decision = ?")
            params.append(decision)
        if user_id:
            clauses.append("user_id = ?")
            params.append(user_id)
        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        with self._lock:
            with self._connect() as conn:
                total = conn.execute(
                    f"SELECT COUNT(*) FROM security_events {where_sql}",
                    tuple(params),
                ).fetchone()[0]
                rows = conn.execute(
                    f"SELECT * FROM security_events {where_sql} ORDER BY id DESC LIMIT ?",
                    tuple([*params, limit]),
                ).fetchall()
        events = [self._row_to_event(r) for r in rows]
        return events, int(total)


audit_logger = AuditLogger()
