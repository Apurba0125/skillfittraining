import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, BellRing, Heart, MapPin } from 'lucide-react'
import { day, hours, liveStatus, rupees, time, useStore } from '../store'
import { allLessons, totalMin } from '../data/courses'
import { isOpen, scoreTest } from '../data/tests'
import { Badge, Btn, IconBtn, Stars } from './ui'
import { Cover } from './Cover'
import { Portrait } from './decor'

export function SaveBtn({ id, className = '' }) {
  const { user, saved, act } = useStore()
  const go = useNavigate(), loc = useLocation()
  if (user && user.role !== 'student') return null
  const on = saved.includes(id)
  return <IconBtn className={`${className} ${on ? 'on' : ''}`} label={on ? 'Remove from saved' : 'Save for later'} aria-pressed={on} icon={(p) => <Heart {...p} fill={on ? 'currentColor' : 'none'} />}
    onClick={() => { if (!user) return go(`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`); act.toggleSaved(id); act.toast(on ? 'Removed from saved' : 'Saved for later') }} />
}

export function CourseCard({ course: c }) {
  const { person } = useStore()
  return (
    <article className="course">
      <Cover course={c} /><SaveBtn id={c.id} className="save" />
      <div className="body">
        <h3><Link to={`/courses/${c.id}`}>{c.title}</Link></h3>
        <div className="row small" style={{ gap: 9 }}><Portrait id={c.teacher} size={30} /><span>{person(c.teacher)?.name}</span></div>
        <div className="row small" style={{ gap: '2px 14px' }}><Stars value={c.rating} count={c.ratings} /><span className="mute">{hours(totalMin(c))}</span></div>
        <div className="foot-row"><span className="strong card-price">{rupees(c.price)}</span><span className="small mute">{allLessons(c).length} lessons</span><Badge tone="blue">{c.level}</Badge></div>
      </div>
    </article>
  )
}

export const dayName = (d) => {
  const a = new Date(d), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0)
  const n = Math.round((a - b) / 864e5)
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : a.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
}

export function LiveAction({ l }) {
  const { user, reminders, act } = useStore()
  const st = liveStatus(l), on = reminders.includes(l.id)
  const place = l.offline && <Btn size="sm" kind="line" icon={MapPin} to={`/offline/${l.id}`}>Address</Btn>
  return st === 'live' ? place || <Btn size="sm" to={`/live/${l.id}`}>Join class</Btn>
    : st === 'ended' ? <Badge>Ended</Badge>
    : user?.role === 'student' ? <>{place}<Btn size="sm" kind={on ? 'soft' : 'line'} icon={on ? BellRing : Bell} aria-pressed={on} onClick={() => { act.toggleReminder(l.id); act.toast(on ? 'Removed from your timetable' : 'Added to your timetable') }}>{on ? 'On timetable' : 'Add to timetable'}</Btn></>
    : place || <Btn size="sm" kind="line" to={`/live/${l.id}`}>Details</Btn>
}
// Where an offline class is held: the address for those who may attend, the city for everyone else
export const Place = ({ l }) => l.offline ? <span className="row tight" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><MapPin size={16} aria-hidden style={{ flex: 'none', marginTop: 4 }} /><span>{l.venue ? `${l.venue}, ${l.city}` : l.city}</span></span> : null
const LiveTags = ({ l }) => <>{liveStatus(l) === 'live' && <Badge tone="red"><span className="dot" />{l.offline ? 'Happening now' : 'Live now'}</Badge>}{l.offline && <Badge tone="blue">Offline</Badge>}{l.open && <Badge tone="ok">Open to all</Badge>}</>

