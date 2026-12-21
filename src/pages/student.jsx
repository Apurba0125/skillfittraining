import { useState } from 'react'
import { Link } from 'react-router-dom'
import { day, hours, liveStatus, rupees, useStore } from '../store'
import { allLessons, totalMin } from '../data/courses'
import { scoreTest, TESTS } from '../data/tests'
import { Badge, Btn, Empty, Head, Meter, Stat, Tabs } from '../components/ui'
import { Cover } from '../components/Cover'
import { CourseCard, LiveList } from '../components/bits'
import { DoubtList } from './learn'
import { Continue } from './public'

const useMine = () => {
  const { s, user, course, pct, live, reminders } = useStore()
  const learn = s.learn[user.id] ?? {}
  const ids = Object.keys(learn).filter(course)
  return {
    learn, ids, active: ids.filter((i) => pct(i) < 100), done: ids.filter((i) => pct(i) === 100),
    classes: live.filter((l) => liveStatus(l) !== 'ended' && (ids.includes(l.course) || reminders.includes(l.id))),
    attempts: s.attempts.filter((a) => a.uid === user.id), doubts: s.doubts.filter((d) => d.uid === user.id), orders: s.orders.filter((o) => o.uid === user.id),
  }
}
const Browse = () => <Btn to="/courses">Browse courses</Btn>

export function StudentHome() {
  const { user, course } = useStore(), m = useMine()
  const mins = m.ids.reduce((a, id) => a + allLessons(course(id)).filter((l) => m.learn[id].done.includes(l.id)).reduce((x, l) => x + l.min, 0), 0)
  return <div className="stack" style={{ gap: 44 }}><h1>Hello, {user.name.split(' ')[0]}</h1>
    {m.active.length ? <Continue id={m.active[0]} /> : <Empty title={m.ids.length ? 'You have finished every course' : 'Choose your first course'} text="Free courses are a good place to begin."><Browse /></Empty>}
    <div className="stats"><Stat value={m.active.length} label="courses in progress" /><Stat value={hours(mins)} label="lessons completed" /><Stat value={m.attempts.length} label="tests taken" /><Stat value={m.done.length} label="certificates" /></div>
    <section><Head title="Your next classes"><Btn kind="line" size="sm" to="/student/timetable">Timetable</Btn></Head>{m.classes.length ? <LiveList items={m.classes.slice(0, 3)} /> : <p>No classes yet. <Link to="/live">Find a live class</Link></p>}</section></div>
}

export function MyCourses() {
  const { course, pct, person } = useStore(), m = useMine(), [tab, setTab] = useState('active'), list = m[tab]
  return <div><Head level="h1" title="My courses" /><Tabs label="Courses" value={tab} onChange={setTab} tabs={[{ id: 'active', name: `In progress (${m.active.length})` }, { id: 'done', name: `Completed (${m.done.length})` }]} />
    {list.length ? <div className="divide">{list.map((id) => { const c = course(id); return <div className="mini" key={id}><Cover course={c} /><div className="stack s"><h3><Link to={`/learn/${id}`}>{c.title}</Link></h3><p className="mute small">{person(c.teacher)?.name}, {hours(totalMin(c))}</p><Meter value={pct(id)} /><span className="small">{pct(id)}% complete</span></div><div className="row">{tab === 'done' ? <><Btn size="sm" to={`/certificate/${id}`}>Certificate</Btn><Btn size="sm" kind="line" to={`/courses/${id}`}>Review</Btn></> : <Btn size="sm" to={`/learn/${id}`}>Continue</Btn>}</div></div> })}</div> : <Empty title={tab === 'done' ? 'No completed courses yet' : 'No courses in progress'} text={tab === 'done' ? 'Finish every lesson in a course and it moves here.' : 'Courses you enrol in will appear here.'}><Browse /></Empty>}</div>
}
export function Timetable() { const m = useMine(); return <div><Head level="h1" title="Timetable" text="Classes for your courses, plus any you added yourself."><Btn kind="line" size="sm" to="/live">Find more classes</Btn></Head>{m.classes.length ? <LiveList items={m.classes} /> : <Empty title="No classes on your timetable" text="Add one from the live class list."><Btn to="/live">See live classes</Btn></Empty>}</div> }
export function Results() {
  const { attempts } = useMine()
  return <div><Head level="h1" title="Test results"><Btn size="sm" kind="line" to="/tests">Take a test</Btn></Head>{attempts.length ? <div className="tbl"><table><thead><tr><th>Test</th><th>Date</th><th className="num">Score</th><th className="num">Percent</th><th /></tr></thead><tbody>{attempts.map((a) => { const t = TESTS.find((x) => x.id === a.test), r = scoreTest(t, a.answers); return <tr key={a.id}><td className="strong">{t.title}</td><td>{day(a.at)}</td><td className="num">{String(r.score).replace('-', '−')} of {r.max}</td><td className="num">{r.pct}%</td><td><Link to={`/results/${a.id}`}>See answers</Link></td></tr> })}</tbody></table></div> : <Empty title="No results yet" text="Your score and the explained answers are kept here."><Btn to="/tests">Take a test</Btn></Empty>}</div>
}
export function Doubts() { const { doubts } = useMine(); return <div><Head level="h1" title="Doubts" text="Ask from any lesson, under the Doubts tab." />{doubts.length ? <DoubtList items={doubts} showCourse /> : <Empty title="No doubts asked" text="Open a lesson and choose the Doubts tab to ask your teacher."><Btn to="/student/courses">My courses</Btn></Empty>}</div> }
export function Certificates() {
  const { course } = useStore(), m = useMine(), got = m.ids.filter((id) => m.learn[id].cert)
  return <div><Head level="h1" title="Certificates" />{got.length ? <div className="divide">{got.map((id) => <div className="mini" key={id}><Cover course={course(id)} /><div><h3>{course(id).title}</h3><p className="mute">Completed {day(m.learn[id].completedAt)}, ID {m.learn[id].cert}</p></div><Btn size="sm" to={`/certificate/${id}`}>Open</Btn></div>)}</div> : <Empty title="No certificates yet" text="Complete every lesson in a course to earn one."><Btn to="/student/courses">My courses</Btn></Empty>}</div>
}
export function Saved() { const { saved, published } = useStore(), list = published.filter((c) => saved.includes(c.id)); return <div><Head level="h1" title="Saved" />{list.length ? <div className="grid">{list.map((c) => <CourseCard key={c.id} course={c} />)}</div> : <Empty title="Nothing saved yet" text="Use the heart on any course to keep it here."><Browse /></Empty>}</div> }
export function Orders() {
  const { orders } = useMine()
  return <div><Head level="h1" title="Orders" text="To ask for a refund, contact support with the order number."><Btn size="sm" kind="line" to="/contact?topic=Payment or refund">Contact support</Btn></Head>{orders.length ? <div className="tbl"><table><thead><tr><th>Order</th><th>Items</th><th>Date</th><th>Paid by</th><th className="num">Total</th><th>Status</th></tr></thead><tbody>{orders.map((o) => <tr key={o.id}><td className="strong" style={{ whiteSpace: 'nowrap' }}>{o.id}</td><td>{o.items.map((i) => i.title).join(', ')}</td><td>{day(o.at)}</td><td>{o.method}</td><td className="num">{rupees(o.total)}</td><td><Badge tone={o.status === 'paid' ? 'ok' : ''}>{o.status === 'paid' ? 'Paid' : 'Refunded'}</Badge></td></tr>)}</tbody></table></div> : <Empty title="No orders yet" text="Receipts for courses and plans appear here."><Browse /></Empty>}</div>
}
