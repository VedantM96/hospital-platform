import React, { useEffect, useState } from 'react'
import { api } from '../api'

export default function Moderation() {
  const [queue, setQueue] = useState({ pending_reviews: [], pending_cases: [] })
  const [error, setError] = useState('')

  const load = () => api.modQueue().then(setQueue).catch(e => setError(e.message))
  useEffect(() => { load() }, [])

  const act = async (fn, ...args) => {
    try { await fn(...args); load() } catch (e) { setError(e.message) }
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-headline text-2xl">Moderation queue</h1>
      {error && <p className="text-sm text-error">{error}</p>}

      <section>
        <h2 className="font-title text-lg mb-3">Reviews ({queue.pending_reviews.length})</h2>
        <ul className="flex flex-col gap-3">
          {queue.pending_reviews.map(r => (
            <li key={r.id} className="bg-surface border border-outline-variant rounded-lg p-4">
              <div className="text-sm"><span className="font-label">{r.phone}</span> · {'★'.repeat(r.rating)} — {r.text}</div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => act(api.modReview, r.id, 'approve')} className="px-3 py-1 rounded-md bg-success text-white text-sm font-label">Approve</button>
                <button onClick={() => act(api.modReview, r.id, 'reject')} className="px-3 py-1 rounded-md bg-error text-white text-sm font-label">Reject</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="font-title text-lg mb-3">Billing cases ({queue.pending_cases.length})</h2>
        <ul className="flex flex-col gap-3">
          {queue.pending_cases.map(c => (
            <li key={c.id} className="bg-surface border border-outline-variant rounded-lg p-4">
              <div className="text-sm">
                <span className="font-label">Case #{c.id}</span> · {c.hospital_name} · {c.phone}<br />
                <span className="text-on-surface-variant">categories: {c.categories.join(', ')} · outcome: {c.outcome}</span>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => act(api.modCase, c.id, 'verify')} className="px-3 py-1 rounded-md bg-success text-white text-sm font-label">Verify</button>
                <button onClick={() => act(api.modCase, c.id, 'reject')} className="px-3 py-1 rounded-md bg-error text-white text-sm font-label">Reject</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
