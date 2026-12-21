import type { InputHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router'

export const fieldClass = 'h-11 w-full rounded-md border border-field bg-white px-2.5 text-base text-ink'

export function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block min-w-0 text-[13px] text-muted">
      {label}
      <input className={fieldClass} {...input} />
    </label>
  )
}

export function Header({ back, backTo, backState, title }: {
  back: string
  backTo: string
  backState?: unknown
  title: string
}) {
  return (
    <header className="pt-3 pb-2">
      <Link to={backTo} state={backState} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-accent">
        ‹ {back}
      </Link>
      <h1 className="text-[22px] font-bold">{title}</h1>
    </header>
  )
}

/** The pair of buttons at the foot of a form: a quiet one and the main one. */
export function Actions({ quiet, onQuiet, busy, children }: {
  quiet: string
  onQuiet: () => void
  busy: boolean
  children: ReactNode
}) {
  return (
    <div className="flex gap-3 pt-3 pb-5">
      <button type="button" disabled={busy} onClick={onQuiet}
        className="h-12 flex-1 rounded-card border border-field bg-white text-base font-semibold disabled:opacity-60">
        {quiet}
      </button>
      <button disabled={busy}
        className="h-12 flex-[2] rounded-card bg-accent text-base font-semibold text-white disabled:opacity-60">
        {children}
      </button>
    </div>
  )
}

export function Message({ children }: { children: ReactNode }) {
  return <p className="p-4 text-[15px] text-muted">{children}</p>
}
