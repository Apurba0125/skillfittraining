import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, CalendarDays, ClipboardCheck, PlayCircle } from 'lucide-react'
import { liveStatus, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { BRAND } from '../data/seed'
import { Accordion, Btn, Chips, Head } from '../components/ui'
import { Cover, Motif } from '../components/Cover'
import { CourseCard, LiveCard, Question } from '../components/bits'
import { Portrait } from '../components/decor'
import { Plane } from '../components/Plane'
import { HeroSlider } from '../components/HeroSlider'
import { Continue } from './public'

const FAQ = [
  ['How do I join?', 'Register with your email and mobile number (we send a code to each), add courses to your cart and pay with UPI, card or net banking. We then email your user ID and password.'],
  ['What are weekly tests?', 'Each week your teacher sets a short timed test for the course. You are told when one opens, you take it once, and you see your score with an explanation for every answer.'],
  ['Can I learn on my phone?', 'Yes. Every page works in a phone browser, including lessons and tests.'],
  ['How do I get a certificate?', 'Complete every lesson in a course and pass the quiz of each module. The certificate then appears under Certificates in your dashboard, with an ID anyone can verify.'],
]
// A sample question for visitors. Real weekly test answers stay on the server until a student has taken the test.
const SAMPLE_Q = { q: 'On level ground with no air resistance, which launch angle gives the greatest range?', o: ['30°', '45°', '60°', '90°'], a: 1, why: 'Range is u² sin 2θ / g, which is greatest when 2θ = 90°.' }
const TOUR = [
  { id: 'lesson', icon: PlayCircle, name: 'Study the lesson', text: 'Watch the video at your speed, read your teacher’s notes and ask when you are stuck.', alt: 'A lesson page with the player, progress and course content' },
  { id: 'live', icon: CalendarDays, name: 'Join the live class', text: 'See what is on this week and add classes to your own timetable.', alt: 'The live class timetable' },
  { id: 'test', icon: ClipboardCheck, name: 'Take the weekly test', text: 'Each week your teacher sets a timed test. Flag hard questions, then read why each answer is right.', alt: 'A timed test with numbered questions' },
  { id: 'certificate', icon: Award, name: 'Earn the certificate', text: 'Finish every lesson to receive a certificate with an ID that anyone can check.', alt: 'A certificate of completion' },
]

export function HomePage() {
  const { published, live, user, s, pct, course, depts } = useStore()
  const [cat, setCat] = useState('all'), [ans, setAns] = useState(null), [tour, setTour] = useState(TOUR[0])
  const top = [...published].filter((c) => cat === 'all' || c.cat === cat).sort((a, b) => b.learners - a.learners).slice(0, 4)
  const soon = live.filter((l) => liveStatus(l) !== 'ended'), classes = soon.filter((l) => !l.offline), inPerson = soon.filter((l) => l.offline), first = classes[0]
  const teachers = s.users.filter((u) => u.role === 'teacher' && u.status === 'active' && published.some((c) => c.teacher === u.id)).slice(0, 5)
  const tq = SAMPLE_Q
  const going = user?.role === 'student' ? Object.keys(s.learn[user.id] ?? {}).filter((id) => course(id) && pct(id) < 100) : []
  const pick = (ids) => ids.map(course).filter(Boolean)
  // The covers on the first slide: these three when they are published, otherwise the most popular
  const popular = [...published].sort((a, b) => b.learners - a.learners)
  const fixed = pick(['mechanics-jee', 'data-structures', 'maths-class-10']), covers = fixed.length === 3 ? fixed : popular.slice(0, 3)
  const facts = [[published.length, 'courses'], [published.reduce((a, c) => a + allLessons(c).length, 0), 'lessons'], [classes.length, 'live classes'], [s.tests.filter((t) => t.published).length, 'weekly tests']]
  return (
    <>
      <HeroSlider facts={facts} first={first} courses={covers} />

      <section className="wrap"><nav className="subjects" aria-label="Departments">{depts.map((c) => {
        const n = published.filter((x) => x.cat === c.id).length
        return <Link key={c.id} to={`/courses?cat=${c.id}`} style={{ '--c': c.color }}><span className="tile"><Motif name={c.motif} /></span><b>{c.name}</b><span className="small mute">{n} {n === 1 ? 'course' : 'courses'}</span></Link>
      })}</nav></section>

      {going.length > 0 && <section className="wrap" style={{ paddingTop: 72 }}><Continue id={going[0]} /></section>}

      <section className="band"><div className="wrap">
        <Head title="Popular courses" text="What other students are taking now, in every subject."><Btn kind="line" to="/courses">See all courses</Btn></Head>
        <div style={{ marginBottom: 30 }}><Chips list={[{ id: 'all', name: 'All' }, ...depts]} value={cat} onChange={setCat} /></div>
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
        {inPerson.length > 0 && <div style={{ marginTop: 56 }}><Head title="Offline classes" text="Meet your teacher in person."><Btn kind="line" to="/offline">All offline classes</Btn></Head><div className="grid wide">{inPerson.slice(0, 3).map((l) => <LiveCard key={l.id} l={l} />)}</div></div>}
      </div></section>

      {tq && <section className="wrap"><div className="try">
        <div className="stack"><h2>Can you answer this one?</h2><p className="lead">It is from a weekly mechanics test. Every weekly test is timed, marked straight away and explained.</p><div><Btn kind="dark" to="/tests">See weekly tests</Btn></div><Motif name="pulley" /></div>
        <div className="sheet stack"><h3>{tq.q}</h3><Question q={tq} picked={ans} onPick={setAns} show={ans != null} />{ans != null && <p className="fade" role="status"><span className="strong">{ans === tq.a ? 'Correct. ' : 'Not quite. '}</span>{tq.why}</p>}</div>
      </div></section>}

      <section className="band"><div className="wrap">
        <Head title="Meet the teachers" text="Read how each one teaches before you choose a course."><Btn kind="line" to="/teachers">All teachers</Btn></Head>
        <div className="people reveal">{teachers.map((t) => <Link key={t.id} to={`/teachers/${t.id}`}><Portrait id={t.id} tall /><b>{t.name}</b><span className="mute small">{t.title}</span></Link>)}</div>
      </div></section>

      <section className="wrap"><div className="plus">
        <Plane />
        <div className="stack"><h2>Pay once, keep the course</h2><p className="lead">One payment opens every lesson, the teacher’s notes, live classes and weekly tests, with a certificate when you finish.</p><div className="row"><Btn kind="white" to="/courses">Browse courses</Btn></div></div>
        <div className="fan" aria-hidden>{pick(['cell-biology-neet', 'data-analysis', 'react-interfaces', 'science-class-9']).map((c) => <Cover key={c.id} course={c} />)}</div>
      </div></section>

      <section className="band"><div className="wrap split">
        <div><Head title="Common questions" />{FAQ.map(([a, b], i) => <Accordion key={a} title={a} open={i === 0}>{b}</Accordion>)}</div>
        <div className="teach stack"><div className="row tight" aria-hidden>{teachers.slice(0, 3).map((t) => <Portrait key={t.id} id={t.id} size={54} />)}</div><h3>Teach on {BRAND.name}</h3><p>Upload lesson videos and notes, set a weekly test, hold live classes and answer doubts, all from one dashboard.</p><Link to="/contact?topic=Teaching" className="row tight strong">Teach with us <ArrowRight size={18} aria-hidden /></Link></div>
      </div></section>
    </>
  )
}
