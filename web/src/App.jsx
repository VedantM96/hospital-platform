import React, { useState } from 'react'
import { api, setSession, getUser, getToken, clearSession } from './api'
import BillCheck from './views/BillCheck'
import Hospitals from './views/Hospitals'
import MyCases from './views/MyCases'
import Moderation from './views/Moderation'
import Legal from './views/Legal'
import ErrorBoundary from './ErrorBoundary'
import { Icon, wrap } from './ui'

const NAV = [
  { id: 'bill', label: 'Check a bill', icon: 'receipt' },
  { id: 'hospitals', label: 'Hospitals', icon: 'hospital' },
  { id: 'cases', label: 'My cases', icon: 'file' },
  { id: 'legal', label: 'Privacy', icon: 'shield' },
]

export default function App() {
  return <ErrorBoundary><AppInner /></ErrorBoundary>
}

function Brand() {
  return (
    <span className="inline-flex min-h-11 items-center gap-2.5 font-extrabold tracking-[-.035em]">
      <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-pine text-white"><Icon name="receipt" size={21} /></span>
      <span className="text-[16px] sm:text-[18px]">Hospital Platform</span>
    </span>
  )
}

function AppInner() {
  const [user, setUser] = useState(getUser())
  const [view, setView] = useState('bill')

  const login = async (phone, code, devCode) => {
    const r = await api.verifyOtp(phone, code || devCode)
    setSession(r.token, r.user)
    setUser(r.user)
  }

  const logout = () => { api.logout(); setUser(null); setView('bill') }

  if (!user) return <Login onLogin={login} />

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <header className="border-b border-line bg-white">
        <div className={`${wrap} flex min-h-[72px] items-center justify-between gap-3`}>
          <Brand />
          <nav className="flex items-center gap-1 overflow-x-auto">
            {NAV.map(n => (
              <button key={n.id} onClick={() => setView(n.id)}
                aria-current={view === n.id ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-extrabold whitespace-nowrap ${view === n.id ? 'bg-mist text-pine' : 'text-muted hover:bg-mist hover:text-pine'}`}>
                <Icon name={n.icon} size={16} />
                <span className="hidden sm:inline">{n.label}</span>
              </button>
            ))}
            {user.role === 'moderator' && (
              <button onClick={() => setView('moderation')}
                className={`inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-extrabold whitespace-nowrap ${view === 'moderation' ? 'bg-mist text-pine' : 'text-muted hover:bg-mist hover:text-pine'}`}>
                Moderation
              </button>
            )}
            <button onClick={logout}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-extrabold text-muted hover:bg-mist hover:text-pine">
              <Icon name="logout" size={16} /><span className="hidden sm:inline">Log out</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <div className={`${wrap} py-8 sm:py-10`}>
          {view === 'bill' && <BillCheck user={user} />}
          {view === 'hospitals' && <Hospitals />}
          {view === 'cases' && <MyCases />}
          {view === 'moderation' && user.role === 'moderator' && <Moderation />}
          {view === 'legal' && <Legal />}
        </div>
      </main>

      <footer className="border-t border-line bg-white">
        <div className={`${wrap} flex flex-col items-start justify-between gap-3 py-6 sm:flex-row sm:items-center`}>
          <Brand />
          <p className="max-w-md text-sm leading-relaxed text-muted sm:text-right">
            Findings are "Needs review" questions — not proof of fraud. Guidance only, not legal or medical advice.
          </p>
        </div>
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
    <div className="flex min-h-dvh items-center justify-center bg-paper px-4">
      <div className="w-full max-w-sm rounded-[20px] border border-line bg-white p-8 shadow-[0_16px_42px_#1b4f411c,0_3px_8px_#123c3108]">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[11px] bg-pine text-white"><Icon name="receipt" size={23} /></span>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight">Hospital Platform</h1>
            <p className="text-sm text-muted">Understand your bill</p>
          </div>
        </div>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          Phone verification keeps your documents private. We never store your bill.
        </p>
        {step === 'phone' ? (
          <form onSubmit={sendOtp} className="flex flex-col gap-3">
            <label htmlFor="phone" className="text-sm font-extrabold text-pine">Phone number</label>
            <input id="phone" value={phone} onChange={e => setPhone(e.target.value)} required
              placeholder="+91 …" inputMode="tel"
              className="min-h-12 rounded-lg border border-line bg-paper px-4 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-pine" />
            {error && <p role="alert" className="text-sm font-bold text-flag-ink">{error}</p>}
            <button disabled={busy} className="mt-1 inline-flex min-h-12 items-center justify-center rounded-lg bg-pine px-5 py-2.5 text-sm font-extrabold text-white hover:bg-pine-dark disabled:opacity-50">
              {busy ? 'Sending…' : 'Send code'}
            </button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-3">
            <label htmlFor="otp" className="text-sm font-extrabold text-pine">Code sent to {phone}</label>
            {devCode && <p className="rounded-lg border border-warn-soft bg-warn-soft px-3 py-2 text-xs font-bold text-warn-ink">Dev mode code: {devCode}</p>}
            <input id="otp" value={code} onChange={e => setCode(e.target.value)} required autoFocus
              placeholder="6-digit code" inputMode="numeric" autoComplete="one-time-code"
              className="min-h-12 rounded-lg border border-line bg-paper px-4 text-center text-lg font-extrabold tracking-[.3em] focus:outline-none focus:ring-2 focus:ring-pine" />
            {error && <p role="alert" className="text-sm font-bold text-flag-ink">{error}</p>}
            <button disabled={busy} className="mt-1 inline-flex min-h-12 items-center justify-center rounded-lg bg-pine px-5 py-2.5 text-sm font-extrabold text-white hover:bg-pine-dark disabled:opacity-50">
              {busy ? 'Verifying…' : 'Verify & continue'}
            </button>
            <div className="flex justify-between text-sm font-extrabold">
              <button type="button" onClick={resend} disabled={busy} className="text-pine underline decoration-[#75a398] underline-offset-4 disabled:opacity-50">Resend code</button>
              <button type="button" onClick={() => setStep('phone')} className="text-muted">Different number</button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
