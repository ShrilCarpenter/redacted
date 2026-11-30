"""Tests for persistent DynamoDB audit logging, cross-container durability, and R10 scrubbing."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List

from audit import AuditLogger
from botocore.exceptions import ClientError


class _FakeDynamoTable:
    """In-memory DynamoDB Table double supporting put_item, query, and scan."""

    def __init__(self) -> None:
        self.items: List[Dict[str, Any]] = []

    def put_item(self, Item: Dict[str, Any]) -> None:  # noqa: N803
        self.items.append(dict(Item))

    def query(self, **kwargs: Any) -> Dict[str, Any]:
        # Simulate user_id partition query ordered descending by event_sk
        ordered = sorted(self.items, key=lambda x: str(x["event_sk"]), reverse=True)
        limit = int(kwargs.get("Limit", len(ordered)))
        return {"Items": ordered[:limit]}

    def scan(self, **kwargs: Any) -> Dict[str, Any]:
        return {"Items": list(self.items)}


def test_dynamodb_audit_persists_across_lambda_container_recycles(
    tmp_path: Path, monkeypatch
) -> None:
    """Events logged in container 1 remain queryable from container 2 with fresh /tmp."""
    shared_table = _FakeDynamoTable()

    container1 = AuditLogger(
        db_path=str(tmp_path / "container1" / "audit.db"),
        dynamodb_table="redacted-audit-events-wa-review",
    )
    container2 = AuditLogger(
        db_path=str(tmp_path / "container2" / "audit.db"),
        dynamodb_table="redacted-audit-events-wa-review",
    )
    monkeypatch.setattr(container1, "_get_ddb_table", lambda: shared_table)
    monkeypatch.setattr(container2, "_get_ddb_table", lambda: shared_table)

    container1.log_event(
        request_id="req-c1",
        user_id="usr-claire-vance",
        user_role="analyst",
        operation="AUTH_LOGIN",
        access_decision="ALLOW",
        triggered_rule="NONE",
        reason="Logged salary $680,000 and SSN 000-00-1001 must be scrubbed",
        emit_cloudwatch=False,
    )

    # Container 2 has an empty local SQLite DB, yet retrieves the scrubbed event from DynamoDB
    events, total = container2.list_events(user_id="usr-claire-vance")
    assert total == 1
    assert events[0].request_id == "req-c1"
    assert "680,000" not in events[0].reason
    assert "000-00-1001" not in events[0].reason
    assert "[REDACTED-COMPENSATION]" in events[0].reason
    assert "[REDACTED-TAX-ID]" in events[0].reason


def test_dynamodb_failure_gracefully_degrades_to_sqlite(
    tmp_path: Path, monkeypatch
) -> None:
    """If DynamoDB is unreachable, AuditLogger degrades gracefully to local SQLite (REL05-BP01)."""
    logger = AuditLogger(
        db_path=str(tmp_path / "fallback.db"),
        dynamodb_table="redacted-audit-events-wa-review",
    )

    class _FailingTable:
        def put_item(self, **kwargs: Any) -> None:
            raise ClientError({"Error": {"Code": "ProvisionedThroughputExceededException", "Message": "err"}}, "PutItem")

        def query(self, **kwargs: Any) -> Dict[str, Any]:
            raise ClientError({"Error": {"Code": "InternalServerError", "Message": "err"}}, "Query")

    monkeypatch.setattr(logger, "_get_ddb_table", lambda: _FailingTable())

    logger.log_event(
        request_id="req-fb",
        user_id="usr-claire-vance",
        user_role="analyst",
        operation="DOC_ACCESS",
        access_decision="DENY",
        triggered_rule="R01",
        reason="Denied restricted record",
        emit_cloudwatch=False,
    )
    events, total = logger.list_events(user_id="usr-claire-vance")
    assert total == 1
    assert events[0].request_id == "req-fb"
    assert events[0].access_decision == "DENY"
