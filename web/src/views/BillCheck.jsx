import React, { useRef, useState } from 'react'
import { api } from '../api'
import { Icon, Card, Badge, Overlay, primaryBtn, secondaryBtn, wrap } from '../ui'

const SLOTS = [
  ['bill', 'Hospital Bill (required)'],
  ['discharge', 'Discharge Summary'],
  ['lab', 'Lab Reports'],
  ['tpa', 'TPA / Insurance Settlement'],
]

const fmtINR = (n) => n == null ? '—' : `₹${Number(n).toLocaleString('en-IN')}`
const fmtDur = (h) => h == null ? '—' : `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`

function flagAmount(f) {
  return f.delay_hours != null ? fmtDur(f.delay_hours) : fmtINR(f.amount_to_verify)
}

function buildLetter(result) {
  const flags = result.flags || []
  const lines = flags.map((f, i) =>
    `${i + 1}. ${f.title} (${f.category}) — ${flagAmount(f)}\n` +
    `   ${f.reason}\n` +
    (f.question ? `   Question to ask: ${f.question}\n` : '') +
    (f.evidence || []).slice(0, 3).map(e =>
      `   Evidence: ${e.document}, page ${e.page}${e.line ? `, line ${e.line}` : ''} — "${String(e.quote || '').slice(0, 120)}"`).join('\n')
  ).join('\n\n')
  return `To the billing office,

I am writing to request a review of the following items flagged during an automated check of my hospital bill. These are questions, not accusations — please clarify each charge.

Account / claim number: [Add your claim number]
Hospital: [Add hospital name]
Date of service: [Add date]

${lines}

Please explain these items in writing and send an updated itemized bill if any charges are corrected.

Thank you,
[Your name]
[Your contact number]`
}

