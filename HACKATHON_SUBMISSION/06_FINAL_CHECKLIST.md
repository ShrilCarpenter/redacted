# 06 — Final Submission Checklist

## Qualification Status
- [x] Official AWS Agent Toolkit skill installed (`npx skills add aws/agent-toolkit-for-aws/skills --skill aws-well-architected-review`)
- [x] Official Well-Architected Review executed (`20261130T134900Z-r7a4`, `63 / 63` Reliability BPs read from live AWS documentation, `3 / 3` spot-check passed)
- [x] Baseline commit recorded (`4b9857a62e88aaf4cba970a23c451fdfd3b023a9`) on separate branch `well-architected-improvement`
- [x] One high-impact, ₹0-cost recommendation implemented (`F01`: `REL05-BP06`, `REL09-BP01`, `REL10-BP02`, `REL11-BP03`)
- [x] Genuine before-and-after reproducible tests and live AWS DynamoDB verification captured
- [x] Original repository `main` branch and live Vercel/Lambda deployment untouched
- [x] All account IDs, ARNs, and secrets sanitized from `HACKATHON_SUBMISSION/` deliverables and evidence

## Isolated AWS Resource Created (Free-Tier / ₹0 Idle Cost)
- **Table**: `redacted-audit-events-wa-review` in `ap-southeast-2`
- **Billing Mode**: `PAY_PER_REQUEST` (on-demand, AWS Free Tier eligible, `$0.00/hr` idle)
- **Encryption**: `SSEDescription: ENABLED` (`KMS`)

## Limitations & Remaining Scope
- The review was **pillar-scoped to Reliability** (`63 / 63` BPs) rather than all 261 BPs across all 7 units.
- Live persistence was verified via a **one-event simulated container replacement** against the isolated `redacted-audit-events-wa-review` DynamoDB table in `ap-southeast-2`.
- The original `redacted-api-backend` Lambda deployment and `main` branch are **unchanged**.
- Local SQLite fallback (`AuditLogger`) and per-container in-memory rate limiting (`_CHAT_TIMESTAMPS` in `backend/main.py`) remain.

## Remaining Manual Steps
1. Record the ≤2m 45s demo video using `HACKATHON_SUBMISSION/05_VIDEO_SCRIPT.md` and submit `HACKATHON_SUBMISSION/04_SUBMISSION_POST.md` on AWS Builder Center.
2. Optionally delete the isolated test table `redacted-audit-events-wa-review` after judging (`aws dynamodb delete-table --table-name redacted-audit-events-wa-review --region ap-southeast-2 --profile redacted`).
