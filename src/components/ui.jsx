import { cloneElement, useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Star, X } from 'lucide-react'
import { Plane } from './Plane'

/* The reusable parts of the interface. */

export function Btn({ to, kind = '', size = '', wide, icon: Icon, children, className = '', type = 'button', ...rest }) {
  const cls = ['btn', kind, size, wide && 'wide', className].filter(Boolean).join(' ')
  const inner = <>{Icon && <Icon size={18} aria-hidden />}{children}</>
  return to ? <Link to={to} className={cls} {...rest}>{inner}</Link> : <button type={type} className={cls} {...rest}>{inner}</button>
}
export const IconBtn = ({ label, icon: Icon, count, className = '', size = 21, ...rest }) => (
  <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...rest}>
    <Icon size={size} aria-hidden />{count > 0 && <span className="count">{count}</span>}
  </button>
)
export const Badge = ({ tone = '', children }) => <span className={`badge ${tone}`}>{children}</span>

export function Field({ label, error, hint, children }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, 'aria-invalid': error ? true : undefined, 'aria-describedby': error || hint ? `${id}h` : undefined })}
      {error ? <span className="err" id={`${id}h`}>{error}</span> : hint ? <span className="small mute" id={`${id}h`}>{hint}</span> : null}
    </div>
  )
}
export const Options = ({ list }) => list.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o.id} value={o.id}>{o.name}</option>))

export function Tabs({ tabs, value, onChange, label }) {
  const keys = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const n = (tabs.findIndex((t) => t.id === value) + step + tabs.length) % tabs.length
    onChange(tabs[n].id); e.currentTarget.children[n].focus()
  }
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={keys}>
      {tabs.map((t) => <button key={t.id} role="tab" type="button" aria-selected={t.id === value} tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)}>{t.name}</button>)}
    </div>
  )
}
export const Chips = ({ list, value, onChange }) => (
  <div className="chips">{list.map((c) => <button key={c.id} type="button" className="chip" aria-pressed={c.id === value} onClick={() => onChange(c.id)}>{c.name}</button>)}</div>
)
export const Accordion = ({ title, open, children }) => (
  <details className="acc" open={open}><summary>{title}<ChevronDown size={20} aria-hidden /></summary><div>{children}</div></details>
)
export const Meter = ({ value, label = 'Progress' }) => (
  <div className={`meter ${value >= 100 ? 'done' : ''}`} role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${value}%` }} /></div>
)
export const Stars = ({ value, count }) => (value ? <span className="stars"><Star size={16} aria-hidden /><span className="sr">Rated </span>{value.toFixed(1)}{count != null && <span className="mute small" style={{ fontWeight: 400, color: 'inherit', opacity: .8 }}>({count.toLocaleString('en-IN')})</span>}</span> : <Badge tone="blue">New</Badge>)
export const Stat = ({ value, label }) => <div className="stat"><b>{value}</b><span className="mute">{label}</span></div>
export const Ticks = ({ items, cols }) => <ul className={`ticks ${cols ? 'cols' : ''}`}>{items.map((t) => <li key={t}><Check size={19} aria-hidden /><span>{t}</span></li>)}</ul>
export const Avatar = ({ name = '?', photo, big }) => photo ? <img className={`avatar ${big ? 'lg' : ''}`} src={photo.url} alt="" /> : <span className={`avatar ${big ? 'lg' : ''}`} aria-hidden>{name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase()}</span>

export const Empty = ({ title, text, level: H = 'h3', children }) => (
  <div className="empty">
    <span className="fig"><Plane light /><svg className="pic" viewBox="0 0 92 72" aria-hidden><path d="M46 14C36 6 20 5 6 8v52c14-3 30-2 40 6 10-8 26-9 40-6V8C72 5 56 6 46 14Z" fill="#fff" stroke="#c5d2d2" strokeWidth="2" /><path d="M46 14v52" stroke="#c5d2d2" strokeWidth="2" /><path d="M15 22c8-1 15 0 22 3M15 33c8-1 15 0 22 3M15 44c8-1 15 0 22 3" stroke="#dce7e7" strokeWidth="2.5" fill="none" strokeLinecap="round" /><path d="M62 4v26l6-5 6 5V5Z" fill="#b0524a" /></svg></span>
    <H>{title}</H>{text && <p>{text}</p>}{children}
  </div>
)

export function Modal({ open, onClose, title, children }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={id} onClick={(e) => e.target === ref.current && onClose()}>
      {open && <div className="stack"><div className="row between" style={{ flexWrap: 'nowrap' }}><h3 id={id}>{title}</h3><IconBtn label="Close" icon={X} onClick={onClose} /></div>{children}</div>}
    </dialog>
  )
}
export const Head = ({ title, text, children, level: H = 'h2' }) => <div className="head"><div><H>{title}</H>{text && <p>{text}</p>}</div>{children && <div className="row">{children}</div>}</div>
