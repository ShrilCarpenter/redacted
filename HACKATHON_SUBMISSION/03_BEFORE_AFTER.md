# 03 — Reproducible Before & After Evidence

## Summary of Measured Improvement

| Metric | Before (Ephemeral `/tmp` SQLite) | After (Persistent DynamoDB) | Evidence |
| --- | --- | --- | --- |
| **Audit Events Surviving Simulated Container Recycle (1-Event Test)** | `0 / 1` (**100.0% data loss**) | `1 / 1` (**0.0% data loss**) | [before_ephemeral_repro.txt](evidence/before_ephemeral_repro.txt), [after_dynamodb_live.txt](evidence/after_dynamodb_live.txt) |
| **Automated Test Suite (`pytest tests/ -v`)** | `19 / 19` passed (`26.02s`) | `21 / 21` passed (`26.34s`) | [before_pytest.txt](evidence/before_pytest.txt), [after_pytest.txt](evidence/after_pytest.txt) |
| **R10 Sensitive Data Scrubbing** | Scrubbed in SQLite | Verified `[REDACTED-COMPENSATION]` & `[REDACTED-TAX-ID]` in DynamoDB | [after_dynamodb_live.txt](evidence/after_dynamodb_live.txt) |
| **At-Rest Encryption & Billing Mode** | Unencrypted `/tmp` SQLite | KMS-encrypted (`SSEDescription: ENABLED`), `PAY_PER_REQUEST` (Free Tier) | [after_dynamodb_live.txt](evidence/after_dynamodb_live.txt) |

## Reproducible Verification Commands

### 1. Full Test Suite (Unit + Security Policy R01–R10 + DynamoDB Persistence)
```powershell
.\backend\.venv\Scripts\python.exe -m pytest tests\ -v
```
Result: `21 passed` (all 19 existing security/API/AgentCore tests + 2 new DynamoDB persistence and graceful-degradation tests).

### 2. Live Isolated AWS DynamoDB Cross-Container Verification (`ap-southeast-2`)
- Isolated table created: `redacted-audit-events-wa-review` (`PAY_PER_REQUEST`, `SSEDescription: ENABLED`).
- Container 1 (`after_c1b.db`) logged an event containing `$680,000` via `AuditLogger.log_event(...)`.
- Container 2 (`after_c2b.db`, fresh empty `/tmp` SQLite path) queried `AuditLogger.list_events(user_id="usr-wa-verify-2")`.
- Observed output:
  - `AFTER_CONTAINER_1_LOGGED=1`
  - `AFTER_CONTAINER_2_AFTER_RECYCLE_EVENTS=1`
  - `DATA_LOSS_PCT=0.0%`
  - `SCRUBBED_REASON=Verified DynamoDB persistence; salary [REDACTED-COMPENSATION] scrubbed`
