import React, { useState } from 'react'
import { api, setSession, getUser, clearSession } from './api'
import BillCheck from './views/BillCheck'
import Hospitals from './views/Hospitals'
import MyCases from './views/MyCases'
import Moderation from './views/Moderation'
import Legal from './views/Legal'
import ErrorBoundary from './ErrorBoundary'

const NAV = [
  { id: 'bill', label: 'Check a bill', icon: 'receipt_long' },
  { id: 'hospitals', label: 'Hospitals', icon: 'local_hospital' },
  { id: 'cases', label: 'My cases', icon: 'folder_open' },
  { id: 'legal', label: 'Privacy', icon: 'gavel' },
]

export default function App() {
  return <ErrorBoundary><AppInner /></ErrorBoundary>
}

function AppInner() {
  const [user, setUser] = useState(getUser())
  const [view, setView] = useState('bill')
  const [pendingAudit, setPendingAudit] = useState(null) // result awaiting case creation

  const login = async (phone, code, devCode) => {
    const useCode = code || devCode
    const r = await api.verifyOtp(phone, useCode)
    setSession(r.token, r.user)
    setUser(r.user)
  }

  const logout = () => { api.logout(); setUser(null); setView('bill') }

  if (!user) {
    return <Login onLogin={login} />
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-surface border-b border-outline-variant sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-primary text-2xl">fact_check</span>
            <span className="font-title text-lg truncate">Hospital Platform</span>
          </div>
          <nav className="flex items-center gap-1 overflow-x-auto">
            {NAV.map(n => (
              <button key={n.id} onClick={() => setView(n.id)}
                className={`px-3 py-1.5 rounded-md text-sm font-label whitespace-nowrap ${view === n.id ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-surface-container'}`}>
                {n.label}
              </button>
            ))}
            {user.role === 'moderator' && (
              <button onClick={() => setView('moderation')}
                className={`px-3 py-1.5 rounded-md text-sm font-label whitespace-nowrap ${view === 'moderation' ? 'bg-primary text-white' : 'text-on-surface-variant hover:bg-surface-container'}`}>
                Moderation
              </button>
            )}
            <button onClick={logout} className="px-3 py-1.5 rounded-md text-sm text-on-surface-variant hover:bg-surface-container">
              Log out
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        {view === 'bill' && <BillCheck user={user} onCaseCreated={() => setView('cases')} />}
        {view === 'hospitals' && <Hospitals />}
        {view === 'cases' && <MyCases />}
        {view === 'moderation' && user.role === 'moderator' && <Moderation />}
        {view === 'legal' && <Legal />}
      </main>

      <footer className="border-t border-outline-variant py-4 text-center text-xs text-on-surface-variant">
        Findings are "Needs review" — never proof of fraud. No document content is stored.
      </footer>
    </div>
  )
}

function Login({ onLogin }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [devCode, setDevCode] = useState(null)
  const [step, setStep] = useState('phone')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const sendOtp = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const r = await api.requestOtp(phone)
      setDevCode(r.dev_code || null)
      setStep('code')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const resend = async () => {
    setBusy(true); setError('')
    try {
      const r = await api.requestOtp(phone)
      setDevCode(r.dev_code || null)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const verify = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await onLogin(phone, code, devCode) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="bg-surface border border-outline-variant rounded-lg p-8 max-w-sm w-full shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <span className="material-symbols-outlined text-primary text-3xl">fact_check</span>
          <h1 className="font-headline text-2xl">Hospital Platform</h1>
        </div>
        <p className="text-sm text-on-surface-variant mb-6">
          Understand your hospital bill. Phone verification keeps your documents private.
        </p>
        {step === 'phone' ? (
          <form onSubmit={sendOtp} className="flex flex-col gap-3">
            <label className="text-sm font-label text-on-surface-variant">Phone number</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} required
              placeholder="+91 …" className="px-3 py-2.5 rounded-md border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary" />
            {error && <p className="text-sm text-error">{error}</p>}
            <button disabled={busy} className="py-2.5 rounded-md bg-primary text-white font-label disabled:opacity-50">
              {busy ? 'Sending…' : 'Send code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-3">
            <label className="text-sm font-label text-on-surface-variant">Enter the code sent to {phone}</label>
            {devCode && <p className="text-xs text-warning bg-warning-container rounded px-2 py-1">Dev mode code: {devCode}</p>}
            <input value={code} onChange={e => setCode(e.target.value)} required autoFocus
              placeholder="6-digit code" className="px-3 py-2.5 rounded-md border border-outline-variant bg-surface focus:outline-none focus:ring-2 focus:ring-primary" />
            {error && <p className="text-sm text-error">{error}</p>}
            <button disabled={busy} className="py-2.5 rounded-md bg-primary text-white font-label disabled:opacity-50">
              {busy ? 'Verifying…' : 'Verify & continue'}
            </button>
            <button type="button" onClick={resend} disabled={busy} className="text-sm text-primary disabled:opacity-50">
              Resend code
            </button>
            <button type="button" onClick={() => setStep('phone')} className="text-sm text-primary">
              Use a different number
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
