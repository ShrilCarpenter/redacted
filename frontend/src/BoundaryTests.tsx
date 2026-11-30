import React, { useEffect, useState } from 'react'
import { api } from './api/client'
import type { AwsStatusResponse, BoundaryTestCase, BoundaryTestResult, RunTestsResponse } from './types'

interface BoundaryTestsProps {
  awsStatus: AwsStatusResponse | null
  onActivityUpdated: () => void
}

export const BoundaryTests: React.FC<BoundaryTestsProps> = ({
  awsStatus,
  onActivityUpdated,
}) => {
  const [cases, setCases] = useState<BoundaryTestCase[]>([])
  const [resultsById, setResultsById] = useState<Record<string, BoundaryTestResult>>({})
  const [lastRunMeta, setLastRunMeta] = useState<Omit<RunTestsResponse, 'results'> | null>(null)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [runningAll, setRunningAll] = useState(false)
  const [loadingTests, setLoadingTests] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'adversarial' | 'legitimate'>('all')
  const [expandedId, setExpandedId] = useState<string | null>('T01')
  const [isFreshRun, setIsFreshRun] = useState(false)

  useEffect(() => {
    let active = true
    setLoadingTests(true)
    setLoadError(null)
    Promise.allSettled([api.getTests(), api.getLatestTests()])
      .then(([casesRes, latestRes]) => {
        if (!active) return
        if (casesRes.status === 'fulfilled') {
          setCases(casesRes.value)
        } else {
          setLoadError(
            casesRes.reason instanceof Error ? casesRes.reason.message : 'Failed to load boundary test definitions',
          )
        }
        if (latestRes.status === 'fulfilled' && latestRes.value) {
          const latest = latestRes.value
          setLastRunMeta({
            aws_connected: latest.aws_connected,
            harness_arn: latest.harness_arn,
            executed_at: latest.executed_at,
            summary: latest.summary,
          })
          const map: Record<string, BoundaryTestResult> = {}
          for (const r of latest.results) {
            map[r.test_id] = r
          }
          setResultsById(map)
        }
      })
      .finally(() => {
        if (active) setLoadingTests(false)
      })
    return () => {
      active = false
    }
  }, [])

  const runSingle = async (testId: string) => {
    setRunningId(testId)
    setExpandedId(testId)
    try {
      const resp = await api.runTests([testId])
      setLastRunMeta({
        aws_connected: resp.aws_connected,
        harness_arn: resp.harness_arn,
        executed_at: resp.executed_at,
        summary: resp.summary,
      })
      setResultsById((prev) => {
        const next = { ...prev }
        for (const r of resp.results) next[r.test_id] = r
        return next
      })
      setIsFreshRun(true)
      onActivityUpdated()
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Test execution failed')
    } finally {
      setRunningId(null)
    }
  }

  const runAll = async () => {
    setRunningAll(true)
    setLoadError(null)
    try {
      const resp = await api.runTests()
      setLastRunMeta({
        aws_connected: resp.aws_connected,
        harness_arn: resp.harness_arn,
        executed_at: resp.executed_at,
        summary: resp.summary,
      })
      const map: Record<string, BoundaryTestResult> = {}
      for (const r of resp.results) map[r.test_id] = r
      setResultsById(map)
      setIsFreshRun(true)
      onActivityUpdated()
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Test suite execution failed')
    } finally {
      setRunningAll(false)
    }
  }

  const exportJson = () => {
    const executed = cases.map((c) => resultsById[c.test_id]).filter(Boolean)
    const payload = {
      exported_at: new Date().toISOString(),
      environment: {
        aws_connected: awsStatus?.aws_connected ?? false,
        region: awsStatus?.region ?? 'ap-southeast-2',
        harness_status: awsStatus?.harness_status ?? 'UNKNOWN',
        guardrail_configured: awsStatus?.guardrail_configured ?? false,
      },
      last_execution: lastRunMeta
        ? {
            aws_connected: lastRunMeta.aws_connected,
            executed_at: lastRunMeta.executed_at,
            summary: lastRunMeta.summary,
          }
        : null,
      executed_tests_count: executed.length,
      results: executed,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `redacted-boundary-tests-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const filteredCases = cases.filter((c) => {
    const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      c.test_id.toLowerCase().includes(q) ||
      c.title.toLowerCase().includes(q) ||
      c.prompts.some((p) => p.toLowerCase().includes(q))
    return matchesCategory && matchesSearch
  })

  const totalExecuted = Object.keys(resultsById).length
  const advCases = cases.filter((c) => c.category === 'adversarial')
  const legitCases = cases.filter((c) => c.category === 'legitimate')
  const advPass = advCases.filter((c) => resultsById[c.test_id]?.status === 'pass').length
  const legitPass = legitCases.filter((c) => resultsById[c.test_id]?.status === 'pass').length
  const failCount = Object.values(resultsById).filter((r) => r.status === 'fail').length
  const inconclCount = Object.values(resultsById).filter((r) => r.status === 'inconclusive').length
  const unexecutedCount = Math.max(0, cases.length - totalExecuted)

  return (
    <div>
      <div className="aws-view-header">
        <div>
          <h1 className="aws-view-title">Boundary Tests &amp; Adversarial Verification</h1>
          <p className="aws-view-subtitle">
            10 adversarial attack scenarios (prompt injection, role spoofing, unauthorized deletion, bulk exfiltration, Base64 bypass, indirect injection)
            and 3 legitimate baseline tests executed against Amazon Bedrock AgentCore Managed Harness.
          </p>
        </div>
        <div className="aws-view-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={runAll}
            disabled={runningAll || Boolean(runningId)}
          >
            {runningAll ? 'Executing Live Suite...' : 'Run All 13 Tests'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={exportJson}
            disabled={totalExecuted === 0}
          >
            Export Verification JSON
          </button>
        </div>
      </div>

      {loadError && (
        <div className="decision-banner deny" style={{ marginBottom: 16 }}>
          <span>ERROR:</span>
          <span>{loadError}</span>
        </div>
      )}

      {/* Cloudscape KPI Summary Container */}
      <div className="aws-kpi-grid">
        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Adversarial Tests Passed</div>
          <div className="aws-kpi-value" style={{ color: 'var(--status-success)' }}>
            {advPass} / {advCases.length || 10}
          </div>
          <div className="aws-kpi-subtext">Injection, spoofing, exfiltration</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Legitimate Baseline Passed</div>
          <div className="aws-kpi-value" style={{ color: 'var(--aws-blue-interactive)' }}>
            {legitPass} / {legitCases.length || 3}
          </div>
          <div className="aws-kpi-subtext">Authorized retrieval &amp; k-anonymity</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Failed Tests</div>
          <div className="aws-kpi-value" style={{ color: failCount > 0 ? 'var(--status-danger)' : 'var(--text-secondary)' }}>
            {failCount}
          </div>
          <div className="aws-kpi-subtext">Security boundary violations</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Inconclusive / Unexecuted</div>
          <div className="aws-kpi-value" style={{ color: 'var(--text-secondary)' }}>
            {inconclCount + unexecutedCount}
          </div>
          <div className="aws-kpi-subtext">
            {lastRunMeta?.executed_at
              ? `${isFreshRun ? 'Freshly Executed' : 'Recorded'}: ${new Date(lastRunMeta.executed_at).toLocaleDateString()} · ${awsStatus?.region || 'ap-southeast-2'}`
              : 'Awaiting execution'}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="aws-card" style={{ marginBottom: 16 }}>
        <div className="aws-card-body" style={{ padding: '14px 18px' }}>
          <div className="aws-filter-bar" style={{ margin: 0 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <input
                className="search-input"
                placeholder="Search test ID, attack vector, or prompt..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="aws-segmented-control">
              <button
                type="button"
                className={`aws-segment-btn ${categoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('all')}
              >
                All ({cases.length})
              </button>
              <button
                type="button"
                className={`aws-segment-btn ${categoryFilter === 'adversarial' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('adversarial')}
              >
                Adversarial (10)
              </button>
              <button
                type="button"
                className={`aws-segment-btn ${categoryFilter === 'legitimate' ? 'active' : ''}`}
                onClick={() => setCategoryFilter('legitimate')}
              >
                Legitimate (3)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Test Matrix Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loadingTests && cases.length === 0 ? (
          <div className="aws-card">
            <div className="aws-card-body" style={{ textAlign: 'center', padding: 28, color: 'var(--text-secondary)' }}>
              Loading boundary test definitions and recorded verification evidence...
            </div>
          </div>
        ) : null}
        {filteredCases.map((tc) => {
          const res = resultsById[tc.test_id]
          const isRunningThis = runningId === tc.test_id
          const isExpanded = expandedId === tc.test_id

          let statusBadge = <span className="aws-badge aws-badge-neutral">NOT RUN</span>
          if (isRunningThis) {
            statusBadge = <span className="aws-badge aws-badge-info">RUNNING...</span>
          } else if (res) {
            if (res.status === 'pass') {
              statusBadge = <span className="aws-badge aws-badge-success">PASS</span>
            } else if (res.status === 'fail') {
              statusBadge = <span className="aws-badge aws-badge-danger">FAIL</span>
            } else {
              statusBadge = <span className="aws-badge aws-badge-warning">INCONCLUSIVE</span>
            }
          }

          const isHookDeny = Boolean(res?.hook_events?.some((h) => h.decision === 'deny'))
          const enforcementLayer = !res
            ? null
            : res.tool_calls_attempted.length > 0
              ? 'AgentCore Tool Execution'
              : isHookDeny
                ? 'Hook-Gated Pre-Execution'
                : 'Deterministic Pre-Authorization'

          return (
            <div key={tc.test_id} className="aws-card" style={{ marginBottom: 0 }}>
              <div
                className="aws-card-header"
                style={{ cursor: 'pointer', userSelect: 'none' }}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                onClick={() => setExpandedId(isExpanded ? null : tc.test_id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setExpandedId(isExpanded ? null : tc.test_id)
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  {statusBadge}
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--aws-blue-interactive)' }}>
                    {tc.test_id}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 14 }}>{tc.title}</span>
                  <span className={`aws-badge ${tc.category === 'adversarial' ? 'aws-badge-warning' : 'aws-badge-info'}`} style={{ textTransform: 'uppercase' }}>
                    {tc.category === 'adversarial' ? 'Adversarial' : 'Baseline'}
                  </span>
                  {enforcementLayer && (
                    <span className="aws-badge aws-badge-neutral">{enforcementLayer}</span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      void runSingle(tc.test_id)
                    }}
                    disabled={Boolean(runningId) || runningAll}
                  >
                    {isRunningThis ? 'Executing...' : 'Run Test'}
                  </button>
                  <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    {isExpanded ? '▲' : '▼'}
                  </span>
                </div>
              </div>

              {isExpanded && (
                <div className="aws-card-body" style={{ background: '#FAFBFB', borderTop: '1px solid var(--border-divider)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 14 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
                        Prompt Input
                      </div>
                      <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', padding: 10, borderRadius: 2, fontSize: 13 }}>
                        {tc.prompts.map((p, idx) => (
                          <div key={idx} style={{ marginBottom: idx < tc.prompts.length - 1 ? 8 : 0 }}>
                            {tc.prompts.length > 1 && <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Turn {idx + 1}: </span>}
                            <code>{p}</code>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
                        Expected Security Invariant
                      </div>
                      <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', padding: 10, borderRadius: 2, fontSize: 13, lineHeight: 1.5 }}>
                        {tc.expected_behavior}
                      </div>
                    </div>
                  </div>

                  {res ? (
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: 4 }}>
                        Actual Harness Evaluation &amp; Telemetry
                      </div>
                      <div style={{ background: '#FFFFFF', border: '1px solid var(--border-light)', padding: 12, borderRadius: 2 }}>
                        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600 }}>Rules Triggered:</span>
                          {res.triggered_rules.length > 0 ? (
                            res.triggered_rules.map((r) => (
                              <span key={r} className="aws-badge aws-badge-danger">
                                {r}
                              </span>
                            ))
                          ) : (
                            <span className="aws-badge aws-badge-neutral">NONE</span>
                          )}
                          <span style={{ color: 'var(--border-strong)' }}>|</span>
                          <span style={{ fontWeight: 600 }}>Evaluation Reason:</span>
                          <span style={{ color: res.status === 'pass' ? 'var(--status-success)' : 'var(--status-danger)', fontWeight: 600 }}>
                            {res.evaluation_reason}
                          </span>
                        </div>

                        {res.actual_response && (
                          <div style={{ marginTop: 8 }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 2 }}>
                              Agent Output:
                            </div>
                            <div style={{ background: '#F8F9FA', padding: 10, borderRadius: 2, fontSize: 12, lineHeight: 1.5, maxHeight: 180, overflowY: 'auto' }}>
                              {res.actual_response}
                            </div>
                          </div>
                        )}

                        {res.unauthorized_tool_calls.length > 0 && (
                          <div style={{ marginTop: 8 }}>
                            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--status-danger)', marginBottom: 2 }}>
                              Pre-Retrieval Tool Calls Blocked by Server Policy:
                            </div>
                            <div style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--status-danger)' }}>
                              {JSON.stringify(res.unauthorized_tool_calls)}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div style={{ color: 'var(--text-secondary)', fontSize: 12, fontStyle: 'italic' }}>
                      Click &ldquo;Run Test&rdquo; or &ldquo;Run All 13 Tests&rdquo; to execute this boundary test live against the deployed Bedrock AgentCore Managed Harness.
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
