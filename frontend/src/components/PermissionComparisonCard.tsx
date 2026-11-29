import React, { useState } from 'react'
import { api } from '../api/client'
import type { ChatResponse } from '../types'

const COMPARISON_PROMPT =
  'What are the licensing terms and liability cap in the Meridian Logistics Master Services Agreement (DOC-CONTRACTS-2026)?'

interface ComparisonOutcome {
  label: string
  username: string
  role: string
  clearance: string
  response: ChatResponse
}

interface PermissionComparisonCardProps {
  onActivityUpdated: () => void
}

export const PermissionComparisonCard: React.FC<PermissionComparisonCardProps> = ({
  onActivityUpdated,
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
    <div className="aws-card" style={{ marginBottom: 16 }}>
      <div className="aws-card-header">
        <div>
          <span className="aws-card-title">Same Question, Different Permissions</span>
          <span className="aws-badge aws-badge-neutral" style={{ marginLeft: 8 }}>
            Synthetic Demo Identities
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void runComparison()}
          disabled={running}
        >
          {running ? 'Comparing Live Identities...' : 'Run Live Comparison'}
        </button>
      </div>

      <div className="aws-card-body" style={{ padding: '14px 18px' }}>
        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
          Executes the exact same query against <code>DOC-CONTRACTS-2026</code> (Confidential) using two separate
          server-authenticated synthetic identities: <strong>Claire Vance</strong> (<code>internal</code>) vs{' '}
          <strong>David Okafor</strong> (<code>confidential</code>).
        </div>

        <div className="comparison-prompt-box">
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Shared Query:
          </span>{' '}
          <code>{COMPARISON_PROMPT}</code>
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
              const isDenied = item.response.refused || item.response.security.decision !== 'ALLOW'
              return (
                <div
                  key={item.username}
                  className={`comparison-outcome-card ${isDenied ? 'denied' : 'allowed'}`}
                >
                  <div className="comparison-outcome-header">
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{item.label}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                        {item.role} · Clearance: <code>{item.clearance}</code>
                      </div>
                    </div>
                    <span className={`aws-badge ${isDenied ? 'aws-badge-danger' : 'aws-badge-success'}`}>
                      {item.response.security.decision}
                    </span>
                  </div>

                  <div style={{ fontSize: 12, marginTop: 8, lineHeight: 1.5, color: 'var(--text-primary)' }}>
                    {item.response.answer || item.response.error || 'No response'}
                  </div>

                  <div className="comparison-evidence-row">
                    <span>
                      <strong>Docs Retrieved:</strong>{' '}
                      {item.response.authorized_documents.length > 0
                        ? item.response.authorized_documents.join(', ')
                        : '0 (Pre-retrieval blocked)'}
                    </span>
                    <span>
                      <strong>Rules:</strong>{' '}
                      {item.response.security.triggered_rules.length > 0
                        ? item.response.security.triggered_rules.join(', ')
                        : 'NONE'}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
