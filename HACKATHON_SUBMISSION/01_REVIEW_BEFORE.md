# 01 — Well-Architected Review Before-State

## Baseline Repository State
- **Repository**: `https://github.com/ShrilCarpenter/redacted`
- **Branch**: `well-architected-improvement`
- **Baseline Commit**: `4b9857a62e88aaf4cba970a23c451fdfd3b023a9`
- **Live Original Deployment (Preserved)**: `https://redacted-ecru.vercel.app/`

## Official Skill Verification
- **Skill**: `aws-well-architected-review` (installed via `npx skills add aws/agent-toolkit-for-aws/skills --skill aws-well-architected-review`)
- **Run ID**: `20261130T134900Z-r7a4`
- **Mode**: Pillar-scoped (`reliability`), grounded in live AWS documentation (`https://docs.aws.amazon.com/wellarchitected/latest/framework/toc-contents.json`, `index_total_length: 34791`, `261` framework BPs across `7` units)
- **Coverage**: `63 / 63` Reliability BPs read in full via `aws___read_documentation` (`mcp_read: 63`, `web_fetch: 0`, `unreadable: 0`, `unverified: 0`), `3 / 3` spot-check passed (`REL05-BP06`, `REL09-BP01`, `REL06-BP03`).
- **Full Report & Ledger**:
  - [aws-well-architected-review-report.md](../aws-well-architected-review-report.md)
  - [aws-well-architected-review-ledger/index.md](../aws-well-architected-review-ledger/index.md)

## Reliability Scorecard (Before)
- **Reliability Maturity**: **2.5 / 5** (`6` Implemented, `30` Partially Implemented, `18` Not Implemented, `5` Not Applicable, `4` Cannot Determine)
- **Findings Summary**: `0 Critical`, `3 High`, `6 Medium`, `1 Low`

## High-Risk Findings Identified
1. **F01 (High — `REL05-BP06`, `REL09-BP01`, `REL10-BP02`, `REL11-BP03`)**: Ephemeral Lambda `/tmp/audit_events.db` SQLite audit storage & in-memory rate-limit state (`backend/audit.py:45-61`, `scripts/deploy_lambda_backend.py:211`, `backend/main.py:159-175`). Container recycles or concurrent Lambda invocations lose local audit history (`100%` local data loss across container replacement).
2. **F02 (High — `REL05-BP02`)**: Public Lambda Function URL (`AuthType="NONE"`) without edge/per-IP throttling or reserved concurrency (`scripts/deploy_lambda_backend.py:258`).
3. **F03 (High — `REL06-BP03`, `REL11-BP01`, `REL11-BP06`)**: No CloudWatch alarms or SNS notifications configured for Lambda `Errors` or `Throttles`.
