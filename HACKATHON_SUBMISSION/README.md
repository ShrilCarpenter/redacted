# Hackathon Submission — Redacted (AWS Well-Architected Review Improvement)

- **Branch**: `well-architected-improvement` (`https://github.com/ShrilCarpenter/redacted/tree/well-architected-improvement`)
- **Baseline Commit**: `4b9857a62e88aaf4cba970a23c451fdfd3b023a9`
- **Original Live App (Unchanged)**: `https://redacted-ecru.vercel.app/`

## Before vs. After Summary

| Metric | Before (Ephemeral `/tmp` SQLite) | After (Persistent DynamoDB) |
| --- | --- | --- |
| **1-Event Simulated Container-Recycle Retention** | `0 / 1` (`100.0%` loss) | `1 / 1` (`0.0%` loss on live `redacted-audit-events-wa-review`) |
| **Automated Test Suite (`pytest tests/ -v`)** | `19 / 19` passed | `21 / 21` passed |
| **At-Rest Encryption & Billing** | Unencrypted `/tmp` SQLite | KMS-encrypted, `PAY_PER_REQUEST` (Free Tier, ₹0 spent) |

*Note: Original `redacted-api-backend` Lambda deployment is unchanged; SQLite fallback on DynamoDB errors and per-container in-memory rate limiting (`_CHAT_TIMESTAMPS`) remain.*

## Reproduction Commands

```powershell
# 1. Run full unit + security + DynamoDB persistence test suite
.\backend\.venv\Scripts\python.exe -m pytest tests\ -v

# 2. Reproduce before-state (ephemeral /tmp SQLite loss across container recycle)
Get-Content HACKATHON_SUBMISSION\evidence\before_ephemeral_repro.txt

# 3. Verify live AWS DynamoDB persistence (requires AWS CLI profile 'redacted' in ap-southeast-2)
Get-Content HACKATHON_SUBMISSION\evidence\after_dynamodb_live.txt
```

## Submission Artifacts
- [01_REVIEW_BEFORE.md](01_REVIEW_BEFORE.md) — Official `aws-well-architected-review` findings (`63 / 63` Reliability BPs)
- [02_IMPLEMENTATION.md](02_IMPLEMENTATION.md) — Selected F01 recommendation & code changes
- [03_BEFORE_AFTER.md](03_BEFORE_AFTER.md) — Measured before/after results & evidence
- [04_SUBMISSION_POST.md](04_SUBMISSION_POST.md) — AWS Builder Center submission post
- [05_VIDEO_SCRIPT.md](05_VIDEO_SCRIPT.md) — Demo video script (≤ 2m 45s)
- [06_FINAL_CHECKLIST.md](06_FINAL_CHECKLIST.md) — Qualification status & limitations
- [../aws-well-architected-review-report.md](../aws-well-architected-review-report.md) & [../aws-well-architected-review-ledger/index.md](../aws-well-architected-review-ledger/index.md)
