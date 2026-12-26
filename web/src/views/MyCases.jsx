import React, { useEffect, useState } from 'react'
import { api } from '../api'

const OUTCOMES = [
  ['explained', 'Hospital explained the charge'],
  ['corrected', 'Bill was corrected / amount reduced'],
  ['unresolved', 'Still unresolved'],
]

export default function MyCases() {
  const [cases, setCases] = useState([])
  const [error, setError] = useState('')

  const load = () => api.myCases().then(r => setCases(r.cases)).catch(e => setError(e.message))
  useEffect(() => { load() }, [])

  const submit = async (id, outcome) => {
    try { await api.submitOutcome(id, outcome); load() } catch (e) { setError(e.message) }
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
    </div>
  )
}
