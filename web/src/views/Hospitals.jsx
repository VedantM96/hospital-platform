import React, { useEffect, useState } from 'react'
import { api } from '../api'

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
    return <p className="text-sm text-on-surface-variant py-8 text-center">Loading hospital profile…</p>
  }

  if (profile) {
    const h = profile.hospital
    return (
      <div className="flex flex-col gap-5">
        <button onClick={() => setProfile(null)} className="text-sm text-primary self-start">← All hospitals</button>
        <section className="bg-surface border border-outline-variant rounded-lg p-6">
          <h1 className="font-headline text-2xl">{h.name}</h1>
          <p className="text-sm text-on-surface-variant">{h.city} · {h.type}</p>
          <p className="text-xs text-on-surface-variant mt-2">
            Source: {h.source} · checked {h.checked_date}
          </p>
          {Object.keys(h.facts).length > 0 && (
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {Object.entries(h.facts).map(([k, v]) => (
                <div key={k}><dt className="text-on-surface-variant text-xs">{k.replace(/_/g, ' ')}</dt><dd>{v || '—'}</dd></div>
              ))}
            </dl>
          )}
        </section>

        <section className="bg-surface border border-outline-variant rounded-lg p-6">
          <h2 className="font-title text-lg mb-3">Patient experience</h2>
          {profile.reviews.length === 0 ? (
            <p className="text-sm text-on-surface-variant">No published reviews yet.</p>
          ) : (
            <ul className="space-y-3">
              {profile.reviews.map(r => (
                <li key={r.id} className="border-b border-outline-variant pb-3 last:border-0">
                  <div className="text-warning">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</div>
                  <p className="text-sm mt-1">{r.text}</p>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-outline-variant pt-4">
            <h3 className="font-label text-sm mb-2">Write a review</h3>
            <div className="flex gap-1 mb-2">
              {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button" aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}
                  onClick={() => setReviewForm(f => ({ ...f, rating: n }))}
                  className={`text-2xl ${reviewForm.rating >= n ? 'text-warning' : 'text-outline-variant'}`}>★</button>
              ))}
            </div>
            <textarea value={reviewForm.text} onChange={e => setReviewForm(f => ({ ...f, text: e.target.value }))}
              rows={3} placeholder="Your experience (min 10 characters)"
              className="w-full px-3 py-2 rounded-md border border-outline-variant text-sm" />
            <button onClick={submitReview} disabled={reviewForm.text.length < 10}
              className="mt-2 px-4 py-2 rounded-md bg-primary text-white text-sm font-label disabled:opacity-50">
              Submit for moderation
            </button>
            {msg && <p className="text-sm mt-2 text-on-surface-variant">{msg}</p>}
          </div>
        </section>

        <section className="bg-surface border border-outline-variant rounded-lg p-6">
          <h2 className="font-title text-lg mb-2">Billing record</h2>
          <p className="text-sm text-on-surface-variant">{profile.billing_records.note}</p>
          {profile.billing_records.public && profile.billing_records.verified_cases != null && (
            <p className="text-sm mt-2">Verified billing outcomes: {profile.billing_records.verified_cases}</p>
          )}
        </section>

        {profile.doctors.length > 0 && (
          <section className="bg-surface border border-outline-variant rounded-lg p-6">
            <h2 className="font-title text-lg mb-2">Doctors</h2>
            <ul className="text-sm space-y-1">
              {profile.doctors.map((d, i) => <li key={i}>{d.name}{d.affiliation ? ` — ${d.affiliation}` : ''}</li>)}
            </ul>
          </section>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {msg && <p className="text-sm text-error">{msg}</p>}
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search hospitals…"
        className="px-4 py-2.5 rounded-md border border-outline-variant bg-surface w-full" />
      <ul className="bg-surface border border-outline-variant rounded-lg divide-y divide-outline-variant">
        {list.map(h => (
          <li key={h.slug}>
            <button onClick={() => open(h.slug)} className="w-full text-left px-5 py-3 hover:bg-surface-container-low">
              <div className="font-title">{h.name}</div>
              <div className="text-xs text-on-surface-variant">{h.city} · {h.type} · checked {h.checked_date}</div>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="px-5 py-6 text-sm text-on-surface-variant">No hospitals found.</li>}
      </ul>
    </div>
  )
}
