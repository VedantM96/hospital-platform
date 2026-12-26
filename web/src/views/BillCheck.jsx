import React, { useRef, useState } from 'react'
import { api } from '../api'

const SLOTS = [
  ['bill', 'Hospital Bill (required)'],
  ['discharge', 'Discharge Summary'],
  ['lab', 'Lab Reports'],
  ['tpa', 'TPA / Insurance Settlement'],
]

export default function BillCheck({ user, onCaseCreated }) {
  const [files, setFiles] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputs = useRef({})

  const setFile = (key, f) => setFiles(prev => ({ ...prev, [key]: f }))

  const run = async (packet) => {
    setBusy(true); setError(''); setResult(null)
    try {
      const data = packet
        ? await api.sampleAudit(packet)
        : await api.audit(files)
      setResult(data)
    } catch (e) {
      setError(e.message)
    } finally { setBusy(false) }
  }

  const fmtINR = (n) => n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`
  const fmtDur = (h) => h == null ? '—' : `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-outline-variant rounded-lg p-6">
        <h1 className="font-headline text-2xl mb-1">Check a hospital bill</h1>
        <p className="text-sm text-on-surface-variant mb-5">
          Upload an itemized bill and supporting documents (PDF, JPG or PNG).
          Files are processed in memory — nothing is stored.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          {SLOTS.map(([key, label]) => (
            <label key={key} className={`border-2 border-dashed rounded-md p-4 cursor-pointer transition-colors ${files[key] ? 'border-primary bg-surface-container-low' : 'border-outline-variant hover:border-primary'}`}>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                ref={el => inputs.current[key] = el}
                onChange={e => setFile(key, e.target.files[0] || null)} />
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">upload_file</span>
                <div>
                  <div className="text-sm font-label">{label}</div>
                  <div className="text-xs text-on-surface-variant truncate max-w-[180px]">
                    {files[key] ? files[key].name : 'Tap to choose'}
                  </div>
                </div>
              </div>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          <button onClick={() => run(null)} disabled={busy || !files.bill}
            className="px-5 py-2.5 rounded-md bg-primary text-white font-label disabled:opacity-50">
            {busy ? 'Auditing…' : 'Run audit'}
          </button>
          <button onClick={() => run('flagged')} disabled={busy}
            className="px-4 py-2.5 rounded-md border border-outline-variant text-sm font-label text-primary disabled:opacity-50">
            Sample: flagged
          </button>
          <button onClick={() => run('clean')} disabled={busy}
            className="px-4 py-2.5 rounded-md border border-outline-variant text-sm font-label text-primary disabled:opacity-50">
            Sample: clean
          </button>
          <button onClick={() => run('summary')} disabled={busy}
            className="px-4 py-2.5 rounded-md border border-outline-variant text-sm font-label text-primary disabled:opacity-50">
            Sample: summary bill
          </button>
        </div>
        {error && <p className="mt-4 text-sm text-error bg-error-container rounded px-3 py-2">{error}</p>}
      </section>

      {result && result.status === 'itemized_bill_required' && (
        <section className="bg-surface border border-outline-variant rounded-lg p-6">
          <h2 className="font-title text-xl mb-2">Itemized bill required</h2>
          <p className="text-sm text-on-surface-variant">
            The uploaded bill looks like a summary bill. Please upload the itemized bill
            with line-item charges to run the checks.
          </p>
        </section>
      )}

      {result && result.status === 'ok' && (
        <>
          {(result.platform_warnings || []).length > 0 && (
            <section className="bg-warning-container border border-warning rounded-lg p-4">
              <h3 className="font-label text-sm text-on-warning-container mb-1">Please note</h3>
              <ul className="list-disc pl-5 text-sm text-on-warning-container space-y-1">
                {result.platform_warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </section>
          )}

          <Coverage documents={result.documents} checksRun={result.checks_run} skipped={result.checks_skipped} />

          {result.flags.length === 0 && result.not_checked.length === 0 &&
            (result.documents || []).every(d => d.lines_unread === 0) && (
            <section className="bg-success-container border border-success rounded-lg p-6 text-center">
              <span className="material-symbols-outlined text-4xl text-success mb-2">check_circle</span>
              <h2 className="font-title text-xl text-on-success-container">No issues flagged</h2>
              <p className="text-sm text-on-success-container">All checks ran and every line was read. This is not a guarantee — verify important charges yourself.</p>
            </section>
          )}

          {result.flags.length > 0 && (
            <section className="bg-surface border border-outline-variant rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-outline-variant flex items-center justify-between">
                <h2 className="font-title text-lg">Findings ({result.flags.length})</h2>
                <span className="text-xs text-on-surface-variant">All items are "Needs review"</span>
              </div>
              <ul className="divide-y divide-outline-variant">
                {result.flags.map(f => (
                  <li key={f.id} className="px-6 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-title text-base">{f.title}</div>
                        <div className="text-xs text-on-surface-variant">{f.category}</div>
                      </div>
                      <div className="font-label text-sm tabular-nums">
                        {f.delay_hours != null ? fmtDur(f.delay_hours) : fmtINR(f.amount_to_verify)}
                      </div>
                    </div>
                    <p className="text-sm text-on-surface-variant mt-1">{f.reason}</p>
                    {f.question && (
                      <p className="text-sm mt-2 bg-surface-container-low rounded px-3 py-2">
                        <span className="font-label text-xs text-primary">Question to ask: </span>
                        {f.question}
                      </p>
                    )}
                    {f.evidence?.length > 0 && (
                      <details className="mt-2 text-xs text-on-surface-variant">
                        <summary className="cursor-pointer font-label">Evidence ({f.evidence.length})</summary>
                        <ul className="mt-1 space-y-1 pl-4">
                          {f.evidence.map((e, i) => (
                            <li key={i}>[{e.document}] p.{e.page} L{e.line}: "{e.quote}"</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {result.not_checked.length > 0 && (
            <section className="bg-surface-container-low border border-outline-variant rounded-lg p-4">
              <h3 className="font-label text-sm mb-2">Could not check ({result.not_checked.length})</h3>
              <ul className="text-sm space-y-1">
                {result.not_checked.map((n, i) => (
                  <li key={i}><span className="font-label">{n.check}:</span> {n.reason}</li>
                ))}
              </ul>
            </section>
          )}

          {result.flags.length > 0 && (
            <CaseCreator flags={result.flags} onCreated={onCaseCreated} />
          )}
        </>
      )}
    </div>
  )
}

function Coverage({ documents, checksRun, skipped }) {
  if (!documents?.length) return null
  return (
    <section className="bg-surface border border-outline-variant rounded-lg p-5">
      <h3 className="font-title text-base mb-3">Audit coverage</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-outline-variant text-xs text-on-surface-variant">
              <th className="py-1.5 pr-4 font-label">Document</th>
              <th className="py-1.5 pr-4 font-label">Lines read</th>
              <th className="py-1.5 pr-4 font-label">Unread</th>
            </tr>
          </thead>
          <tbody>
            {documents.map(d => (
              <tr key={d.document} className="border-b border-outline-variant last:border-0">
                <td className="py-1.5 pr-4">{d.name}</td>
                <td className="py-1.5 pr-4 tabular-nums">{d.lines_read} / {d.lines_total}</td>
                <td className={`py-1.5 pr-4 tabular-nums ${d.lines_unread ? 'text-error font-semibold' : ''}`}>{d.lines_unread}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {skipped?.length > 0 && (
        <p className="mt-2 text-xs text-error">Skipped checks: {skipped.map(s => s.check).join(', ')}</p>
      )}
    </section>
  )
}

const CAT_MAP = {
  'Duplicate billing': 'duplicate_charges',
  'Stent pricing': 'stent_caps',
  'Missing documentation': 'tests_vs_reports',
  'Discharge delay': 'discharge_delay',
  'Insurance deductions': 'deductions',
  'Reconciliation': 'reconciliation',
}

function CaseCreator({ flags, onCreated }) {
  const [hospitals, setHospitals] = useState(null)
  const [slug, setSlug] = useState('')
  // Stable idempotency key per form instance — double-clicks/retries of
  // the SAME submission dedupe; a fresh mount gets a fresh key.
  const idemKey = useRef(crypto.randomUUID())
  const [cats, setCats] = useState(() => [...new Set(
    flags.map(f => CAT_MAP[f.category]).filter(c => c && c !== 'other'))])
  const [done, setDone] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  React.useEffect(() => {
    api.hospitals().then(r => setHospitals(r.hospitals)).catch(() => setHospitals([]))
  }, [])

  const toggle = (c) => setCats(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c])

  const submit = async () => {
    if (busy || !slug) return
    setBusy(true); setError('')
    try {
      const r = await api.createCase({ hospital_slug: slug, categories: cats }, idemKey.current)
      setDone(r)
      onCreated?.()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  if (done) {
    return (
      <section className="bg-success-container border border-success rounded-lg p-5">
        <h3 className="font-title">Follow-up case recorded</h3>
        <p className="text-sm mt-1">
          Case #{done.id} — consent recorded at {new Date(done.consent_at).toLocaleString()}.
          You can report the outcome later under "My cases". Nothing is published publicly
          without moderation.
        </p>
      </section>
    )
  }

  return (
    <section className="bg-surface border border-outline-variant rounded-lg p-5">
      <h3 className="font-title text-base mb-1">Report what happens next (optional)</h3>
      <p className="text-xs text-on-surface-variant mb-4">
        Only the hospital and finding categories are stored — never your bill or documents.
        You can record the outcome later.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select value={slug} onChange={e => setSlug(e.target.value)}
          className="px-3 py-2 rounded-md border border-outline-variant bg-surface text-sm">
          <option value="">Select hospital…</option>
          {(hospitals || []).map(h => <option key={h.slug} value={h.slug}>{h.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CAT_MAP).map(([label, key]) => (
            <button key={key} type="button" onClick={() => toggle(key)}
              className={`px-2 py-1 rounded-full text-xs font-label ${cats.includes(key) ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && <p className="text-sm text-error mt-2">{error}</p>}
      <button onClick={submit} disabled={!slug || busy}
        className="mt-3 px-4 py-2 rounded-md bg-primary text-white text-sm font-label disabled:opacity-50">
        {busy ? 'Recording…' : 'Record follow-up case'}
      </button>
    </section>
  )
}
