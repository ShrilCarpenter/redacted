# 05 — Video Script (Max 2m 45s)

**Target Runtime**: ~2 minutes 30 seconds

## [0:00–0:30] Introduction & Project Overview
- **Visual**: Show `https://redacted-ecru.vercel.app/` (white-theme Cloudscape UI) and the `well-architected-improvement` branch in the IDE.
- **Narration**: "Hi, I'm Shril. This is **Redacted**, an enterprise document assistant built on Amazon Bedrock AgentCore Managed Harness, AWS Lambda, and Amazon S3. For the *Let the Agent Review You* challenge, I ran the official AWS Agent Toolkit `aws-well-architected-review` skill against the codebase on a dedicated `well-architected-improvement` branch—preserving the original live deployment."

## [0:30–1:05] The Official Well-Architected Review & Before-State
- **Visual**: Show `aws-well-architected-review-report.md` (Coverage Audit `63 / 63` Reliability BPs read, Finding `F01`: `REL05-BP06`, `REL09-BP01`, `REL10-BP02`), then run/show `HACKATHON_SUBMISSION/evidence/before_ephemeral_repro.txt`.
- **Narration**: "The official review read all 63 Reliability best practices from live AWS documentation and flagged a High-risk gap: `AuditLogger` in `backend/audit.py` wrote security events to ephemeral `/tmp/audit_events.db` SQLite inside AWS Lambda. Reproducing a Lambda container recycle showed **100% data loss**—Container 1 logged an event, and Container 2 saw zero events."

## [1:05–1:45] Implementation (Minimal, ₹0 Free-Tier)
- **Visual**: Show `backend/config.py`, `backend/audit.py` (`_put_dynamodb_event`, `_list_dynamodb_events`, SQLite fallback), and `tests/test_audit_dynamodb.py`.
- **Narration**: "To fix this at zero cost on my AWS Free account, I added optional Amazon DynamoDB persistence using on-demand `PAY_PER_REQUEST` billing and KMS encryption at rest. `AuditLogger` still applies R10 PII and salary scrubbing before writing, uses fast per-user `Query` operations for `/api/activity`, and gracefully degrades to local SQLite if DynamoDB is unavailable."

## [1:45–2:30] Verified After-State & Wrap-Up
- **Visual**: Show `HACKATHON_SUBMISSION/evidence/after_pytest.txt` (`21 passed`) and `HACKATHON_SUBMISSION/evidence/after_dynamodb_live.txt` (`DATA_LOSS_PCT=0.0%`, `TableStatus: ACTIVE`).
- **Narration**: "After the change, all 21 `pytest` tests pass—including the 19 original security policy and AgentCore tests plus 2 new DynamoDB persistence and fallback tests. In a one-event simulated container replacement against the isolated `redacted-audit-events-wa-review` table in `ap-southeast-2`, Container 2 recovered Container 1's scrubbed audit event—reducing container-recycle audit loss from 100% to 0%, while leaving the original Lambda deployment unchanged and keeping SQLite fallback and per-container rate limiting intact."
