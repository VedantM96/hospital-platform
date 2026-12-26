import React, { useEffect, useRef } from 'react'

const glyphs = {
  receipt: <><path d="M6 3h12a1 1 0 0 1 1 1v17l-3-1.7-4 1.7-4-1.7L5 21V4a1 1 0 0 1 1-1Z"/><path d="m9 11 2 2 4-4"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  back: <path d="M20 12H5m6 6-6-6 6-6"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  upload: <><path d="M12 16V4m-5 5 5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></>,
  scan: <><path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M4 12h16"/><path d="M8 8h3m-3 8h6"/></>,
  letter: <><path d="M13 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-11Zm0 0v6h6M8 13h8m-8 4h6"/></>,
  shield: <><path d="M12 22s7-3.4 7-10V5l-7-3-7 3v7c0 6.6 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/></>,
  alert: <><circle cx="12" cy="12" r="9"/><path d="M12 8v4m0 4h.01"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  book: <><path d="M12 6a8 8 0 0 0-8-2v15a8 8 0 0 1 8 2 8 8 0 0 1 8-2V4a8 8 0 0 0-8 2Zm0 0v15"/></>,
  search: <><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></>,
  flag: <><path d="M5 21V4m0 1c5-5 9 4 15 0v10c-6 4-10-5-15 0"/></>,
  dollar: <><path d="M12 2v20m5-15H9.5a2.5 2.5 0 0 0 0 5h5a2.5 2.5 0 0 1 0 5H7"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  download: <path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>,
  copy: <><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>,
  hospital: <><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6M12 3v4m-2-2h4"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5m5 5H9"/></>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/></>,
}

export function Icon({ name, size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"
      strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden="true">
      {glyphs[name]}
    </svg>
  )
}

export const wrap = 'mx-auto w-full max-w-[1216px] px-5 sm:px-8'
export const primaryBtn = 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-pine px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_2px_4px_#124a4022] hover:bg-pine-dark disabled:opacity-50'
export const secondaryBtn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-extrabold text-pine hover:bg-mist disabled:opacity-50'
export const dangerBtn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-flag-line bg-flag-soft px-4 py-2 text-sm font-extrabold text-flag-ink hover:bg-[#fbe9e5] disabled:opacity-50'

export function Card({ children, className = '' }) {
  return <div className={`rounded-[16px] border border-line bg-white ${className}`}>{children}</div>
}

export function Badge({ tone = 'ok', children }) {
  const tones = {
    ok: 'bg-ok-soft text-ok-ink',
    warn: 'bg-warn-soft text-warn-ink',
    flag: 'bg-flag-soft text-flag-ink',
    info: 'bg-mist text-pine',
  }
  return (
    <span className={`inline-flex w-fit shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Overlay({ title, close, children, side = false }) {
  const dialog = useRef(null)
  useEffect(() => {
    const target = document.activeElement
    const node = dialog.current
    node?.showModal()
    return () => {
      node?.close()
      if (target instanceof HTMLElement && target.isConnected) target.focus()
    }
  }, [])
  return (
    <dialog ref={dialog} aria-label={title}
      onCancel={e => { e.preventDefault(); close() }}
      onClick={e => { if (e.target === e.currentTarget) close() }}
      className={side
        ? 'fixed inset-y-0 right-0 left-auto m-0 ml-auto h-dvh max-h-dvh w-full max-w-[460px] bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40'
        : 'fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[640px] rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/40'}>
      <div className="p-5 sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="pt-1.5 text-2xl leading-tight font-extrabold tracking-tight">{title}</h2>
          <button type="button" aria-label="Close dialog" autoFocus onClick={close}
            className="grid size-11 shrink-0 place-items-center rounded-lg border border-line text-pine hover:bg-mist">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
