# 02 — Selected Recommendation & Implementation

## Selected Recommendation: F01 — Persistent DynamoDB Audit Storage
- **Well-Architected Best Practices Addressed**:
  - `REL05-BP06` (*Make systems stateless where possible*)
  - `REL09-BP01` (*Identify and back up all data that needs to be backed up*)
  - `REL10-BP02` (*Automate recovery for components constrained to a single location*)
  - `REL11-BP03` (*Automate healing on all layers*)
- **Why Selected**:
  - **Highest Reliability Impact**: Eliminates 100% audit data loss when AWS Lambda recycles or scales out containers, making `/api/activity` consistent across all instances.
  - **₹0 / Free-Tier Cost**: Amazon DynamoDB `PAY_PER_REQUEST` (on-demand) fits within AWS Free Tier (25 GB storage, 25 WCU/RCU equivalent) with `$0.00/hr` idle cost.
  - **Zero UI / Security Regression**: Preserves R10 PII/salary/ARN scrubbing (`scrub_sensitive_text`), server-enforced authorization (`R01–R10`), and the existing white-theme Cloudscape UI.

## Code & IaC Changes Made
1. **[backend/config.py](../backend/config.py#L73)**:
   - Added `audit_dynamodb_table: str = ""` (`AUDIT_DYNAMODB_TABLE` env var). Local dev and offline tests continue using SQLite seamlessly when unset.
2. **[backend/audit.py](../backend/audit.py#L44-L320)**:
   - Extended `AuditLogger` to persist R10-scrubbed audit events to Amazon DynamoDB (`user_id` partition key + `event_sk` sort key `"{timestamp}#{request_id}#{uuid8}"`) when `audit_dynamodb_table` is configured.
   - Added `table.query(KeyConditionExpression=Key("user_id").eq(user_id), ScanIndexForward=False, Limit=limit)` for fast per-user `/api/activity` reads without full-table scans.
   - Added graceful degradation (`REL05-BP01`): if DynamoDB raises a `ClientError`/`BotoCoreError`/`NoCredentialsError`, `AuditLogger` falls back to local SQLite rather than failing requests. (SQLite fallback and per-container in-memory rate limiting in `backend/main.py` remain.)
3. **[scripts/deploy_lambda_backend.py](../scripts/deploy_lambda_backend.py#L28-L230)**:
   - Added `AUDIT_DYNAMODB_TABLE = "redacted-audit-events-wa-review"`, least-privilege IAM policy `DynamoDBAuditPersistence` (`dynamodb:PutItem`, `dynamodb:Query`, `dynamodb:Scan` scoped to that table ARN), and `AUDIT_DYNAMODB_TABLE` env var. *(Original `redacted-api-backend` Lambda deployment unchanged.)*
4. **[tests/test_audit_dynamodb.py](../tests/test_audit_dynamodb.py)**:
   - Added regression tests for cross-container DynamoDB persistence, R10 compensation/SSN scrubbing, and graceful SQLite fallback on DynamoDB errors.
