# Well-Architected Review: Redacted

> **Classification: CONFIDENTIAL** — This report contains sensitive infrastructure details and unremediated security findings. Restrict distribution to authorized personnel. Do not post to broadly visible channels or ticketing systems without explicit approval.

## Coverage Audit
- **Run ID**: `20261130T134900Z-r7a4` · **Started**: `2026-11-30T13:49:00Z`
- **Review mode**: `pillar-scoped` (`reliability`)
- **Review status**: COMPLETE
- **Cloud Foundations**: not in scope (pillar-scoped review of `reliability`)
- **Review Integrity**: no embedded instructions found
- **BP pages read**: 63 / 63 in scope
- **Read proof**: agent-checked, not machine-verified (`retrieval_method`: `mcp_read` 63, `web_fetch` 0, `unreadable` 0; `unverified` 0)
- **Spot-check**: 3 of 3 passed (`REL05-BP06`, `REL09-BP01`, `REL06-BP03`)
- **page_unreadable**: none
- **read_proof: unverified**: none
- **Evidence ledger**: `aws-well-architected-review-ledger/` (16 shard files `S01.md`–`S16.md`, `spot-check.md`; one row per in-scope BP with URL, `retrieval_method`, read proof, verbatim opening and tail quotes, status, and evidence)

## Executive Summary
- **Date**: 2026-11-30
- **Workload**: Redacted (Enterprise Workplace Document Assistant)
- **Business Criticality**: standard (single-Region `ap-southeast-2`, ₹0/Free-Tier serverless architecture)
- **Lens Applied**: General (Reliability Pillar-Scoped)
- **Packages Analyzed**: `backend/`, `infrastructure/`, `agentcore/`, `scripts/`, `frontend/`
- **Capabilities Assessed**: 13/13 (`REL01`–`REL13` per live documentation)
- **Findings**: 0 Critical, 3 High, 6 Medium, 1 Low (2 cross-pillar conflicts)
- **Overall Maturity**: 2.5 / 5 (Reliability Pillar) — Strong serverless compute segmentation (`REL03`), multi-AZ managed services (`REL10-BP01`), and S3 versioning (`REL09-BP01`), offset by ephemeral Lambda `/tmp` SQLite audit storage (`REL05-BP06`, `REL09-BP01`, `REL10-BP02`), missing CloudWatch alarms (`REL06-BP03`), and absent edge throttling (`REL05-BP02`).

## Architecture Overview
```plantuml
@startuml Redacted Architecture
!theme plain
skinparam backgroundColor #FFFFFF
actor "Enterprise User" as User
rectangle "Vercel Hobby\n(React + Vite SPA)" as Frontend
rectangle "AWS Lambda\nredacted-api-backend\n(FastAPI + Mangum)" as Lambda {
  component "Policy Engine R01-R10" as Policy
  database "Ephemeral SQLite\n/tmp/audit_events.db" as SQLite
  collections "In-Memory Rate Limit\n_CHAT_TIMESTAMPS" as RateLimit
}
cloud "AWS Cloud (ap-southeast-2)" {
  component "Bedrock AgentCore\nManaged Harness" as Harness
  component "Lambda Hooks &\nDoc Retriever" as Hooks
  storage "Amazon S3\n(Encrypted, Versioned)" as S3
  component "Amazon CloudWatch Logs\n/aws/redacted/security-audit" as CW
}
User --> Frontend : HTTPS
Frontend --> Lambda : HTTPS Function URL + Bearer Token
Lambda --> Policy : Authorize
Policy --> SQLite : Write & Query Audit Events (Ephemeral!)
Policy --> CW : Best-effort PutLogEvents
Lambda --> Harness : InvokeHarness
Harness --> Hooks : Lifecycle Hooks (deny on fail)
Lambda --> S3 : s3:GetObject (Authorized Only)
@enduml
```
Redacted is a serverless enterprise document assistant built on FastAPI + Mangum on AWS Lambda (`redacted-api-backend`), fronted by a React/Vite SPA on Vercel, and backed by Amazon Bedrock AgentCore Managed Harness, Amazon Bedrock Guardrails, Lambda lifecycle hooks, Amazon S3 (AES-256, versioned, Block Public Access), and Amazon CloudWatch Logs.

## Pillar Scorecard
| Pillar | Score (1-5) | Capabilities Assessed | Key Strength | Key Gap |
| --- | --- | --- | --- | --- |
| Reliability | 2.5 | 13/13 | Serverless multi-AZ compute (`REL03`, `REL10-BP01`) and S3 versioning | Ephemeral `/tmp` SQLite audit DB (`REL05-BP06`), no alarms (`REL06-BP03`), no edge throttling (`REL05-BP02`) |

