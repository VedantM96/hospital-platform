import React, { useEffect, useState } from 'react'
import { api } from '../api'
import { Card } from '../ui'

export default function Moderation() {
  const [queue, setQueue] = useState({ pending_reviews: [], pending_cases: [] })
  const [error, setError] = useState('')

  const load = () => api.modQueue().then(setQueue).catch(e => setError(e.message))
  useEffect(() => { load() }, [])

  const act = async (fn, ...args) => {
    try { await fn(...args); load() } catch (e) { setError(e.message) }
  }

  const btn = 'rounded-lg px-3 py-1.5 text-sm font-extrabold text-white disabled:opacity-50'

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[30px] font-extrabold tracking-[-.04em] sm:text-[36px]">Moderation queue</h1>
      {error && <p role="alert" className="text-sm font-bold text-flag-ink">{error}</p>}

      <section>
        <h2 className="text-lg font-extrabold tracking-tight">Reviews ({queue.pending_reviews.length})</h2>
        <ul className="mt-3 flex flex-col gap-3">
          {queue.pending_reviews.map(r => (
            <Card key={r.id} className="p-4">
              <p className="text-sm"><span className="font-extrabold">{r.phone}</span> · {'★'.repeat(r.rating)} — {r.text}</p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => act(api.modReview, r.id, 'approve')} className={`${btn} bg-ok-ink hover:opacity-90`}>Approve</button>
                <button onClick={() => act(api.modReview, r.id, 'reject')} className={`${btn} bg-flag-ink hover:opacity-90`}>Reject</button>
              </div>
            </Card>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-extrabold tracking-tight">Billing cases ({queue.pending_cases.length})</h2>
        <ul className="mt-3 flex flex-col gap-3">
          {queue.pending_cases.map(c => (
            <Card key={c.id} className="p-4">
              <p className="text-sm">
                <span className="font-extrabold">Case #{c.id}</span> · {c.hospital_name} · {c.phone}<br />
                <span className="text-muted">categories: {c.categories.join(', ')} · outcome: {c.outcome}</span>
              </p>
              <div className="mt-3 flex gap-2">
                <button onClick={() => act(api.modCase, c.id, 'verify')} className={`${btn} bg-ok-ink hover:opacity-90`}>Verify</button>
                <button onClick={() => act(api.modCase, c.id, 'reject')} className={`${btn} bg-flag-ink hover:opacity-90`}>Reject</button>
              </div>
            </Card>
          ))}
        </ul>
      </section>
    </div>
  )
}
