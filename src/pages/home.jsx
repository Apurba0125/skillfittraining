import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Award, CalendarDays, ClipboardCheck, PlayCircle, Search } from 'lucide-react'
import { liveStatus, rupees, time, useStore } from '../store'
import { allLessons, CATEGORIES } from '../data/courses'
import { BRAND, PLANS } from '../data/seed'
import { TESTS } from '../data/tests'
import { Accordion, Btn, Chips, Head } from '../components/ui'
import { Cover, Desk, Motif } from '../components/Cover'
import { CourseCard, dayName, LiveCard, Question } from '../components/bits'
import { Portrait, Ring } from '../components/decor'
import { Plane } from '../components/Plane'
import { Continue } from './public'

const FAQ = [
  ['Do I need to pay to start?', 'No. Free courses, practice tests, open live classes and one preview lesson in every course cost nothing. You need a free account for tests and live classes.'],
  ['Can I learn on my phone?', 'Yes. Every page works in a phone browser, including lessons and tests.'],
  ['How do I get a certificate?', 'Complete every lesson in a course. The certificate then appears under Certificates in your dashboard, with an ID anyone can verify.'],
  ['What is the difference between buying a course and Plus?', 'Buying a course keeps that course on your account. Plus opens every course while the plan is active.'],
]
const TOUR = [
  { id: 'lesson', icon: PlayCircle, name: 'Study the lesson', text: 'Watch at your speed, keep notes beside the video and ask your teacher when you are stuck.', alt: 'A lesson page with the player, progress and course content' },
  { id: 'live', icon: CalendarDays, name: 'Join the live class', text: 'See what is on this week and add classes to your own timetable.', alt: 'The live class timetable' },
  { id: 'test', icon: ClipboardCheck, name: 'Test yourself', text: 'Work against the clock, flag hard questions and read why each answer is right.', alt: 'A timed test with numbered questions' },
  { id: 'certificate', icon: Award, name: 'Earn the certificate', text: 'Finish every lesson to receive a certificate with an ID that anyone can check.', alt: 'A certificate of completion' },
]