## Per-Question Assessment
| ID | Capability | Status | Risk | Key Evidence |
| --- | --- | --- | --- | --- |
| REL01 | Manage service quotas and constraints | Partially Implemented | Medium | I/PI/NI/NA/CD: 0/1/3/1/1; worst: REL01-BP01, REL01-BP04 |
| REL02 | Plan your network topology | Partially Implemented | Medium | I/PI/NI/NA/CD: 0/1/0/1/0; worst: REL02-BP01 |
| REL03 | Design your workload service architecture | Partially Implemented | Low | I/PI/NI/NA/CD: 2/1/0/0/0; worst: REL03-BP03 |
| REL04 | Design interactions in a distributed system to prevent failures | Partially Implemented | Medium | I/PI/NI/NA/CD: 0/3/0/1/0; worst: REL04-BP01, REL04-BP02 |
| REL05 | Design interactions in a distributed system to mitigate or withstand failures | Not Implemented | High | I/PI/NI/NA/CD: 0/5/2/0/0; worst: REL05-BP06, REL05-BP02 |
| REL06 | Monitor workload resources | Not Implemented | High | I/PI/NI/NA/CD: 0/4/2/0/1; worst: REL06-BP03 |
| REL07 | Design your workload to adapt to changes in demand | Partially Implemented | Medium | I/PI/NI/NA/CD: 2/1/1/0/0; worst: REL07-BP01 |
| REL08 | Implement change | Partially Implemented | Medium | I/PI/NI/NA/CD: 0/4/1/0/0; worst: REL08-BP01, REL08-BP02, REL08-BP05 |
| REL09 | Back up data | Partially Implemented | High | I/PI/NI/NA/CD: 0/3/2/0/0; worst: REL09-BP01 |
| REL10 | Use fault isolation to protect your workload | Partially Implemented | High | I/PI/NI/NA/CD: 1/1/0/1/0; worst: REL10-BP02 |
| REL11 | Design your workload to withstand component failures | Partially Implemented | Medium | I/PI/NI/NA/CD: 1/4/2/0/0; worst: REL11-BP01, REL11-BP03, REL11-BP06 |
| REL12 | Test reliability | Not Implemented | Low | I/PI/NI/NA/CD: 0/0/3/0/2; worst: REL12-BP01, REL12-BP03, REL12-BP04 |
| REL13 | Plan for Disaster Recovery (DR) | Partially Implemented | Medium | I/PI/NI/NA/CD: 0/2/2/1/0; worst: REL13-BP01 |

## BP Ledger (compact: every in-scope BP)
### Reliability
| BP ID | Status | Risk |
| --- | --- | --- |
| REL01-BP01 | Not Implemented | Medium |
| REL01-BP02 | Not Applicable | - |
| REL01-BP03 | Partially Implemented | Low |
| REL01-BP04 | Not Implemented | Medium |
| REL01-BP05 | Not Implemented | Low |
| REL01-BP06 | Cannot Determine | - |
| REL02-BP01 | Partially Implemented | Medium |
| REL02-BP02 | Not Applicable | - |
| REL03-BP01 | Implemented | - |
| REL03-BP02 | Implemented | - |
| REL03-BP03 | Partially Implemented | Low |
| REL04-BP01 | Partially Implemented | Medium |
| REL04-BP02 | Partially Implemented | Medium |
| REL04-BP03 | Not Applicable | - |
| REL04-BP04 | Partially Implemented | Low |
| REL05-BP01 | Partially Implemented | Medium |
| REL05-BP02 | Partially Implemented | High |
| REL05-BP03 | Partially Implemented | Medium |
| REL05-BP04 | Partially Implemented | Medium |
| REL05-BP05 | Partially Implemented | Medium |
| REL05-BP06 | Not Implemented | High |
| REL05-BP07 | Not Implemented | Medium |
| REL06-BP01 | Partially Implemented | Medium |
| REL06-BP02 | Partially Implemented | Medium |
| REL06-BP03 | Not Implemented | High |
| REL06-BP04 | Not Implemented | Medium |
| REL06-BP05 | Partially Implemented | Low |
| REL06-BP06 | Cannot Determine | - |
| REL06-BP07 | Partially Implemented | Medium |
| REL07-BP01 | Partially Implemented | Medium |
| REL07-BP02 | Implemented | - |
| REL07-BP03 | Implemented | - |
| REL07-BP04 | Not Implemented | Low |
| REL08-BP01 | Partially Implemented | Medium |
| REL08-BP02 | Partially Implemented | Medium |
| REL08-BP03 | Not Implemented | Low |
| REL08-BP04 | Partially Implemented | Low |
| REL08-BP05 | Partially Implemented | Medium |
| REL09-BP01 | Partially Implemented | High |
| REL09-BP02 | Partially Implemented | Medium |
| REL09-BP03 | Partially Implemented | Medium |
| REL09-BP04 | Not Implemented | Medium |
| REL09-BP05 | Not Implemented | Medium |
| REL10-BP01 | Implemented | - |
| REL10-BP02 | Partially Implemented | High |
| REL10-BP03 | Not Applicable | - |
| REL11-BP01 | Partially Implemented | Medium |
| REL11-BP02 | Partially Implemented | Low |
| REL11-BP03 | Partially Implemented | Medium |
| REL11-BP04 | Implemented | - |
| REL11-BP05 | Partially Implemented | Low |
| REL11-BP06 | Not Implemented | Medium |
| REL11-BP07 | Not Implemented | Low |
| REL12-BP01 | Not Implemented | Low |
| REL12-BP02 | Cannot Determine | - |
| REL12-BP03 | Not Implemented | Low |
| REL12-BP04 | Not Implemented | Low |
| REL12-BP05 | Cannot Determine | - |
| REL13-BP01 | Not Implemented | Medium |
| REL13-BP02 | Partially Implemented | Low |
| REL13-BP03 | Not Implemented | Low |
| REL13-BP04 | Not Applicable | - |
| REL13-BP05 | Partially Implemented | Low |

