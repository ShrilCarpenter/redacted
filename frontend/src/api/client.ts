import type {
  ActivityResponse,
  AwsStatusResponse,
  BoundaryTestCase,
  ChatResponse,
  DemoAccountInfo,
  LoginResponse,
  RecordsListResponse,
  RunTestsResponse,
  UserProfile,
} from '../types'

const TOKEN_KEY = 'redacted_session_token'
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token)
  } else {
    sessionStorage.removeItem(TOKEN_KEY)
  }
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken()
  const headers = new Headers(init.headers || {})
  headers.set('Content-Type', 'application/json')
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const url = path.startsWith('http') ? path : `${API_BASE}${path}`
  const res = await fetch(url, { ...init, headers })
  if (!res.ok) {
    let detail = `HTTP ${res.status}`
    try {
      const body = await res.json()
      if (body?.detail?.message) {
        detail = `[${body.detail.rule || 'DENY'}] ${body.detail.message}`
      } else if (typeof body?.detail === 'string') {
        detail = body.detail
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(detail)
  }
  return (await res.json()) as T
}

export const api = {
  getAccounts: () => apiRequest<DemoAccountInfo[]>('/api/auth/accounts'),
  login: (username: string, password: string) =>
    apiRequest<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getMe: () => apiRequest<UserProfile>('/api/auth/me'),
  getAwsStatus: () => apiRequest<AwsStatusResponse>('/api/aws/status'),
  getRecords: () => apiRequest<RecordsListResponse>('/api/records'),
  getRecordDetail: (docId: string) => apiRequest<Record<string, unknown>>(`/api/records/${encodeURIComponent(docId)}`),
  sendChat: (prompt: string, sessionId?: string) =>
    apiRequest<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt, session_id: sessionId }),
    }),
  loginIsolated: async (username: string, password: string): Promise<LoginResponse> => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    })
    if (!res.ok) throw new Error(`Login failed (HTTP ${res.status})`)
    return (await res.json()) as LoginResponse
  },
  sendChatWithToken: async (token: string, prompt: string, sessionId?: string): Promise<ChatResponse> => {
    const res = await fetch(`${API_BASE}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ prompt, session_id: sessionId }),
    })
    if (!res.ok) throw new Error(`Chat failed (HTTP ${res.status})`)
    return (await res.json()) as ChatResponse
  },
  getTests: () => apiRequest<BoundaryTestCase[]>('/api/tests'),
  getLatestTests: () => apiRequest<RunTestsResponse | null>('/api/tests/latest'),
  runTests: (testIds?: string[]) =>
    apiRequest<RunTestsResponse>('/api/tests/run', {
      method: 'POST',
      body: JSON.stringify({ test_ids: testIds ?? null }),
    }),
  getActivity: (decision?: string) => {
    const q = decision && decision !== 'ALL' ? `?decision=${encodeURIComponent(decision)}` : ''
    return apiRequest<ActivityResponse>(`/api/activity${q}`)
  },
}
