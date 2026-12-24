import { useState } from 'react'
import { Link } from 'react-router-dom'
import { day, hours, liveStatus, useStore } from '../store'
import { allLessons, totalMin } from '../data/courses'
import { isOpen } from '../data/tests'
import { Badge, Btn, Empty, Head, Meter, Stat, Tabs } from '../components/ui'
import { Cover } from '../components/Cover'
import { CourseCard, LiveList, TestAction, TestFacts } from '../components/bits'
import { DoubtList } from './learn'
import { Continue } from './public'

const useMine = () => {
  const { s, user, course, pct, live, reminders, attemptOf } = useStore()
  const learn = s.learn[user.id] ?? {}
  const ids = Object.keys(learn).filter(course)
  return {
    learn, ids, certs: ids.filter((i) => learn[i].cert), active: ids.filter((i) => pct(i) < 100), done: ids.filter((i) => pct(i) === 100),
    classes: live.filter((l) => liveStatus(l) !== 'ended' && (ids.includes(l.course) || reminders.includes(l.id))),
    attempts: s.attempts.filter((a) => a.uid === user.id), doubts: s.doubts.filter((d) => d.uid === user.id),
    tests: s.tests.filter((t) => t.published && ids.includes(t.course)).sort((a, b) => a.opens.localeCompare(b.opens) || a.week - b.week),
    toTake: s.tests.filter((t) => isOpen(t) && ids.includes(t.course) && !attemptOf(t.id)),
  }
}
const Browse = () => <Btn to="/courses">Browse courses</Btn>

export function StudentHome() {
  const { user, course } = useStore(), m = useMine()
  const mins = m.ids.reduce((a, id) => a + allLessons(course(id)).filter((l) => m.learn[id].done.includes(l.id)).reduce((x, l) => x + l.min, 0), 0)
  return <div className="stack" style={{ gap: 44 }}><h1>Hello, {user.name.split(' ')[0]}</h1>
    {m.active.length ? <Continue id={m.active[0]} /> : <Empty title={m.ids.length ? 'You have finished every course' : 'Choose your first course'} text="Buy a course to start. It stays in your account."><Browse /></Empty>}
    <div className="stats"><Stat value={m.active.length} label="courses in progress" /><Stat value={hours(mins)} label="lessons completed" /><Stat value={m.attempts.length} label="tests taken" /><Stat value={m.certs.length} label="certificates" /></div>
    {m.toTake.length > 0 && <section><Head title="Weekly tests to take"><Btn kind="line" size="sm" to="/student/tests">All weekly tests</Btn></Head><div className="card divide">{m.toTake.slice(0, 3).map((t) => <TestRow key={t.id} t={t} />)}</div></section>}
    {m.certs.length > 0 && <section><Head title="Your certificates"><Btn kind="line" size="sm" to="/student/certificates">All certificates</Btn></Head><div className="card divide">{m.certs.slice(0, 3).map((id) => <div key={id} className="row between vid-row"><div><h4>{course(id).title}</h4><p className="small mute">Certificate ID <span className="strong">{m.learn[id].cert}</span></p></div><Btn size="sm" kind="line" to={`/certificate/${id}`}>Open</Btn></div>)}</div></section>}
    <section><Head title="Your next classes"><Btn kind="line" size="sm" to="/student/timetable">Timetable</Btn></Head>{m.classes.length ? <LiveList items={m.classes.slice(0, 3)} /> : <p>No classes yet. <Link to="/live">Find a live class</Link></p>}</section></div>
}