Evidence ledger: `aws-well-architected-review-ledger/` (16 shard files, `spot-check.md`)

## Critical and High Risk Findings

### F01 — Ephemeral Lambda `/tmp` SQLite Audit Storage & In-Memory Rate-Limit State
- **Pillar**: Reliability (`REL05-BP06`, `REL09-BP01`, `REL10-BP02`, `REL11-BP03`)
- **Description**: `AuditLogger` writes R10-scrubbed security audit events to local SQLite (`/tmp/audit_events.db` in Lambda), and `backend/main.py` tracks per-user rate limits in process memory (`_CHAT_TIMESTAMPS`). When Lambda recycles or scales out containers, audit history is lost and `/api/activity` returns incomplete per-container data.
- **Quoted BP Outcome / Anti-pattern**: *"Your components hold no session or user data locally between requests, so any node can serve any request."* (`REL05-BP06`); *"Applications store session data on the local disk or in the memory of the node that handled the first request."* (`REL05-BP06`)
- **Evidence**: `backend/audit.py:45-61`, `scripts/deploy_lambda_backend.py:211`, `backend/main.py:159-175`
- **Impact Assessment**: Impact Severe, Likelihood Medium (**High**) — security audit trail loss on container replacement and inconsistent `/api/activity` results across concurrent Lambda invocations.
- **Recommendation**: Replace ephemeral Lambda `/tmp` SQLite audit storage with persistent **Amazon DynamoDB** (`PAY_PER_REQUEST`, AWS Free Tier eligible) with a `user_id` + `timestamp` key schema and local SQLite fallback when running offline/tests.
- **Effort**: Low (< 1 day)
- **AWS Services**: Amazon DynamoDB, AWS Lambda, AWS IAM

### F02 — Missing Edge/Per-IP Throttling and Lambda Reserved Concurrency
- **Pillar**: Reliability (`REL05-BP02`)
- **Description**: `redacted-api-backend` is exposed via a public Lambda Function URL (`AuthType="NONE"`) with no API Gateway usage plan, AWS WAF rate-based rule, or Lambda reserved concurrency, while in-memory throttling resets per container.
- **Quoted BP Outcome / Anti-pattern**: *"Your per-client rate limits prevent a single IP address or API consumer from exhausting resources shared by other consumers."* (`REL05-BP02`); *"Rate limiting on a per-IP-address basis is missing."* (`REL05-BP02`)
- **Evidence**: `scripts/deploy_lambda_backend.py:258`, `backend/main.py:163-175`
- **Impact Assessment**: Impact Moderate, Likelihood High (**High**) — traffic spikes or abusive callers can exhaust account Lambda concurrency or Bedrock quota.
- **Recommendation**: Configure Lambda reserved concurrency (bounded within account quota) and front the endpoint with API Gateway throttling or AWS WAF rate-based rules.
- **Effort**: Medium (1–2 days)
- **AWS Services**: AWS Lambda, Amazon API Gateway, AWS WAF

