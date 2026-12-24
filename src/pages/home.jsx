import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Award, BookOpen, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Pause, Play, PlayCircle, Search } from 'lucide-react'
import { day, liveStatus, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { BRAND } from '../data/seed'
import { Accordion, Btn, Chips, Head } from '../components/ui'
import { Cover, Desk, Motif } from '../components/Cover'
import { CourseCard, dayName, LiveCard, Question } from '../components/bits'
import { Portrait, Ring } from '../components/decor'
import { Plane } from '../components/Plane'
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

// The hero slides: one for each part of learning here. The search and the numbers stay in place.
const SLIDES = [
  { id: 'courses', icon: BookOpen, kicker: 'Courses', title: 'Good teachers, at your own pace', lead: 'Courses, live classes and weekly tests for school, entrance exams, university and work. Pay once, keep the course and start learning.', to: '/courses', cta: 'Browse courses' },
  { id: 'live', icon: CalendarDays, kicker: 'Live classes', title: 'Ask your teacher, live', lead: 'Join scheduled classes with the teacher of your course, add them to your timetable and ask questions as you go.', to: '/live', cta: 'See this week’s classes' },
  { id: 'tests', icon: ClipboardCheck, kicker: 'Weekly tests', title: 'A test every week, marked at once', lead: 'Short timed tests set by your teacher. See your score straight away, with the reason each answer is right.', to: '/tests', cta: 'How weekly tests work' },
  { id: 'certs', icon: Award, kicker: 'Certificates', title: 'Finish it, get certified', lead: 'Complete every lesson to receive a certificate with your name and an ID that anyone can verify online.', to: '/verify', cta: 'Verify a certificate' },
]
const SLIDE_MS = 7000
const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function HeroSlider({ facts, decks, first }) {
  const go = useNavigate(), [q, setQ] = useState('')
  const [n, setN] = useState(0), [playing, setPlaying] = useState(() => !calm()), [held, setHeld] = useState(false), [told, setTold] = useState(false)
  const touch = useRef(null)
  const moving = playing && !held
  // Moves on by itself; stops while the pointer or keyboard is inside, and when the tab is hidden
  useEffect(() => {
    if (!moving) return
    const t = setTimeout(() => setN((x) => (x + 1) % SLIDES.length), SLIDE_MS)
    return () => clearTimeout(t)
  }, [moving, n])
  useEffect(() => { const f = () => setHeld(document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  const show = (i) => { setN((i + SLIDES.length) % SLIDES.length); setTold(true) }
  const sl = SLIDES[n]
  return (
    <section className={`hero slider ${moving ? 'moving' : ''}`} aria-roledescription="carousel" aria-label="What you can do here"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHeld(true)} onPointerLeave={(e) => e.pointerType === 'mouse' && setHeld(false)}
      onFocus={() => setHeld(true)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(dx) > 50) show(n + (dx < 0 ? 1 : -1)); touch.current = null }}>
      <div className="wrap">
        <Plane />
        <div className="stack l">
          {/* Every slide's text sits in the same place, so the block is as tall as the longest and nothing below jumps */}
          <div className="slide-stack" aria-live={told ? 'polite' : 'off'}>{SLIDES.map((x, i) => { const on = i === n, H = on ? 'h1' : 'p'; return (
            <div key={x.id} className={`slide-copy ${on ? 'on' : ''}`} aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}: ${x.kicker}`} aria-hidden={!on} inert={!on}>
              <p className="kicker"><x.icon size={18} aria-hidden />{x.kicker}</p>
              <H className="t">{x.title}</H>
              <p className="lead">{x.lead} <Link to={x.to} className="more">{x.cta} <ArrowRight size={17} aria-hidden /></Link></p>
            </div>) })}</div>
          <form role="search" onSubmit={(e) => { e.preventDefault(); go(`/courses?q=${encodeURIComponent(q.trim())}`) }}>
            <input id="hero-search" aria-label="What do you want to learn?" placeholder="Search for a subject" value={q} onChange={(e) => setQ(e.target.value)} /><Btn type="submit" icon={Search}>Search</Btn>
          </form>
          <ul className="facts">{facts.map(([v, t]) => <li key={t}><b>{v}</b> {t}</li>)}</ul>
          <div className="slide-nav">
            <button type="button" className="sbtn" aria-label="Previous slide" onClick={() => show(n - 1)}><ChevronLeft size={20} aria-hidden /></button>
            <div className="dots" role="group" aria-label="Choose a slide">{SLIDES.map((x, i) => <button key={x.id} type="button" className={i === n ? 'on' : ''} aria-label={`${x.kicker}, slide ${i + 1}`} aria-current={i === n} onClick={() => show(i)}><i /></button>)}</div>
            <button type="button" className="sbtn" aria-label="Next slide" onClick={() => show(n + 1)}><ChevronRight size={20} aria-hidden /></button>
            <button type="button" className="sbtn" aria-label={playing ? 'Stop the slides' : 'Play the slides'} onClick={() => setPlaying(!playing)}>{playing ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}</button>
          </div>
        </div>
        <div className="scene" key={sl.id}>
          <Desk courses={decks[n]} />
          <Floats id={sl.id} first={first} />
        </div>
      </div>
    </section>
  )
}

// The small cards that float over the covers, different on each slide
function Floats({ id, first }) {
  const { s, course } = useStore()
  const next = s.tests.filter((t) => t.published).sort((a, b) => new Date(a.opens) - new Date(b.opens))[0]
  const liveCard = first && <Link to={`/live/${first.id}`} className="float one"><Portrait id={first.teacher} size={46} /><span><b>{first.title}</b>{liveStatus(first) === 'live' ? <span className="row tight"><span className="dot" />Live now</span> : `${dayName(first.start)}, ${time(first.start)}`}</span></Link>
  if (id === 'live') return <>{liveCard}<div className="float two" aria-hidden><CalendarDays size={30} className="fico" /><span><b>Added to your timetable</b>Reminder 15 minutes before</span></div></>
  if (id === 'tests') return <><div className="float one" aria-hidden><Ring value={83} size={58}>5/6</Ring><span><b>{next ? course(next.course)?.title ?? 'Weekly test' : 'Weekly test'}</b>Score 83%, answers explained</span></div>
    {next && <div className="float two" aria-hidden><ClipboardCheck size={30} className="fico" /><span><b>Week {next.week}: {next.title}</b>Opens {day(next.opens)}</span></div>}</>
  if (id === 'certs') return <><div className="float one" aria-hidden><Award size={34} className="fico gold" /><span><b>Certificate of completion</b>ID SFS649126, verified</span></div><div className="float two" aria-hidden><Ring value={100} size={58}>100%</Ring><span><b>Every lesson done</b>Certificate ready</span></div></>
  return <>{liveCard}<div className="float two" aria-hidden><Ring value={83} size={58}>5/6</Ring><span><b>Class 10 maths</b>Test marked</span></div></>
}

export function HomePage() {
  const { published, live, user, s, pct, course, depts } = useStore()
  const [cat, setCat] = useState('all'), [ans, setAns] = useState(null), [tour, setTour] = useState(TOUR[0])
  const top = [...published].filter((c) => cat === 'all' || c.cat === cat).sort((a, b) => b.learners - a.learners).slice(0, 4)
  const soon = live.filter((l) => liveStatus(l) !== 'ended'), classes = soon.filter((l) => !l.offline), inPerson = soon.filter((l) => l.offline), first = classes[0]
  const teachers = s.users.filter((u) => u.role === 'teacher' && u.status === 'active' && published.some((c) => c.teacher === u.id)).slice(0, 5)
  const tq = SAMPLE_Q
  const going = user?.role === 'student' ? Object.keys(s.learn[user.id] ?? {}).filter((id) => course(id) && pct(id) < 100) : []
  const pick = (ids) => ids.map(course).filter(Boolean)
  // A different stack of covers for each slide: the most popular courses first, then others
  const popular = [...published].sort((a, b) => b.learners - a.learners)
  const fixed = pick(['mechanics-jee', 'data-structures', 'maths-class-10'])
  const decks = SLIDES.map((_, i) => { const d = i === 0 && fixed.length === 3 ? fixed : [0, 1, 2].map((k) => popular[(i * 3 + k) % Math.max(1, popular.length)]).filter(Boolean); return [...new Set(d)] })
  const facts = [[published.length, 'courses'], [published.reduce((a, c) => a + allLessons(c).length, 0), 'lessons'], [classes.length, 'live classes'], [s.tests.filter((t) => t.published).length, 'weekly tests']]
  return (
    <>
      <HeroSlider facts={facts} first={first} decks={decks} />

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