export function HomePage() {
  const { published, live, user, s, pct, course } = useStore()
  const [cat, setCat] = useState('all'), [q, setQ] = useState(''), [ans, setAns] = useState(null), [tour, setTour] = useState(TOUR[0])
  const go = useNavigate()
  const top = [...published].filter((c) => cat === 'all' || c.cat === cat).sort((a, b) => b.learners - a.learners).slice(0, 4)
  const classes = live.filter((l) => liveStatus(l) !== 'ended'), first = classes[0]
  const teachers = s.users.filter((u) => u.role === 'teacher' && u.status === 'active' && published.some((c) => c.teacher === u.id)).slice(0, 5)
  const tq = TESTS[0].questions[1]
  const going = user?.role === 'student' ? Object.keys(s.learn[user.id] ?? {}).filter((id) => course(id) && pct(id) < 100) : []
  const pick = (ids) => ids.map(course).filter(Boolean)
  const facts = [[published.length, 'courses'], [published.reduce((a, c) => a + allLessons(c).length, 0), 'lessons'], [classes.length, 'live classes'], [TESTS.length, 'tests']]
  return (
    <>
      <section className="hero"><div className="wrap">
        <Plane />
        <div className="stack l">
          <h1>Good teachers, at your own pace</h1>
          <p className="lead">Courses, live classes and practice tests for school, entrance exams, university and work.</p>
          <form role="search" onSubmit={(e) => { e.preventDefault(); go(`/courses?q=${encodeURIComponent(q.trim())}`) }}>
            <input id="hero-search" aria-label="What do you want to learn?" placeholder="Search for a subject" value={q} onChange={(e) => setQ(e.target.value)} /><Btn type="submit" icon={Search}>Search</Btn>
          </form>
          <ul className="facts">{facts.map(([n, t]) => <li key={t}><b>{n}</b> {t}</li>)}</ul>
        </div>
        <div className="scene">
          <Desk courses={pick(['mechanics-jee', 'data-structures', 'maths-class-10'])} />
          {first && <Link to={`/live/${first.id}`} className="float one"><Portrait id={first.teacher} size={46} /><span><b>{first.title}</b>{liveStatus(first) === 'live' ? <span className="row tight"><span className="dot" />Live now</span> : `${dayName(first.start)}, ${time(first.start)}`}</span></Link>}
          <div className="float two" aria-hidden><Ring value={83} size={58}>5/6</Ring><span><b>Class 10 maths</b>Test marked</span></div>
        </div>
      </div></section>

      <section className="wrap"><nav className="subjects" aria-label="Subjects">{CATEGORIES.map((c) => {
        const n = published.filter((x) => x.cat === c.id).length
        return <Link key={c.id} to={`/courses?cat=${c.id}`} style={{ '--c': c.color }}><span className="tile"><Motif name={c.motif} /></span><b>{c.name}</b><span className="small mute">{n} {n === 1 ? 'course' : 'courses'}</span></Link>
      })}</nav></section>

      {going.length > 0 && <section className="wrap" style={{ paddingTop: 72 }}><Continue id={going[0]} /></section>}

      <section className="band"><div className="wrap">
        <Head title="Popular courses" text="What other students are taking now, in every subject."><Btn kind="line" to="/courses">See all courses</Btn></Head>
        <div style={{ marginBottom: 30 }}><Chips list={[{ id: 'all', name: 'All' }, ...CATEGORIES]} value={cat} onChange={setCat} /></div>
        <div className="grid fade" key={cat}>{top.map((c) => <CourseCard key={c.id} course={c} />)}</div>
      </div></section>

      <section className="band tour"><div className="wrap">
        <h2 className="reveal">From first lesson to certificate</h2><Plane light long />
        <div className="tour-in">
          <div className="steps">{TOUR.map((t) => <button key={t.id} type="button" aria-pressed={t === tour} onClick={() => setTour(t)}><t.icon size={24} aria-hidden /><span><b>{t.name}</b><span>{t.text}</span></span></button>)}</div>
          <figure className="frame"><div aria-hidden><i /><i /><i /></div><img key={tour.id} className="fade" src={`${import.meta.env.BASE_URL}manual/${tour.id}.png`} alt={tour.alt} width="1280" height="800" loading="lazy" /></figure>
        </div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head title="Live this week" text="Join at the start time, ask questions in the chat and raise your hand."><Btn kind="line" to="/live">Full timetable</Btn></Head>
        <div className="grid wide reveal">{classes.slice(0, 3).map((l) => <LiveCard key={l.id} l={l} />)}</div>
      </div></section>

      <section className="wrap"><div className="try">
        <div className="stack"><h2>Can you answer this one?</h2><p className="lead">It is from the mechanics test. Every test is timed, marked straight away and explained.</p><div><Btn kind="dark" to="/tests">See all tests</Btn></div><Motif name="pulley" /></div>
        <div className="sheet stack"><h3>{tq.q}</h3><Question q={tq} picked={ans} onPick={setAns} show={ans != null} />{ans != null && <p className="fade" role="status"><span className="strong">{ans === tq.a ? 'Correct. ' : 'Not quite. '}</span>{tq.why}</p>}</div>
      </div></section>

      <section className="band"><div className="wrap">
        <Head title="Meet the teachers" text="Read how each one teaches before you choose a course."><Btn kind="line" to="/teachers">All teachers</Btn></Head>
        <div className="people reveal">{teachers.map((t) => <Link key={t.id} to={`/teachers/${t.id}`}><Portrait id={t.id} tall /><b>{t.name}</b><span className="mute small">{t.title}</span></Link>)}</div>
      </div></section>

      <section className="wrap"><div className="plus">
        <Plane />
        <div className="stack"><h2>Every course, one plan</h2><p className="lead">Plus opens the whole catalogue, every course live class and your teachers’ help for {rupees(PLANS[1].price)} a month.</p><div className="row"><Btn kind="white" to="/plans">Compare plans</Btn></div></div>
        <div className="fan" aria-hidden>{pick(['cell-biology-neet', 'data-analysis', 'react-interfaces', 'science-class-9']).map((c) => <Cover key={c.id} course={c} />)}</div>
      </div></section>

      <section className="band"><div className="wrap split">
        <div><Head title="Common questions" />{FAQ.map(([a, b], i) => <Accordion key={a} title={a} open={i === 0}>{b}</Accordion>)}</div>
        <div className="teach stack"><div className="row tight" aria-hidden>{teachers.slice(0, 3).map((t) => <Portrait key={t.id} id={t.id} size={54} />)}</div><h3>Teach on {BRAND.name}</h3><p>Build a course, hold live classes and answer doubts from one dashboard. You keep {Math.round((1 - BRAND.platformShare) * 100)}% of each sale.</p><Link to="/signup?role=teacher" className="row tight strong">Start teaching <ArrowRight size={18} aria-hidden /></Link></div>
      </div></section>
    </>
  )
}
