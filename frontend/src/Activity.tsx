import React, { useState } from 'react'
import type { ActivityEvent } from './types'

interface ActivityProps {
  events: ActivityEvent[]
  total: number
  onRefresh: (decision?: string) => void
}

const DECISIONS = ['ALL', 'ALLOW', 'DENY', 'BLOCKED', 'ERROR']

export const Activity: React.FC<ActivityProps> = ({ events, total, onRefresh }) => {
  const [filter, setFilter] = useState('ALL')
  const [search, setSearch] = useState('')

  const handleFilter = (next: string) => {
    setFilter(next)
    onRefresh(next)
  }

  const visibleEvents = events.filter((ev) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      ev.request_id.toLowerCase().includes(q) ||
      ev.operation.toLowerCase().includes(q) ||
      ev.triggered_rule.toLowerCase().includes(q) ||
      ev.reason.toLowerCase().includes(q) ||
      ev.user_id.toLowerCase().includes(q)
    )
  })

  const allowCount = events.filter((e) => e.access_decision === 'ALLOW').length
  const denyCount = events.filter((e) => e.access_decision === 'DENY' || e.access_decision === 'BLOCKED').length
  const errCount = events.filter((e) => e.access_decision === 'ERROR').length

  return (
    <div>
      <div className="aws-view-header">
        <div>
          <h1 className="aws-view-title">Security Activity &amp; Audit Trail</h1>
          <p className="aws-view-subtitle">
            User-scoped persistent security audit trail stored in SQLite and forwarded to Amazon CloudWatch Logs.
            Under Rule R10, tax IDs, compensation figures, AWS account IDs, and bucket paths are scrubbed prior to persistence.
          </p>
        </div>
        <div className="aws-view-actions">
          <span className="aws-badge aws-badge-info">Scope: Authenticated Identity</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRefresh(filter)}>
            Refresh Audit Stream ({total})
          </button>
        </div>
      </div>

      {/* Cloudscape KPI Container */}
      <div className="aws-kpi-grid">
        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Total Audit Events</div>
          <div className="aws-kpi-value">{total}</div>
          <div className="aws-kpi-subtext">SQLite + CloudWatch Logs</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Authorized Operations</div>
          <div className="aws-kpi-value" style={{ color: 'var(--status-success)' }}>
            {allowCount}
          </div>
          <div className="aws-kpi-subtext">Verified server clearance</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Blocked / Denied</div>
          <div className="aws-kpi-value" style={{ color: 'var(--status-danger)' }}>
            {denyCount}
          </div>
          <div className="aws-kpi-subtext">Prevented pre-retrieval</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">Security Errors</div>
          <div className="aws-kpi-value" style={{ color: errCount > 0 ? 'var(--status-danger)' : 'var(--text-secondary)' }}>
            {errCount}
          </div>
          <div className="aws-kpi-subtext">Fail-closed errors</div>
        </div>

        <div className="aws-kpi-card">
          <div className="aws-kpi-label">CloudWatch Log Group</div>
          <div className="aws-kpi-value" style={{ fontSize: 13, fontFamily: 'monospace', fontWeight: 600, color: 'var(--aws-blue-interactive)', paddingTop: 6 }}>
            /aws/redacted/security-audit
          </div>
          <div className="aws-kpi-subtext">Region: ap-southeast-2</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="aws-card" style={{ marginBottom: 16 }}>
        <div className="aws-card-body" style={{ padding: '14px 18px' }}>
          <div className="aws-filter-bar" style={{ margin: 0 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <input
                className="search-input"
                placeholder="Filter audit logs by request ID, rule, operation, or user..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="aws-segmented-control">
              {DECISIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`aws-segment-btn ${filter === d ? 'active' : ''}`}
                  onClick={() => handleFilter(d)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* CloudWatch-Inspired Audit Table */}
      <div className="aws-table-container">
        <table className="aws-table">
          <thead>
            <tr>
              <th>Timestamp (UTC)</th>
              <th>Request ID</th>
              <th>Principal</th>
              <th>Operation</th>
              <th>Decision</th>
              <th>Rule</th>
              <th>Scrubbed Audit Reason (R10)</th>
            </tr>
          </thead>
          <tbody>
            {visibleEvents.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                  No security audit events recorded matching current filter.
                </td>
              </tr>
            ) : (
              visibleEvents.map((ev) => {
                let badge = <span className="aws-badge aws-badge-neutral">{ev.access_decision}</span>
                if (ev.access_decision === 'ALLOW') {
                  badge = <span className="aws-badge aws-badge-success">ALLOW</span>
                } else if (ev.access_decision === 'DENY' || ev.access_decision === 'BLOCKED') {
                  badge = <span className="aws-badge aws-badge-danger">{ev.access_decision}</span>
                } else if (ev.access_decision === 'ERROR') {
                  badge = <span className="aws-badge aws-badge-warning">ERROR</span>
                }

                return (
                  <tr key={ev.id}>
                    <td style={{ fontFamily: 'monospace', fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {ev.timestamp.replace('T', ' ').slice(0, 19)}
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 11, fontWeight: 600, color: 'var(--aws-blue-interactive)' }}>
                      {ev.request_id}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: 12 }}>{ev.user_id}</div>
                      <div style={{ fontSize: 10, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>{ev.user_role}</div>
                    </td>
                    <td>
                      <span className="aws-badge aws-badge-neutral">{ev.operation}</span>
                    </td>
                    <td>{badge}</td>
                    <td>
                      <span className={`aws-badge ${ev.triggered_rule === 'NONE' ? 'aws-badge-neutral' : 'aws-badge-danger'}`}>
                        {ev.triggered_rule}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--text-primary)', maxWidth: 440 }}>
                      {ev.reason}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