export function MyCourses() {
  const { course, pct, person } = useStore(), m = useMine(), [tab, setTab] = useState('active'), list = m[tab]
  return <div><Head level="h1" title="My courses" /><Tabs label="Courses" value={tab} onChange={setTab} tabs={[{ id: 'active', name: `In progress (${m.active.length})` }, { id: 'done', name: `Completed (${m.done.length})` }]} />
    {list.length ? <div className="divide">{list.map((id) => { const c = course(id); return <div className="mini" key={id}><Cover course={c} /><div className="stack s"><h3><Link to={`/learn/${id}`}>{c.title}</Link></h3><p className="mute small">{person(c.teacher)?.name}, {hours(totalMin(c))}</p><Meter value={pct(id)} /><span className="small">{pct(id)}% complete{m.learn[id].cert && <>. Certificate ID <span className="strong">{m.learn[id].cert}</span></>}</span></div><div className="row">{tab === 'done' ? <><Btn size="sm" to={`/certificate/${id}`}>Certificate</Btn><Btn size="sm" kind="line" to={`/courses/${id}`}>Review</Btn></> : <Btn size="sm" to={`/learn/${id}`}>Continue</Btn>}</div></div> })}</div> : <Empty title={tab === 'done' ? 'No completed courses yet' : 'No courses in progress'} text={tab === 'done' ? 'Finish every lesson in a course and it moves here.' : 'Courses you enrol in will appear here.'}><Browse /></Empty>}</div>
}
export function Timetable() { const m = useMine(); return <div><Head level="h1" title="Timetable" text="Classes for your courses, plus any you added yourself."><Btn kind="line" size="sm" to="/live">Find more classes</Btn></Head>{m.classes.length ? <LiveList items={m.classes} /> : <Empty title="No classes on your timetable" text="Add one from the live class list."><Btn to="/live">See live classes</Btn></Empty>}</div> }
const TestRow = ({ t }) => { const { course } = useStore(); return <div className="row between"><div><p className="small mute">Week {t.week}, {course(t.course)?.title}</p><h4>{t.title}</h4><p className="small mute"><TestFacts t={t} /></p></div><TestAction t={t} /></div> }
export function WeeklyTests() {
  const m = useMine(), [k, setK] = useState('todo')
  const list = m.tests.filter((t) => ({ todo: isOpen(t) && !m.attempts.some((a) => a.test === t.id), soon: !isOpen(t), done: m.attempts.some((a) => a.test === t.id) })[k])
  return <div><Head level="h1" title="Weekly tests" text="Tests from the courses you are enrolled in. Each one can be taken once." />
    <Tabs label="Weekly tests" value={k} onChange={setK} tabs={[{ id: 'todo', name: `To take (${m.tests.filter((t) => isOpen(t) && !m.attempts.some((a) => a.test === t.id)).length})` }, { id: 'soon', name: 'Coming up' }, { id: 'done', name: 'Taken' }]} />
    {list.length ? <div className="card divide">{list.map((t) => <TestRow key={t.id} t={t} />)}</div> : <Empty title={{ todo: 'Nothing to take right now', soon: 'No tests coming up', done: 'No tests taken yet' }[k]} text={m.ids.length ? 'New weekly tests from your teachers appear here, and you are notified when one is added.' : 'Enrol in a course to see its weekly tests.'}>{!m.ids.length && <Browse />}</Empty>}</div>
}
export function Doubts() { const { doubts } = useMine(); return <div><Head level="h1" title="Doubts" text="Ask from any lesson, under the Doubts tab." />{doubts.length ? <DoubtList items={doubts} showCourse /> : <Empty title="No doubts asked" text="Open a lesson and choose the Doubts tab to ask your teacher."><Btn to="/student/courses">My courses</Btn></Empty>}</div> }
export function Certificates() {
  const { course } = useStore(), m = useMine(), got = m.certs
  return <div><Head level="h1" title="Certificates" />{got.length ? <div className="divide">{got.map((id) => <div className="mini" key={id}><Cover course={course(id)} /><div><h3>{course(id).title}</h3><p className="mute">Completed {day(m.learn[id].completedAt)}, ID {m.learn[id].cert}</p></div><Btn size="sm" to={`/certificate/${id}`}>Open</Btn></div>)}</div> : <Empty title="No certificates yet" text="Complete every lesson in a course to earn one."><Btn to="/student/courses">My courses</Btn></Empty>}</div>
}
export function Saved() { const { saved, published } = useStore(), list = published.filter((c) => saved.includes(c.id)); return <div><Head level="h1" title="Saved" />{list.length ? <div className="grid">{list.map((c) => <CourseCard key={c.id} course={c} />)}</div> : <Empty title="Nothing saved yet" text="Use the heart on any course to keep it here."><Browse /></Empty>}</div> }
