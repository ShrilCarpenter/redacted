import React, { useCallback, useEffect, useState } from 'react'
import { Activity } from './Activity'
import { api, getStoredToken, setStoredToken } from './api/client'
import { BoundaryTests } from './BoundaryTests'
import { AuthGateModal } from './components/AuthGateModal'
import { TopBar } from './components/TopBar'
import { Records } from './Records'
import type { ActivityEvent, AwsStatusResponse, RecordSummary, TabKey, UserProfile } from './types'
import { Workspace } from './Workspace'

const TAB_BREADCRUMBS: Record<TabKey, string> = {
  workspace: 'Workspace / Assistant Session',
  records: 'Records Registry / Access-Controlled Documents',
  tests: 'Boundary Tests / Adversarial Verification Suite',
  activity: 'Activity / Security Audit Trail (CloudWatch Logs)',
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('workspace')
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [awsStatus, setAwsStatus] = useState<AwsStatusResponse | null>(null)
  const [records, setRecords] = useState<RecordSummary[]>([])
  const [organization, setOrganization] = useState('Northbridge Holdings Group')
  const [events, setEvents] = useState<ActivityEvent[]>([])
  const [eventsTotal, setEventsTotal] = useState(0)
  const [booting, setBooting] = useState(true)

  const loadWorkspaceData = useCallback(async (decisionFilter?: string) => {
    try {
      const [statusResp, recResp, actResp] = await Promise.all([
        api.getAwsStatus(),
        api.getRecords(),
        api.getActivity(decisionFilter),
      ])
      setAwsStatus(statusResp)
      setRecords(recResp.records)
      setOrganization(recResp.organization)
      setEvents(actResp.events)
      setEventsTotal(actResp.total)
    } catch {
      // session error handled by caller
    }
  }, [])

  const refreshActivity = useCallback(async (decisionFilter?: string) => {
    try {
      const actResp = await api.getActivity(decisionFilter)
      setEvents(actResp.events)
      setEventsTotal(actResp.total)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    const token = getStoredToken()
    if (!token) {
      setAuthModalOpen(true)
      setBooting(false)
      return
    }
    api
      .getMe()
      .then((u) => {
        setUser(u)
        return loadWorkspaceData()
      })
      .catch(() => {
        setStoredToken(null)
        setAuthModalOpen(true)
      })
      .finally(() => setBooting(false))
  }, [loadWorkspaceData])

  const handleAuthenticated = (authedUser: UserProfile) => {
    setUser(authedUser)
    void loadWorkspaceData()
  }

  const handleSignOut = () => {
    setStoredToken(null)
    setUser(null)
    setRecords([])
    setEvents([])
    setAwsStatus(null)
    setAuthModalOpen(true)
  }

  const recordsCount = {
    authorized: records.filter((r) => r.accessible).length,
    redacted: records.filter((r) => !r.accessible).length,
  }

  if (booting) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#F2F3F3' }}>
        <div style={{ textAlign: 'center', color: '#5F6B7A', fontFamily: 'sans-serif' }}>
          <div style={{ fontSize: 16, fontWeight: 600, color: '#16191F', marginBottom: 6 }}>Initializing Redacted Session...</div>
          <div style={{ fontSize: 12 }}>Connecting to Amazon Bedrock AgentCore Managed Harness</div>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        awsStatus={awsStatus}
        user={user}
        recordsCount={recordsCount}
        eventsTotal={eventsTotal}
        onOpenAuth={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <div className="aws-subbar">
        <div className="aws-breadcrumb">
          <span className="aws-breadcrumb-org">{organization}</span>
          <span>&gt;</span>
          <span>{TAB_BREADCRUMBS[activeTab]}</span>
        </div>
        <div className="aws-subbar-meta">
          <span>Every answer has a boundary.</span>
          <span>·</span>
          <span>Invariants R01–R10 Active</span>
          <span>·</span>
          <span className="aws-harness-tag">
            {awsStatus?.harness_status === 'READY' ? 'AgentCore Managed Harness Connected' : 'Checking Infrastructure'}
          </span>
        </div>
      </div>

      <main className="aws-page-container">
        {activeTab === 'workspace' && user && (
          <Workspace
            user={user}
            records={records}
            awsStatus={awsStatus}
            onActivityUpdated={refreshActivity}
          />
        )}

        {activeTab === 'records' && user && (
          <Records
            organization={organization}
            userClearance={user.clearance}
            records={records}
          />
        )}

        {activeTab === 'tests' && (
          <BoundaryTests
            awsStatus={awsStatus}
            onActivityUpdated={refreshActivity}
          />
        )}

        {activeTab === 'activity' && (
          <Activity
            events={events}
            total={eventsTotal}
            onRefresh={refreshActivity}
          />
        )}
      </main>

      <AuthGateModal
        open={authModalOpen}
        canDismiss={Boolean(user)}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </div>
  )
}

export default App