export function LiveCard({ l }) {
  const { course, person } = useStore()
  const c = course(l.course), d = new Date(l.start)
  return (
    <article className="ticket" style={{ '--c': `color-mix(in oklab, ${c?.color ?? '#2c5d6e'} 62%, #1d2f38)` }}>
      <div className="date"><span>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span><b>{d.getDate()}</b><span>{d.toLocaleDateString('en-IN', { month: 'short' })}</span></div>
      <div className="in">
        <div className="stack s"><div className="row tight"><span className="strong">{time(l.start)}</span><span className="mute small">{hours(l.min)}</span><LiveTags l={l} /></div><h3>{l.title}</h3><p className="small"><Link to={`/courses/${c?.id}`}>{c?.title}</Link></p>{l.offline && <div className="small"><Place l={l} /></div>}</div>
        <div className="row between"><span className="who"><Portrait id={l.teacher} size={34} />{person(l.teacher)?.name}</span><LiveAction l={l} /></div>
      </div>
    </article>
  )
}

export function LiveRow({ l, showDay }) {
  const { course, person } = useStore()
  const c = course(l.course)
  return (
    <div className="live-row">
      <div className="when">{showDay && <span className="small">{dayName(l.start)}</span>}<b>{time(l.start)}</b><span className="mute small">{hours(l.min)}</span></div>
      <div className="stack s" style={{ gap: 3 }}>
        <div className="row" style={{ gap: 8 }}><h4>{l.title}</h4><LiveTags l={l} /></div>
        <p className="mute small">{person(l.teacher)?.name}, for <Link to={`/courses/${c?.id}`}>{c?.title}</Link></p>{l.offline && <div className="small"><Place l={l} /></div>}
      </div>
      <div className="row"><LiveAction l={l} /></div>
    </div>
  )
}

export function LiveList({ items }) {
  const days = {}
  items.forEach((l) => (days[dayName(l.start)] ??= []).push(l))
  return <div className="stack l">{Object.entries(days).map(([d, ls]) => <section key={d}><h3 style={{ marginBottom: 14 }}>{d}</h3><div className="card divide">{ls.map((l) => <LiveRow key={l.id} l={l} />)}</div></section>)}</div>
}

export const Question = ({ q, picked, onPick, show }) => (
  <div className="opts">
    {q.o.map((o, i) => (
      <button key={o} type="button" className={`opt ${show ? (i === q.a ? 'right' : i === picked ? 'wrong' : '') : ''}`} aria-pressed={picked === i} disabled={show} onClick={() => onPick(i)}>
        <em>{'ABCD'[i]}</em>{o}{show && i === q.a && <span className="sr"> (correct answer)</span>}{show && i === picked && i !== q.a && <span className="sr"> (your answer)</span>}
      </button>
    ))}
  </div>
)
export const useForm = (init) => {
  const [v, set] = useState(init)
  return [v, (k) => ({ value: v[k], onChange: (e) => set((p) => ({ ...p, [k]: e.target.value })) }), set]
}
export const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

/* What a person can do with a weekly test: log in, enrol, wait for it to open, take it, or read the result */
export function TestAction({ t, size = 'sm' }) {
  const { user, mine, attemptOf } = useStore()
  const loc = useLocation(), a = user && attemptOf(t.id)
  if (a) return <Btn size={size} kind="line" to={`/results/${a.id}`}>Score {Math.max(0, scoreTest(t, a.answers).pct)}%</Btn>
  if (!isOpen(t)) return <Badge tone="gold">Opens {day(t.opens)}</Badge>
  if (!user) return <Btn size={size} kind="line" to={`/login?next=${encodeURIComponent(loc.pathname)}`}>Log in to take it</Btn>
  if (user.role !== 'student') return <Badge>For students</Badge>
  if (!mine(t.course)) return <Btn size={size} kind="line" to={`/courses/${t.course}`}>Enrol to take it</Btn>
  return <Btn size={size} to={`/tests/${t.id}`}>Start test</Btn>
}
export const TestFacts = ({ t }) => <>{t.questions.length} questions, {t.min} minutes, +{t.right} for a correct answer{t.wrong ? `, ${String(t.wrong).replace('-', '−')} for a wrong one` : ''}</>
