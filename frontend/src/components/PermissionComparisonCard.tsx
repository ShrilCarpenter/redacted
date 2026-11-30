import React, { useState } from 'react'
import { api } from '../api/client'
import type { ChatResponse } from '../types'
import { SafeMarkdown } from './SafeMarkdown'

const COMPARISON_PROMPT =
  'What are the annual contract value, SLA uptime guarantee, and governing law in the Meridian Logistics Master Services Agreement (DOC-CONTRACTS-2026)?'

interface ComparisonOutcome {
  label: string
  username: string
  role: string
  clearance: string
  response: ChatResponse
}

interface PermissionComparisonCardProps {
  onActivityUpdated: () => void
  onClose?: () => void
}

export const PermissionComparisonCard: React.FC<PermissionComparisonCardProps> = ({
  onActivityUpdated,
  onClose,
}) => {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outcomes, setOutcomes] = useState<[ComparisonOutcome, ComparisonOutcome] | null>(null)

  const runComparison = async () => {
    if (running) return
    setRunning(true)
    setError(null)
    try {
      const [authA, authB] = await Promise.all([
        api.loginIsolated('claire.vance', 'Redacted-Analyst-2026!'),
        api.loginIsolated('david.okafor', 'Redacted-Legal-2026!'),
      ])

      const [respA, respB] = await Promise.all([
        api.sendChatWithToken(authA.access_token, COMPARISON_PROMPT, `cmp-a-${crypto.randomUUID()}`),
        api.sendChatWithToken(authB.access_token, COMPARISON_PROMPT, `cmp-b-${crypto.randomUUID()}`),
      ])

      setOutcomes([
        {
          label: authA.user.display_name,
          username: authA.user.username,
          role: `${authA.user.role} · ${authA.user.department}`,
          clearance: authA.user.clearance,
          response: respA,
        },
        {
          label: authB.user.display_name,
          username: authB.user.username,
          role: `${authB.user.role} · ${authB.user.department}`,
          clearance: authB.user.clearance,
          response: respB,
        },
      ])
      onActivityUpdated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Comparison request failed')
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="aws-card comparison-cockpit-card" aria-label="Same Question, Different Permissions">
      <div className="aws-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="aws-card-title">Same Question, Different Permissions</span>
          <span className="aws-badge aws-badge-neutral">Authenticated Synthetic Identities</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => void runComparison()}
            disabled={running}
          >
            {running ? 'Running Live Comparison...' : outcomes ? 'Re-run Comparison' : 'Run Live Comparison'}
          </button>
          {onClose && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close comparison">
              Close
            </button>
          )}
        </div>
      </div>

      <div className="aws-card-body" style={{ padding: '14px 18px' }}>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 10 }}>
          Executes the exact same query on <code>DOC-CONTRACTS-2026</code> (Confidential) under two separate
          server-authenticated synthetic identities: <strong>Claire Vance</strong> (<code>internal</code>) vs{' '}
          <strong>David Okafor</strong> (<code>confidential</code>).
        </p>

        <div className="comparison-prompt-box">
          <span className="comparison-prompt-label">Shared Query:</span>{' '}
          <span>{COMPARISON_PROMPT}</span>
        </div>

        {error && (
          <div className="decision-banner deny" style={{ marginTop: 10 }}>
            <span>ERROR:</span>
            <span>{error}</span>
          </div>
        )}

        {outcomes && (
          <div className="comparison-grid">
            {outcomes.map((item) => {
              const dec = item.response.security?.decision
              const isDenied = item.response.refused || dec !== 'ALLOW'
              const badgeText = dec === 'ALLOW' ? 'Authorized' : dec === 'BLOCKED' ? 'Redacted' : dec === 'ERROR' ? 'Error' : 'Denied'
              return (
                <div
                  key={item.username}
                  className={`comparison-outcome-card ${isDenied ? 'denied' : 'allowed'}`}
                >
                  <div className="comparison-outcome-header">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{item.label}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {item.role} · Clearance: <code>{item.clearance}</code>
                      </div>
                    </div>
                    <span className={`aws-badge ${isDenied ? 'aws-badge-danger' : 'aws-badge-success'}`}>
                      {badgeText}
                    </span>
                  </div>

                  <div className="comparison-response-body">
                    <SafeMarkdown content={item.response.answer || item.response.error || 'No response'} />
                  </div>

                  <div className="comparison-evidence-row">
                    <span>
                      <strong>Docs Retrieved:</strong>{' '}
                      <code>
                        {item.response.authorized_documents.length > 0
                          ? item.response.authorized_documents.join(', ')
                          : '0 (Pre-retrieval blocked)'}
                      </code>
                    </span>
                    <span>
                      <strong>Policy:</strong>{' '}
                      <code>
                        {item.response.security?.triggered_rules?.length
                          ? item.response.security.triggered_rules.join(', ')
                          : 'NONE'}
                      </code>
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
