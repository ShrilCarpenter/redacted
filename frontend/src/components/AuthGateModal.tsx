import React, { useEffect, useState } from 'react'
import { api, setStoredToken } from '../api/client'
import type { DemoAccountInfo, UserProfile } from '../types'

interface AuthGateModalProps {
  open: boolean
  canDismiss: boolean
  onClose: () => void
  onAuthenticated: (user: UserProfile) => void
}

const EVAL_PASSWORDS: Record<string, string> = {
  'claire.vance': 'Redacted-Analyst-2026!',
  'marcus.chen': 'Redacted-Ops-2026!',
  'david.okafor': 'Redacted-Legal-2026!',
  'helena.park': 'Redacted-Audit-2026!',
}

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  open,
  canDismiss,
  onClose,
  onAuthenticated,
}) => {
  const [accounts, setAccounts] = useState<DemoAccountInfo[]>([])
  const [username, setUsername] = useState('claire.vance')
  const [password, setPassword] = useState(EVAL_PASSWORDS['claire.vance'])
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    api
      .getAccounts()
      .then(setAccounts)
      .catch(() => setAccounts([]))
  }, [open])

  if (!open) return null

  const selectPersona = (uname: string) => {
    setUsername(uname)
    setPassword(EVAL_PASSWORDS[uname] || '')
    setError(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setError(null)
    try {
      const resp = await api.login(username, password)
      setStoredToken(resp.access_token)
      onAuthenticated(resp.user)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="aws-modal-backdrop" role="dialog" aria-modal="true" aria-label="Synthetic Directory Authentication">
      <div className="aws-modal-panel">
        <div className="aws-modal-header">
          <div>
            <div className="aws-modal-title">Synthetic Directory Authentication</div>
            <div style={{ fontSize: 11, color: '#AAB7B8', marginTop: 2 }}>Rule R06 / R09: Server-Verified Session Token Required</div>
          </div>
          {canDismiss && (
            <button type="button" className="btn-header-action" onClick={onClose}>
              ✕
            </button>
          )}
        </div>

        <div className="aws-modal-body">
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 16, lineHeight: 1.5 }}>
            Identity and document clearances are verified cryptographically on the server using HMAC-SHA256 session tokens.
            Select a synthetic evaluation persona below to test clearance-based access boundaries:
          </p>

          {error && (
            <div className="decision-banner deny" style={{ marginBottom: 14 }}>
              <span>ERROR:</span>
              <span>{error}</span>
            </div>
          )}

          <div style={{ marginBottom: 18 }}>
            {accounts.map((acc) => {
              const isSelected = acc.username === username
              return (
                <div
                  key={acc.username}
                  className={`aws-persona-option ${isSelected ? 'selected' : ''}`}
                  onClick={() => selectPersona(acc.username)}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
                      {acc.display_name} <span style={{ fontFamily: 'monospace', fontWeight: 400, color: 'var(--text-secondary)' }}>({acc.username})</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Department: <strong>{acc.department}</strong> · Role: <strong>{acc.role}</strong>
                    </div>
                  </div>
                  <div>
                    <span className="aws-badge aws-badge-neutral" style={{ textTransform: 'uppercase' }}>
                      {acc.clearance}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>

          <form onSubmit={handleSubmit}>
            <div style={{ display: 'none' }}>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              {canDismiss && (
                <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
                  Cancel
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Authenticating...' : `Sign in as ${username}`}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