### F03 — No CloudWatch Alarms or SNS Notifications for Errors/Throttles
- **Pillar**: Reliability (`REL06-BP03`, `REL11-BP01`, `REL11-BP06`)
- **Description**: Neither `deploy_aws.py` nor `deploy_lambda_backend.py` provisions CloudWatch alarms, composite alarms, or SNS notification topics for Lambda errors, throttles, or AgentCore failures.
- **Quoted BP Outcome / Anti-pattern**: *"When an alarm threshold is breached, the appropriate personnel and systems are notified promptly."* (`REL06-BP03`); *"Teams run workloads without alarms, so problems surface only when customers complain."* (`REL11-BP01`)
- **Evidence**: `infrastructure/deployment/deploy_aws.py`, `scripts/deploy_lambda_backend.py` (no alarm/SNS resources)
- **Impact Assessment**: Impact Moderate, Likelihood High (**High**) — silent backend failures or throttling go undetected until users report them.
- **Recommendation**: Provision CloudWatch metric alarms on Lambda `Errors` and `Throttles` wired to an encrypted SNS topic.
- **Effort**: Low (< 1 day)
- **AWS Services**: Amazon CloudWatch, Amazon SNS

## Medium Risk Findings
- **F04 (`REL05-BP01`, `REL05-BP03`, `REL05-BP04`, `REL05-BP05`, `REL04-BP01`)**: Impact Moderate, Likelihood Medium — `backend/config.py:86-98` creates `boto3.Session` without explicit `connect_timeout`, `read_timeout`, or bounded `retries` config, and `backend/agent.py` lacks circuit-breaker fallback. Quoted: *"Your service dependency calls have explicit connection and request timeouts based on measured, normal completion times."* (`REL05-BP05`).
- **F05 (`REL08-BP01`, `REL08-BP02`, `REL08-BP05`, `REL07-BP01`)**: Impact Moderate, Likelihood Medium — `scripts/deploy_lambda_backend.py` deploys via manual CLI without CI/CD test gates, declarative IaC drift detection, or tested rollback runbooks. Quoted: *"Your unit and integration tests run automatically on every change as part of the deployment pipeline."* (`REL08-BP02`).
- **F06 (`REL06-BP02`, `REL06-BP07`)**: Impact Moderate, Likelihood Medium — `backend/main.py:64-68` sets `X-Request-Id`, but Lambda `TracingConfig` (AWS X-Ray) and CloudWatch log retention policies are unconfigured. Quoted: *"You trace requests across every component, from client to compute to storage."* (`REL06-BP07`).
- **F07 (`REL09-BP02`, `REL09-BP03`, `REL09-BP04`, `REL09-BP05`)**: Impact Moderate, Likelihood Medium — S3 bucket has versioning and AES-256 (`deploy_aws.py:68-74`), but lacks Object Lock, periodic restore drills, and KMS CMK separation. Quoted: *"You recover data from backups on a regular schedule using defined mechanisms."* (`REL09-BP04`).
- **F08 (`REL01-BP01`, `REL01-BP04`, `REL13-BP01`)**: Impact Moderate, Likelihood Medium — No documented AWS service quota inventory, quota alarms, or formal RTO/RPO targets. Quoted: *"Every workload has an assigned RTO and RPO derived from business impact and technical constraints."* (`REL13-BP01`).
- **F09 (`REL05-BP07`, `REL06-BP04`, `REL02-BP01`)**: Impact Moderate, Likelihood Medium — No emergency load-shedding feature flags, automated alarm remediation, or WAF L7 protection. Quoted: *"Your critical components stay available when non-critical dependencies fail or demand spikes unexpectedly."* (`REL05-BP07`).

## Low Risk Findings
| ID | Pillar | Title | Recommendation |
| --- | --- | --- | --- |
| F10 | Reliability | Incremental hardening (`REL04-BP04`, `REL03-BP03`, `REL06-BP05`, `REL07-BP04`, `REL08-BP03`, `REL08-BP04`, `REL11-BP02`, `REL11-BP05`, `REL11-BP07`, `REL01-BP03`, `REL01-BP05`, `REL12-BP01`, `REL12-BP03`, `REL12-BP04`, `REL13-BP02`, `REL13-BP03`, `REL13-BP05`) | Use deterministic event IDs for idempotent audit writes, set 30-day CloudWatch log retention, publish numbered Lambda aliases, and document single-Region RTO/RPO. |

