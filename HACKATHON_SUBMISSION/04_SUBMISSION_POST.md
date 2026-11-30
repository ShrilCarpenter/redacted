# Let the Agent Review You: Making Redacted Stateless with AWS Well-Architected Review

## Overview
I ran the official AWS Agent Toolkit **`aws-well-architected-review`** skill against **Redacted** (`https://github.com/ShrilCarpenter/redacted`), my enterprise document assistant powered by Amazon Bedrock AgentCore Managed Harness, AWS Lambda, and Amazon S3.

## What the Official Well-Architected Review Found
Using live AWS Well-Architected Framework documentation (`63 / 63` Reliability pillar best practices read in full, `3 / 3` spot-checked), the review scored the Reliability pillar at **2.5 / 5** and surfaced **Finding F01 (High)** across `REL05-BP06`, `REL09-BP01`, `REL10-BP02`, and `REL11-BP03`:
- `redacted-api-backend` on AWS Lambda stored security audit events in ephemeral `/tmp/audit_events.db` SQLite.
- Whenever a Lambda execution environment recycled or scaled out, **100% of local audit history was lost** (`0` events visible to the next container).

## The Focused Improvement (₹0 / Free-Tier Eligible)
I implemented **persistent, encrypted Amazon DynamoDB audit storage** (`PAY_PER_REQUEST`, Free Tier eligible, `$0.00/hr` idle cost):
1. Added `AUDIT_DYNAMODB_TABLE` configuration in `backend/config.py`.
2. Updated `AuditLogger` in `backend/audit.py` to write R10-scrubbed events to DynamoDB (`user_id` partition key + `event_sk` sort key) and query per-user `/api/activity` events via `table.query(..., ScanIndexForward=False)`, with graceful SQLite fallback if DynamoDB is unreachable (`REL05-BP01`).
3. Updated `scripts/deploy_lambda_backend.py` with least-privilege IAM permissions (`dynamodb:PutItem`, `dynamodb:Query`, `dynamodb:Scan` scoped to the audit table ARN) without touching the original live production deployment.

## Verified Before & After Results
- **Simulated Container-Recycle Data Loss (1-Event Live DynamoDB Test)**: Dropped from **100.0%** (`evidence/before_ephemeral_repro.txt`) to **0.0%** against live AWS DynamoDB `redacted-audit-events-wa-review` in `ap-southeast-2` (`evidence/after_dynamodb_live.txt`).
- **Scope & Preserved Behavior**: The original `redacted-api-backend` Lambda deployment and `main` branch remain unchanged; local SQLite fallback and per-container in-memory rate limiting (`_CHAT_TIMESTAMPS`) remain intact.
- **R10 Security Regression**: Verified compensation (`[REDACTED-COMPENSATION]`) and tax ID (`[REDACTED-TAX-ID]`) scrubbing before DynamoDB persistence.
- **Test Suite**: Expanded from `19 / 19` to `21 / 21` passing `pytest` tests.
