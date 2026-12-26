import React, { useEffect, useState } from 'react'
import { api, clearSession } from '../api'
import { Card, primaryBtn, dangerBtn } from '../ui'

const OUTCOMES = [
  ['explained', 'Hospital explained the charge'],
  ['corrected', 'Bill was corrected / amount reduced'],
  ['unresolved', 'Still unresolved'],
]

export default function MyCases() {
  const [cases, setCases] = useState([])
  const [reviews, setReviews] = useState([])
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const load = () => {
    api.myCases().then(r => setCases(r.cases)).catch(e => setError(e.message))
    api.myReviews().then(r => setReviews(r.reviews)).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const submit = async (id, outcome) => {
    try { await api.submitOutcome(id, outcome); load() } catch (e) { setError(e.message) }
  }

  const delReview = async (id) => {
    try { await api.deleteReview(id); load() } catch (e) { setError(e.message) }
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[30px] font-extrabold tracking-[-.04em] sm:text-[36px]">My follow-up cases</h1>
      <p className="text-base leading-relaxed text-muted">
        These records stay private until moderation verifies them — and billing outcomes
        are not public while the publication gate is off.
      </p>
      {error && <p role="alert" className="text-sm font-bold text-flag-ink">{error}</p>}
      {cases.length === 0 && <p className="text-sm text-muted">No cases yet. Run an audit and choose "Record follow-up case".</p>}
      <ul className="flex flex-col gap-3">
        {cases.map(c => (
          <Card key={c.id} className="p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-extrabold">{c.hospital_name}</div>
                <div className="text-xs text-muted">
                  Case #{c.id} · consent {new Date(c.consent_at).toLocaleDateString()} · {c.categories.join(', ')}
                </div>
              </div>
              <div className="flex gap-1.5 text-xs">
                <span className="rounded-full bg-mist px-2.5 py-1 font-extrabold text-pine">outcome: {c.outcome}</span>
                <span className="rounded-full bg-mist px-2.5 py-1 font-extrabold text-pine">verification: {c.verification}</span>
              </div>
            </div>
            {c.outcome === 'pending' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {OUTCOMES.map(([k, label]) => (
                  <button key={k} onClick={() => submit(c.id, k)}
                    className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 py-2 text-sm font-extrabold text-pine hover:bg-mist">
                    {label}
                  </button>
                ))}
              </div>
            )}
          </Card>
        ))}
      </ul>

      {reviews.length > 0 && (
        <section className="mt-4">
          <h2 className="text-lg font-extrabold tracking-tight">My reviews</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {reviews.map(r => (
              <Card key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="text-sm">
                  <span className="font-extrabold">{r.hospital_slug}</span> · {'★'.repeat(r.rating)} — {r.status}
                  <div className="mt-0.5 text-xs text-muted">{r.text.slice(0, 120)}{r.text.length > 120 ? '…' : ''}</div>
                </div>
                <button onClick={() => delReview(r.id)}
                  className="whitespace-nowrap text-xs font-extrabold text-flag-ink hover:underline">
                  Delete
                </button>
              </Card>
            ))}
          </ul>
        </section>
      )}

      <Card className="mt-6 border-flag-line bg-flag-soft p-4">
        <h2 className="font-extrabold text-flag-ink">Danger zone</h2>
        <p className="mt-1 text-xs leading-relaxed text-flag-ink">
          Permanently deletes your account, reviews and follow-up cases. This cannot be undone.
        </p>
        {confirmDelete ? (
          <div className="mt-3 flex gap-2">
            <button onClick={async () => {
              try { await api.deleteMe(); clearSession(); window.location.reload() }
              catch (e) { setError(e.message); setConfirmDelete(false) }
            }} className={dangerBtn}>Yes, delete everything</button>
            <button onClick={() => setConfirmDelete(false)}
              className="inline-flex min-h-11 items-center rounded-lg border border-line bg-white px-4 py-2 text-sm font-extrabold text-pine hover:bg-mist">
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)} className={`${dangerBtn} mt-3`}>Delete my account</button>
        )}
      </Card>
    </div>
  )
}