## Cross-Pillar Trade-offs
1. **Reliability vs. Cost Optimization (`REL05-BP06`, `REL09-BP01` vs. Cost)**: Replacing `/tmp` SQLite with provisioned RDS would violate the ₹0/Free-Tier budget; using **Amazon DynamoDB (`PAY_PER_REQUEST`)** achieves stateless multi-AZ persistence and PITR eligibility within AWS Free Tier (25 GB storage, 25 WCU/RCU equivalent free-tier allowance).
2. **Reliability vs. Performance (`REL05-BP06` vs. Latency)**: Offloading audit writes from local `/tmp` SQLite to DynamoDB adds a single-digit-millisecond network hop per audit event, which is negligible compared to Bedrock AgentCore inference latency and eliminates cross-container data loss.

## Prioritize Improvements — Eisenhower Matrix
| Quadrant | Action | Findings |
| --- | --- | --- |
| **Do First** (High Importance, Low Effort) | Implement immediately | `F01`, `F03`, `F06` |
| **Plan** (High Importance, High Effort) | Schedule in roadmap, break into phases | `F02`, `F04`, `F05` |
| **Delegate** (Low Importance, Low Effort) | Batch together, assign to available team member | `F08` |
| **Defer** (Low Importance, High Effort) | Revisit in next iteration | `F07`, `F09`, `F10` |

### Solution Characteristics
- **F01 (SMART Goal)**: Replace ephemeral Lambda `/tmp/audit_events.db` SQLite audit storage with persistent **Amazon DynamoDB** (`redacted-audit-events`, on-demand billing, `PAY_PER_REQUEST`, encryption at rest) in `backend/audit.py` and `scripts/deploy_lambda_backend.py` while preserving R10 PII/ARN scrubbing and local SQLite fallback for offline tests, verified by unit + live Lambda/DynamoDB tests within 1 day.

## Prioritized Remediation Plan
### Quick Wins (< 1 week) — "Do First" quadrant
| Finding | Action | SMART Goal | Owner Suggestion | Effort |
| --- | --- | --- | --- | --- |
| F01 | Migrate `AuditLogger` to DynamoDB (`PAY_PER_REQUEST`) with local SQLite fallback | Persist 100% of audit events across Lambda cold starts/recycles at ₹0 Free Tier cost | Backend Lead | < 1 day |
| F03 | Add CloudWatch alarms for Lambda `Errors`/`Throttles` + SNS topic | Alert within 5 minutes of Lambda error/throttle breach | Platform/Ops | < 1 day |
| F06 | Enable Lambda X-Ray active tracing and 30-day CloudWatch log retention | Full request tracing and bounded log storage cost | Platform/Ops | < 1 day |

### Foundation (1-4 weeks) — "Plan" quadrant
| Finding | Action | Phases | Effort | Dependencies |
| --- | --- | --- | --- | --- |
| F02 | Add Lambda reserved concurrency + API Gateway/WAF rate limiting | Phase 1: Reserved concurrency; Phase 2: API Gateway/WAF | 1–2 days | Quota check |
| F04 | Explicit `botocore.config.Config` timeouts/retries + circuit breaker | Phase 1: SDK Config; Phase 2: Fallback tests | 1–2 days | None |
| F05 | GitHub Actions CI/CD running `pytest` before Lambda deploy | Phase 1: CI test gate; Phase 2: Alias deploy + rollback | 1–2 days | GitHub repo |

### Strategic (1-3 months) — "Plan" quadrant (complex)
| Finding | Action | Phases | Effort | Dependencies |
| --- | --- | --- | --- | --- |
| - | None required for standard criticality | - | - | - |

### Delegate (batch & assign) — "Delegate" quadrant
| Finding | Action | Owner Suggestion | Effort |
| --- | --- | --- | --- |
| F08 | Document service quota inventory, RTO/RPO, and quota alarms | Ops / Security | 0.5 day |

## Next Steps
1. Implement **F01** immediately: replace ephemeral Lambda `/tmp` SQLite audit storage with persistent **Amazon DynamoDB** (`redacted-audit-events`, `PAY_PER_REQUEST`), keeping local SQLite fallback for offline development/tests.
2. Verify before-and-after persistence across simulated container replacement and run full `pytest` + security regression tests.
3. Update `HACKATHON_SUBMISSION/` deliverables with genuine review findings, implementation details, and before/after evidence.
