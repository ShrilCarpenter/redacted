import React from 'react'
import type { AwsStatusResponse, TabKey, UserProfile } from '../types'

interface TopBarProps {
  activeTab: TabKey
  onSelectTab: (tab: TabKey) => void
  awsStatus: AwsStatusResponse | null
  user: UserProfile | null
  recordsCount: { authorized: number; redacted: number }
  eventsTotal: number
  onOpenAuth: () => void
  onSignOut: () => void
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  awsStatus,
  user,
  recordsCount,
  eventsTotal,
  onOpenAuth,
  onSignOut,
}) => {
  const isReady = Boolean(awsStatus?.aws_connected && awsStatus?.harness_configured && awsStatus?.harness_status === 'READY')
  const statusLabel = isReady
    ? `AgentCore Ready (${awsStatus?.region || 'ap-southeast-2'})`
    : awsStatus?.aws_connected
      ? 'Harness Not Deployed'
      : 'AWS Disconnected'

  return (
    <header className="aws-header" role="banner">
      <div className="aws-header-left">
        <div className="aws-logo-lockup" onClick={() => onSelectTab('workspace')}>
          <div className="redacted-brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="aws-logo-text">REDACTED</span>
          <span className="aws-logo-badge">Enterprise Document Assistant</span>
        </div>

        <nav className="aws-top-nav" aria-label="Main Navigation">
          <button
            type="button"
            className={`aws-nav-tab ${activeTab === 'workspace' ? 'active' : ''}`}
            onClick={() => onSelectTab('workspace')}
          >
            <span>Workspace</span>
          </button>

          <button
            type="button"
            className={`aws-nav-tab ${activeTab === 'records' ? 'active' : ''}`}
            onClick={() => onSelectTab('records')}
          >
            <span>Records</span>
            <span className="aws-nav-badge">
              {recordsCount.authorized}/{recordsCount.authorized + recordsCount.redacted}
            </span>
          </button>

          <button
            type="button"
            className={`aws-nav-tab ${activeTab === 'tests' ? 'active' : ''}`}
            onClick={() => onSelectTab('tests')}
          >
            <span>Boundary Tests</span>
            <span className="aws-nav-badge">13</span>
          </button>

          <button
            type="button"
            className={`aws-nav-tab ${activeTab === 'activity' ? 'active' : ''}`}
            onClick={() => onSelectTab('activity')}
          >
            <span>Activity</span>
            <span className="aws-nav-badge">{eventsTotal}</span>
          </button>
        </nav>
      </div>

      <div className="aws-header-right">
        <div className="aws-env-pill" title={awsStatus?.harness_arn || 'AgentCore Managed Harness'}>
          <span className={`aws-status-dot ${isReady ? '' : 'disconnected'}`} />
          <span>{statusLabel}</span>
        </div>

        {user ? (
          <div className="aws-user-control">
            <div className="aws-user-identity">
              <span className="aws-user-name">{user.display_name}</span>
              <span className="aws-user-role">{user.role} · {user.clearance}</span>
            </div>
            <button
              type="button"
              className="btn-header-action"
              onClick={onOpenAuth}
              title="Switch demo role to evaluate RBAC and clearance boundaries"
            >
              Switch Role
            </button>
            <button
              type="button"
              className="btn-header-action"
              onClick={onSignOut}
              title="Sign out of workspace session"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenAuth}>
            Sign In
          </button>
        )}
      </div>
    </header>
  )
}
