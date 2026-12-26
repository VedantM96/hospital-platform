import React, { useEffect, useState } from 'react'
import { api, clearSession } from '../api'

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
      <h1 className="font-headline text-2xl">My follow-up cases</h1>
      <p className="text-sm text-on-surface-variant">
        These records stay private until moderation verifies them — and billing outcomes
        are not public while the publication gate is off.
      </p>
      {error && <p className="text-sm text-error">{error}</p>}
      {cases.length === 0 && <p className="text-sm text-on-surface-variant">No cases yet. Run an audit and choose "Record follow-up case".</p>}
      <ul className="flex flex-col gap-3">
        {cases.map(c => (
          <li key={c.id} className="bg-surface border border-outline-variant rounded-lg p-5">
            <div className="flex flex-wrap justify-between gap-2">
              <div>
                <div className="font-title">{c.hospital_name}</div>
                <div className="text-xs text-on-surface-variant">
                  Case #{c.id} · consent {new Date(c.consent_at).toLocaleDateString()} · categories: {c.categories.join(', ')}
                </div>
              </div>
              <div className="text-xs">
                <span className="px-2 py-0.5 rounded-full bg-surface-container font-label">outcome: {c.outcome}</span>{' '}
                <span className="px-2 py-0.5 rounded-full bg-surface-container font-label">verification: {c.verification}</span>
              </div>
            </div>
            {c.outcome === 'pending' && (
              <div className="mt-3 flex flex-wrap gap-2">
                {OUTCOMES.map(([k, label]) => (
                  <button key={k} onClick={() => submit(c.id, k)}
                    className="px-3 py-1.5 rounded-md border border-outline-variant text-sm font-label hover:bg-surface-container-low">
                    {label}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {reviews.length > 0 && (
        <section className="mt-6">
          <h2 className="font-title text-lg mb-3">My reviews</h2>
          <ul className="flex flex-col gap-2">
            {reviews.map(r => (
              <li key={r.id} className="bg-surface border border-outline-variant rounded-lg px-4 py-3 flex items-start justify-between gap-3">
                <div className="text-sm">
                  <span className="font-label">{r.hospital_slug}</span> · {'★'.repeat(r.rating)} — {r.status}
                  <div className="text-on-surface-variant text-xs mt-0.5">{r.text.slice(0, 120)}{r.text.length > 120 ? '…' : ''}</div>
                </div>
                <button onClick={() => delReview(r.id)}
                  className="text-xs text-error font-label whitespace-nowrap">Delete</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8 border border-error rounded-lg p-4">
        <h2 className="font-title text-base text-error mb-1">Danger zone</h2>
        <p className="text-xs text-on-surface-variant mb-3">
          Permanently deletes your account, reviews and follow-up cases.
          This cannot be undone.
        </p>
        {confirmDelete ? (
          <div className="flex gap-2">
            <button onClick={async () => {
              try { await api.deleteMe(); clearSession(); window.location.reload() }
              catch (e) { setError(e.message); setConfirmDelete(false) }
            }} className="px-3 py-1.5 rounded-md bg-error text-white text-sm font-label">
              Yes, delete everything
            </button>
            <button onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-md border border-outline-variant text-sm font-label">
              Cancel
            </button>
          </div>
        ) : (
          <button onClick={() => setConfirmDelete(true)}
            className="px-3 py-1.5 rounded-md border border-error text-error text-sm font-label">
            Delete my account
          </button>
        )}
      </section>
    </div>
  )
}
