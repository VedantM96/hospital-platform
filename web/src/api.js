const TOKEN_KEY = 'hp_token'
const USER_KEY = 'hp_user'

export function getToken() { return localStorage.getItem(TOKEN_KEY) }
export function getUser() {
  try { return JSON.parse(localStorage.getItem(USER_KEY)) } catch { return null }
}
export function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

async function req(path, opts = {}) {
  const headers = { ...(opts.headers || {}) }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(path, { ...opts, headers })
  if (res.status === 401) { clearSession(); window.location.reload(); }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = data.detail || data.message || `Request failed (${res.status})`
    throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg))
  }
  return data
}

export const api = {
  health: () => fetch('/api/health').then(r => r.json()),
  requestOtp: (phone) => req('/api/auth/otp', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone }),
  }),
  verifyOtp: (phone, code) => req('/api/auth/verify', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  }),
  me: () => req('/api/auth/me'),
  logout: () => clearSession(),
  deleteMe: () => req('/api/auth/me', { method: 'DELETE' }),

  audit: (files) => {
    const fd = new FormData()
    Object.entries(files).forEach(([k, f]) => f && fd.append(k, f))
    return req('/api/audit', { method: 'POST', body: fd })
  },
  sampleAudit: (packet) => req(`/api/audit/sample/${packet}`, { method: 'POST' }),

  hospitals: (q = '') => req(`/api/hospitals${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  hospital: (slug) => req(`/api/hospitals/${slug}`),

  createReview: (body) => req('/api/reviews', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
  myReviews: () => req('/api/me/reviews'),
  deleteReview: (id) => req(`/api/reviews/${id}`, { method: 'DELETE' }),

  createCase: (body, idemKey) => req('/api/billing-cases', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idemKey || crypto.randomUUID() },
    body: JSON.stringify(body),
  }),
  myCases: () => req('/api/me/cases'),
  submitOutcome: (id, outcome) => req(`/api/cases/${id}/outcome`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ outcome }),
  }),
  replyCase: (id, text) => req(`/api/cases/${id}/reply`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  }),

  modQueue: () => req('/api/moderation/queue'),
  modReview: (id, action, note) => req(`/api/moderation/reviews/${id}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, note }),
  }),
  modCase: (id, action, note) => req(`/api/moderation/cases/${id}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, note }),
  }),
}