export default function BillCheck({ user }) {
  const [files, setFiles] = useState({})
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [panel, setPanel] = useState(null) // flag object | 'letter'
  const [letter, setLetter] = useState('')
  const [letterFeedback, setLetterFeedback] = useState('')
  const [dragging, setDragging] = useState(false)
  const dragDepth = useRef(0)
  const fileInput = useRef(null)

  const setFile = (key, f) => setFiles(prev => ({ ...prev, [key]: f }))

  const run = async (packet) => {
    setBusy(true); setError(''); setResult(null); setPanel(null)
    try {
      const data = packet ? await api.sampleAudit(packet) : await api.audit(files)
      setResult(data)
    } catch (e) {
      setError(e.message)
    } finally { setBusy(false) }
  }

  const openLetter = () => {
    setLetter(buildLetter(result))
    setLetterFeedback('')
    setPanel('letter')
  }

  const downloadLetter = () => {
    const url = URL.createObjectURL(new Blob([letter], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'hospital-bill-review-letter.txt'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setLetterFeedback('Letter downloaded.')
  }

  const copyLetter = async () => {
    try { await navigator.clipboard.writeText(letter); setLetterFeedback('Letter copied.') }
    catch { setLetterFeedback('Could not copy — select the text manually.') }
  }

  const flagged = result?.flags?.length || 0
  const amountQ = (result?.flags || []).reduce((s, f) => s + (f.amount_to_verify || 0), 0)
  const unread = (result?.documents || []).reduce((s, d) => s + (d.lines_unread || 0), 0)
  const clean = result?.status === 'ok' && flagged === 0 &&
    (result?.not_checked?.length || 0) === 0 && unread === 0

  return (
    <div className="flex flex-col gap-8">
      {/* Upload */}
      <section aria-labelledby="upload-title">
        <h1 className="text-[36px] leading-tight font-extrabold tracking-[-.047em] sm:text-[46px]">
          Check a hospital bill
        </h1>
        <p className="mt-2 text-base leading-relaxed text-muted">
          Upload an itemized bill and supporting documents, or explore a sample.
        </p>

        <Card className="mt-6 p-4 sm:p-6">
          <h2 id="upload-title" className="text-lg font-extrabold tracking-tight">Your documents</h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SLOTS.map(([key, label]) => (
              <label key={key}
                className={`flex cursor-pointer items-center gap-3 rounded-[12px] border border-dashed px-4 py-4 transition-colors ${files[key] ? 'border-pine bg-mist' : 'border-[#9bbdb4] bg-[#f5faf8] hover:border-pine'}`}>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                  onChange={e => setFile(key, e.target.files[0] || null)} />
                <span className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${files[key] ? 'bg-pine text-white' : 'bg-[#e5f2ee] text-pine'}`}>
                  <Icon name={files[key] ? 'check' : 'upload'} size={20} />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold">{label}</span>
                  <span className="block truncate text-xs text-muted">
                    {files[key] ? files[key].name : 'PDF, JPG or PNG · up to 10 MB'}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button onClick={() => run(null)} disabled={busy || !files.bill} className={primaryBtn}>
              {busy ? 'Auditing…' : 'Run audit'} <Icon name="arrow" size={17} />
            </button>
            <span className="text-xs font-bold text-muted">or try a sample:</span>
            {[['flagged', 'Flagged'], ['clean', 'Clean'], ['summary', 'Summary bill']].map(([p, l]) => (
              <button key={p} onClick={() => run(p)} disabled={busy}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-extrabold text-pine underline decoration-[#75a398] underline-offset-4 hover:decoration-pine disabled:opacity-50">
                {l}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="mt-3 text-sm font-bold text-flag-ink">{error}</p>}
        </Card>
      </section>

      {/* Results */}
      {result?.status === 'itemized_bill_required' && (
        <Card className="p-6">
          <h2 className="text-xl font-extrabold tracking-tight">Itemized bill required</h2>
          <p className="mt-2 max-w-[66ch] text-sm leading-relaxed text-muted">
            The uploaded bill looks like a summary bill. Please upload the itemized bill
            with line-item charges to run the checks.
          </p>
        </Card>
      )}

      {result?.status === 'ok' && (
        <section aria-labelledby="results-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 id="results-title" className="text-[25px] font-extrabold tracking-tight">Audit results</h2>
                <Badge tone="info">Coverage: {unread === 0 ? 'complete' : `${unread} unread`}</Badge>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {(result.documents || []).map(d => d.name).join(' · ')}
              </p>
            </div>
            {flagged > 0 && (
              <button onClick={openLetter} className={primaryBtn}>
                <Icon name="letter" size={18} /> Generate letter
              </button>
            )}
          </div>

          {(result.platform_warnings || []).length > 0 && (
            <div className="mt-4 rounded-[14px] border border-[#e8d9a8] bg-warn-soft p-4">
              <h3 className="text-sm font-extrabold text-warn-ink">Please note</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-warn-ink">
                {result.platform_warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            </div>
          )}

          {/* Metrics */}
          <div className="mt-5 grid gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              { title: 'Findings', value: String(flagged), icon: 'flag', iconStyle: 'bg-mist text-pine', detail: 'Items needing review' },
              { title: 'Amount in question', value: fmtINR(amountQ), icon: 'dollar', iconStyle: 'bg-warn-soft text-warn-ink', detail: 'Sum of flagged amounts' },
              { title: 'Lines read', value: `${(result.documents || []).reduce((s, d) => s + d.lines_read, 0)}/${(result.documents || []).reduce((s, d) => s + d.lines_total, 0)}`, icon: 'scan', iconStyle: 'bg-ok-soft text-ok-ink', detail: 'Across all documents' },
            ].map(m => (
              <Card key={m.title} className="flex items-start gap-4 p-4 sm:p-5">
                <div className={`grid size-10 shrink-0 place-items-center rounded-[10px] ${m.iconStyle}`}><Icon name={m.icon} /></div>
                <div>
                  <p className="text-sm font-bold text-muted">{m.title}</p>
                  <strong className="mt-0.5 block text-[23px] font-extrabold tracking-tight tabular-nums">{m.value}</strong>
                  <p className="mt-0.5 text-sm text-muted">{m.detail}</p>
                </div>
              </Card>
            ))}
          </div>

          {clean && (
            <Card className="mt-5 border-ok-soft bg-ok-soft p-6 text-center">
              <Icon name="check" size={36} className="mx-auto text-ok-ink" />
              <h3 className="mt-2 text-xl font-extrabold text-ok-ink">No issues flagged</h3>
              <p className="mx-auto mt-1 max-w-[52ch] text-sm text-ok-ink">
                All checks ran and every line was read. This is not a guarantee — verify important charges yourself.
              </p>
            </Card>
          )}

          {flagged > 0 && (
            <Card className="mt-6">
              <div className="border-b border-line px-4 py-4 sm:px-6">
                <h3 className="text-lg font-extrabold tracking-tight">Findings ({flagged})</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Select a finding to see why it needs a closer look. All items are "Needs review".
                </p>
              </div>
              <ul className="divide-y divide-line">
                {result.flags.map(f => (
                  <li key={f.id}>
                    <button type="button" onClick={() => setPanel(f)}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 p-4 text-left hover:bg-mist sm:px-6"
                      aria-label={`Review finding: ${f.title}`}>
                      <span className="font-extrabold">{f.title}</span>
                      <span className="text-right font-extrabold tabular-nums">{flagAmount(f)}</span>
                      <span className="col-span-2 text-sm leading-relaxed text-muted line-clamp-2">{f.reason}</span>
                      <span className="col-span-2 flex items-center justify-between gap-2">
                        <Badge tone="warn"><Icon name="alert" size={13} />Needs review</Badge>
                        <span className="text-xs font-bold text-muted">{f.category}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {result.not_checked?.length > 0 && (
            <Card className="mt-5 border-warn-soft bg-warn-soft p-5">
              <h3 className="text-sm font-extrabold text-warn-ink">Could not check ({result.not_checked.length})</h3>
              <ul className="mt-1 list-disc pl-5 text-sm text-warn-ink">
                {result.not_checked.map((n, i) => <li key={i}><span className="font-bold">{n.check}:</span> {n.reason}</li>)}
              </ul>
            </Card>
          )}

          {/* Coverage */}
          <Card className="mt-5 p-5">
            <h3 className="text-base font-extrabold tracking-tight">Audit coverage</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-extrabold text-muted">
                    <th className="py-1.5 pr-4">Document</th>
                    <th className="py-1.5 pr-4">Lines read</th>
                    <th className="py-1.5">Unread</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.documents || []).map(d => (
                    <tr key={d.document} className="border-b border-line last:border-0">
                      <td className="py-1.5 pr-4 font-semibold">{d.name}</td>
                      <td className="py-1.5 pr-4 tabular-nums">{d.lines_read} / {d.lines_total}</td>
                      <td className={`py-1.5 tabular-nums ${d.lines_unread ? 'font-extrabold text-flag-ink' : ''}`}>{d.lines_unread}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {result.checks_skipped?.length > 0 && (
              <p className="mt-2 text-xs font-bold text-flag-ink">
                Skipped checks: {result.checks_skipped.map(s => s.check).join(', ')}
              </p>
            )}
          </Card>

          {flagged > 0 && <CaseCreator flags={result.flags} />}
        </section>
      )}

      {/* Flag detail overlay */}
      {panel && panel !== 'letter' && (
        <Overlay side title="Finding details" close={() => setPanel(null)}>
          <Badge tone="warn"><Icon name="alert" size={13} />Needs review</Badge>
          <h3 className="mt-3 text-xl font-extrabold tracking-tight">{panel.title}</h3>
          <p className="mt-1 text-sm font-bold text-muted">{panel.category} · {flagAmount(panel)}</p>
          <div className="mt-6 rounded-xl border border-line bg-mist p-4">
            <h4 className="text-sm font-extrabold text-pine">Why it was flagged</h4>
            <p className="mt-1.5 text-sm leading-relaxed">{panel.reason}</p>
          </div>
          {panel.question && (
            <div className="mt-5">
              <h4 className="text-sm font-extrabold text-pine">Question to ask</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{panel.question}</p>
            </div>
          )}
          {panel.evidence?.length > 0 && (
            <div className="mt-5">
              <h4 className="text-sm font-extrabold text-pine">Evidence</h4>
              <ul className="mt-1.5 space-y-2">
                {panel.evidence.map((e, i) => (
                  <li key={i} className="rounded-lg border border-line bg-paper p-3 text-xs leading-relaxed text-muted">
                    <span className="font-bold text-pine">[{e.document}] p.{e.page}{e.line ? ` L${e.line}` : ''}</span>
                    {e.confidence != null && <span className="ml-1">· OCR {Math.round(e.confidence * 100)}%</span>}
                    {e.user_edited && <span className="ml-1 font-bold text-warn-ink">· user-edited</span>}
                    <div className="mt-1">"{e.quote}"</div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-6 border-t border-line pt-4 text-sm leading-relaxed text-muted">
            A flag is a reason to ask a question, not proof that a charge is wrong.
          </p>
        </Overlay>
      )}

      {/* Letter overlay */}
      {panel === 'letter' && (
        <Overlay title="Review letter" close={() => setPanel(null)}>
          <p className="text-sm leading-relaxed text-muted">
            Editable draft based on your findings. Fill in the bracketed fields,
            review it, then download or print. It asks questions — it makes no accusations.
          </p>
          <label htmlFor="letter-draft" className="mb-2 mt-4 block text-sm font-extrabold text-pine">Edit your letter</label>
          <textarea id="letter-draft" value={letter}
            onChange={e => { setLetter(e.target.value); setLetterFeedback('') }}
            className="h-[45vh] max-h-105 min-h-48 w-full resize-y rounded-xl border border-line bg-paper p-3.5 text-sm leading-relaxed" />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={primaryBtn} onClick={downloadLetter}>
              <Icon name="download" size={17} /> Download
            </button>
            <button type="button" className={secondaryBtn} onClick={copyLetter}>
              <Icon name="copy" size={16} /> Copy
            </button>
            <button type="button" className={secondaryBtn} onClick={() => window.print()}>
              Print / PDF
            </button>
          </div>
          <p role="status" className="mt-2 min-h-5 text-sm font-bold text-pine">{letterFeedback}</p>
        </Overlay>
      )}
    </div>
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

function CaseCreator({ flags }) {
  const [hospitals, setHospitals] = useState(null)
  const [slug, setSlug] = useState('')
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
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  if (done) {
    return (
      <Card className="mt-6 border-ok-soft bg-ok-soft p-5">
        <h3 className="font-extrabold text-ok-ink">Follow-up case recorded</h3>
        <p className="mt-1 text-sm text-ok-ink">
          Case #{done.id} — consent recorded {new Date(done.consent_at).toLocaleString()}.
          Report the outcome later under "My cases". Nothing is published without moderation.
        </p>
      </Card>
    )
  }

  return (
    <Card className="mt-6 p-5">
      <h3 className="font-extrabold tracking-tight">Report what happens next (optional)</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Only the hospital and finding categories are stored — never your bill or documents.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select value={slug} onChange={e => setSlug(e.target.value)} aria-label="Hospital"
          className="min-h-12 rounded-lg border border-line bg-paper px-3 text-sm font-semibold">
          <option value="">Select hospital…</option>
          {(hospitals || []).map(h => <option key={h.slug} value={h.slug}>{h.name}</option>)}
        </select>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(CAT_MAP).map(([label, key]) => (
            <button key={key} type="button" onClick={() => toggle(key)}
              aria-pressed={cats.includes(key)}
              className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${cats.includes(key) ? 'bg-pine text-white' : 'bg-mist text-muted'}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-bold text-flag-ink">{error}</p>}
      <button onClick={submit} disabled={!slug || busy} className={`${primaryBtn} mt-3`}>
        {busy ? 'Recording…' : 'Record follow-up case'}
      </button>
    </Card>
  )
}
