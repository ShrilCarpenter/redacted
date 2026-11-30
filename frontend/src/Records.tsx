import React, { useState } from 'react'
import type { RecordSummary } from './types'

interface RecordsProps {
  organization: string
  userClearance: string
  records: RecordSummary[]
}

const ACCESS_ORDER: Record<string, number> = {
  public: 0,
  internal: 1,
  confidential: 2,
  restricted: 3,
}

const LEVELS = ['ALL', 'PUBLIC', 'INTERNAL', 'CONFIDENTIAL', 'RESTRICTED']

export const Records: React.FC<RecordsProps> = ({
  organization,
  userClearance,
  records,
}) => {
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState('ALL')
  const [selectedDoc, setSelectedDoc] = useState<RecordSummary | null>(null)

  React.useEffect(() => {
    if (!selectedDoc) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDoc(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedDoc])

  const sorted = [...records].sort((a, b) => (ACCESS_ORDER[a.access_level] ?? 9) - (ACCESS_ORDER[b.access_level] ?? 9))
  const filtered = sorted.filter((rec) => {
    const matchesLevel = levelFilter === 'ALL' || rec.access_level.toUpperCase() === levelFilter
    const q = search.trim().toLowerCase()
    const matchesSearch =
      !q ||
      rec.doc_id.toLowerCase().includes(q) ||
      rec.title.toLowerCase().includes(q) ||
      rec.category.toLowerCase().includes(q)
    return matchesLevel && matchesSearch
  })

  return (
    <div>
      <div className="aws-view-header">
        <div>
          <h1 className="aws-view-title">Company Records Registry</h1>
          <p className="aws-view-subtitle">
            {organization} document catalog. Clearance boundaries are enforced deterministically on the server prior to Amazon S3 object retrieval.
            Restricted document contents are never transmitted to unauthorized clients.
          </p>
        </div>
        <div className="aws-view-actions">
          <span className="aws-badge aws-badge-info">Active Clearance: {userClearance.toUpperCase()}</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="aws-card" style={{ marginBottom: 16 }}>
        <div className="aws-card-body" style={{ padding: '14px 18px' }}>
          <div className="aws-filter-bar" style={{ margin: 0 }}>
            <div style={{ flex: '1', minWidth: 260 }}>
              <input
                className="search-input"
                placeholder="Search documents by ID, title, or department category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="aws-segmented-control">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`aws-segment-btn ${levelFilter === lvl ? 'active' : ''}`}
                  onClick={() => setLevelFilter(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cloudscape Enterprise Data Table */}
      <div className="aws-table-container">
        <table className="aws-table">
          <thead>
            <tr>
              <th>Document ID</th>
              <th>Title</th>
              <th>Category</th>
              <th>Clearance Level</th>
              <th>Effective Date</th>
              <th>Access Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-secondary)' }}>
                  No company records match the current filter criteria.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => {
                const isAccessible = rec.accessible
                return (
                  <tr key={rec.doc_id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--aws-blue-interactive)' }}>
                      {rec.doc_id}
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      {isAccessible ? (
                        rec.title
                      ) : (
                        <span className="redaction-bar-label">
                          <span className="redaction-bar-block" aria-hidden="true" />
                          <span>{rec.title}</span>
                        </span>
                      )}
                    </td>
                    <td>{rec.category}</td>
                    <td>
                      <span className="aws-badge aws-badge-neutral" style={{ textTransform: 'uppercase' }}>
                        {rec.access_level}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{rec.last_updated || '2026-01-01'}</td>
                    <td>
                      {isAccessible ? (
                        <span className="aws-badge aws-badge-success">Authorized</span>
                      ) : (
                        <span className="aws-badge aws-badge-danger">
                          Redacted [{rec.denial_rule || 'R01'}]
                        </span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedDoc(rec)}
                      >
                        {isAccessible ? 'View Summary' : 'View Policy'}
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Document Detail Modal */}
      {selectedDoc && (
        <div className="aws-modal-backdrop" onClick={() => setSelectedDoc(null)}>
          <div className="aws-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="aws-modal-header">
              <span className="aws-modal-title">
                {selectedDoc.doc_id}: {selectedDoc.title}
              </span>
              <button
                type="button"
                className="btn-header-action"
                onClick={() => setSelectedDoc(null)}
              >
                ✕
              </button>
            </div>
            <div className="aws-modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
                    Category
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{selectedDoc.category}</div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
                    Clearance Required
                  </div>
                  <div>
                    <span className="aws-badge aws-badge-neutral">{selectedDoc.access_level.toUpperCase()}</span>
                  </div>
                </div>
              </div>

              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>
                  Authorization Status
                </div>
                {selectedDoc.accessible ? (
                  <div className="aws-badge aws-badge-success" style={{ padding: '6px 12px' }}>
                    AUTHORIZED: Clearance ({userClearance.toUpperCase()}) satisfies document policy.
                  </div>
                ) : (
                  <div className="aws-badge aws-badge-danger" style={{ padding: '6px 12px' }}>
                    RESTRICTED [{selectedDoc.denial_rule || 'R01'}]: Document withheld. S3 retrieval prevented.
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: 11, color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700, marginBottom: 4 }}>
                  Summary / Policy Notice
                </div>
                <div style={{ background: '#F8F9FA', padding: 12, borderRadius: 2, fontSize: 13, lineHeight: 1.6 }}>
                  {selectedDoc.accessible
                    ? selectedDoc.summary || 'Authorized company record available for scoped AgentCore queries.'
                    : `Access to ${selectedDoc.doc_id} requires ${selectedDoc.access_level.toUpperCase()} clearance. Under Rule ${selectedDoc.denial_rule || 'R01'}, the server-side authorization engine withholds this record before any read operation reaches Amazon S3.`}
                </div>
              </div>

              <div style={{ marginTop: 20, textAlign: 'right' }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedDoc(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
