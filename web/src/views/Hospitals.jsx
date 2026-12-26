import React, { useEffect, useState } from 'react'
import { api } from '../api'
import { Icon, Card, primaryBtn, secondaryBtn } from '../ui'

export default function Hospitals() {
  const [q, setQ] = useState('')
  const [list, setList] = useState([])
  const [profile, setProfile] = useState(null)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [reviewForm, setReviewForm] = useState({ rating: 5, text: '' })
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const t = setTimeout(() => api.hospitals(q).then(r => setList(r.hospitals)).catch(() => {}), 250)
    return () => clearTimeout(t)
  }, [q])

  const open = async (slug) => {
    setProfile(null); setMsg(''); setLoadingProfile(true)
    try { setProfile(await api.hospital(slug)) }
    catch (e) { setMsg(e.message) } finally { setLoadingProfile(false) }
  }

  const submitReview = async () => {
    try {
      await api.createReview({ hospital_slug: profile.hospital.slug, ...reviewForm })
      setMsg('Review submitted — it will appear after moderation.')
      setReviewForm({ rating: 5, text: '' })
    } catch (e) { setMsg(e.message) }
  }

  if (loadingProfile) {
    return <p className="py-8 text-center text-sm text-muted">Loading hospital profile…</p>
  }

  if (profile) {
    const h = profile.hospital
    return (
      <div className="flex flex-col gap-5">
        <button onClick={() => setProfile(null)} className="inline-flex min-h-11 items-center gap-1 self-start rounded-lg px-2 text-sm font-extrabold text-pine hover:bg-mist">
          <Icon name="back" size={16} /> All hospitals
        </button>
        <Card className="p-6">
          <h1 className="text-2xl font-extrabold tracking-tight">{h.name}</h1>
          <p className="text-sm text-muted">{h.city} · {h.type}</p>
          <p className="mt-2 text-xs text-muted">
            Source: {h.source} · checked {h.checked_date}
          </p>
          {Object.keys(h.facts).length > 0 && (
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {Object.entries(h.facts).map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted">{k.replace(/_/g, ' ')}</dt><dd className="font-semibold">{v || '—'}</dd></div>
              ))}
            </dl>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-extrabold tracking-tight">Patient experience</h2>
          {profile.reviews.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No published reviews yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {profile.reviews.map(r => (
                <li key={r.id} className="border-b border-line pb-3 last:border-0">
                  <div className="text-warn-ink" aria-label={`${r.rating} out of 5 stars`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                  <p className="mt-1 text-sm">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <h3 className="text-sm font-extrabold text-pine">Write a review</h3>
            <div className="mt-2 flex gap-1">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                  onClick={() => setReviewForm(f => ({ ...f, rating: n }))}
                  className={`text-2xl ${reviewForm.rating >= n ? 'text-warn-ink' : 'text-line'}`}>★</button>
              ))}
            </div>
            <textarea value={reviewForm.text} onChange={e => setReviewForm(f => ({ ...f, text: e.target.value }))}
              rows={3} placeholder="Your experience (min 10 characters)"
              className="mt-2 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
            <button onClick={submitReview} disabled={reviewForm.text.length < 10} className={`${primaryBtn} mt-2`}>
              Submit for moderation
            </button>
            {msg && <p role="status" className="mt-2 text-sm text-muted">{msg}</p>}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-extrabold tracking-tight">Billing record</h2>
          <p className="mt-1 text-sm text-muted">{profile.billing_records.note}</p>
          {profile.billing_records.public && profile.billing_records.verified_cases != null && (
            <p className="mt-2 text-sm font-semibold">Verified billing outcomes: {profile.billing_records.verified_cases}</p>
          )}
        </Card>

        {profile.doctors.length > 0 && (
          <Card className="p-6">
            <h2 className="text-lg font-extrabold tracking-tight">Doctors</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {profile.doctors.map((d, i) => <li key={i}>{d.name}{d.affiliation ? ` — ${d.affiliation}` : ''}</li>)}
            </ul>
          </Card>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search hospitals…"
          aria-label="Search hospitals"
          className="min-h-12 w-full rounded-lg border border-line bg-white pl-11 pr-4 text-sm font-semibold" />
      </div>
      {msg && <p role="alert" className="text-sm font-bold text-flag-ink">{msg}</p>}
      <Card className="divide-y divide-line">
        {list.map(h => (
          <button key={h.slug} onClick={() => open(h.slug)}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-mist">
            <span>
              <span className="block font-extrabold">{h.name}</span>
              <span className="block text-xs text-muted">{h.city} · {h.type} · checked {h.checked_date}</span>
            </span>
            <Icon name="chevron" size={16} className="text-muted" />
          </button>
        ))}
        {list.length === 0 && <p className="px-5 py-6 text-sm text-muted">No hospitals found.</p>}
      </Card>
    </div>
  )
}
