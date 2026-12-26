import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Award, BookOpen, CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Pause, Play, Search } from 'lucide-react'
import { day, liveStatus, time, useStore } from '../store'
import { Btn } from './ui'
import { dayName } from './bits'
import { Portrait, Ring } from './decor'
import { Plane } from './Plane'
import { Scene } from './HeroArt'

// One slide for each part of learning here. The search and the numbers stay in place. `gold` ends the title in gold italics.
const SLIDES = [
  { id: 'courses', icon: BookOpen, kicker: 'Courses', title: 'Good teachers,', gold: 'at your own pace', lead: 'Courses, live classes and weekly tests for school, entrance exams, university and work. Pay once, keep the course and start learning.', to: '/courses', cta: 'Browse courses' },
  { id: 'live', icon: CalendarDays, kicker: 'Live classes', title: 'Ask your teacher,', gold: 'live', lead: 'Join scheduled classes with the teacher of your course, add them to your timetable and ask questions as you go.', to: '/live', cta: 'See this week’s classes' },
  { id: 'tests', icon: ClipboardCheck, kicker: 'Weekly tests', title: 'A test every week,', gold: 'marked at once', lead: 'Short timed tests set by your teacher. See your score straight away, with the reason each answer is right.', to: '/tests', cta: 'How weekly tests work' },
  { id: 'certs', icon: Award, kicker: 'Certificates', title: 'Finish it,', gold: 'get certified', lead: 'Complete every lesson to receive a certificate with your name and an ID that anyone can verify online.', to: '/verify', cta: 'Verify a certificate' },
]
const SLIDE_MS = 7000, LEAVE_MS = 900 // the styles use the same times
const calm = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// Gold dust: left %, size, seconds to rise, seconds already risen
const DUST = [[8, 3, 17, 2], [19, 2, 21, 11], [31, 4, 19, 6], [44, 2, 24, 17], [53, 3, 16, 9], [62, 5, 22, 3], [70, 2, 18, 13], [77, 3, 25, 20], [84, 4, 20, 8], [90, 2, 17, 5], [96, 3, 23, 15]]

const Title = ({ title, gold }) => {
  const plain = title.split(' ')
  return [...plain, ...gold.split(' ')].map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className={`w ${i >= plain.length ? 'gold' : ''}`}><span style={{ '--i': i }}>{w}</span></span></Fragment>)
}

export function HeroSlider({ facts, courses, first }) {
  const go = useNavigate(), [q, setQ] = useState('')
  const [{ n, prev, turn }, setAt] = useState({ n: 0, prev: null, turn: 0 })
  const [playing, setPlaying] = useState(() => !calm()), [held, setHeld] = useState(false), [hidden, setHidden] = useState(false), [told, setTold] = useState(false)
  const touch = useRef(null)
  const moving = playing && !held && !hidden
  const move = (to) => setAt((a) => { const i = (to(a.n) + SLIDES.length) % SLIDES.length; return i === a.n ? a : { n: i, prev: a.n, turn: a.turn + 1 } })
  // Moves on by itself, also under the mouse. Waits while someone types in the search or uses the keyboard here, and when the tab is hidden
  useEffect(() => {
    if (!moving) return
    const t = setTimeout(() => move((x) => x + 1), SLIDE_MS)
    return () => clearTimeout(t)
  }, [moving, turn])
  useEffect(() => { // the slide that left is taken away once it has faded
    const t = setTimeout(() => setAt((a) => (a.prev === null ? a : { ...a, prev: null })), LEAVE_MS)
    return () => clearTimeout(t)
  }, [turn])
  useEffect(() => { const f = () => setHidden(document.hidden); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [])
  const show = (i) => { move(() => i); setTold(true) }
  // The picture leans a little towards the pointer
  const lean = (e) => {
    if (e.pointerType !== 'mouse' || calm()) return
    const el = e.currentTarget, r = el.getBoundingClientRect()
    el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3)); el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3))
  }
  const rest = (e) => { e.currentTarget.style.setProperty('--mx', 0); e.currentTarget.style.setProperty('--my', 0) }
  const scenes = prev === null ? [[n, turn]] : [[prev, turn - 1], [n, turn]]
  return (
    <section className={`hero slider ${moving ? 'moving' : ''}`} aria-roledescription="carousel" aria-label="What you can do here"
      onPointerMove={lean} onPointerLeave={rest}
      onFocus={(e) => setHeld(e.target.matches(':focus-visible'))} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setHeld(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - (touch.current ?? 0); if (Math.abs(dx) > 50) show(n + (dx < 0 ? 1 : -1)); touch.current = null }}>
      <div className="aura" aria-hidden>{SLIDES.map((x, i) => <i key={x.id} className={`${x.id} ${i === n ? 'on' : ''}`} />)}</div>
      <div className="dust" aria-hidden>{DUST.map(([x, size, secs, gone]) => <i key={x} style={{ left: `${x}%`, width: size, height: size, animationDuration: `${secs}s`, animationDelay: `-${gone}s` }} />)}</div>
      <div className="wrap">
        <Plane />
        <div className="stack l">
          {/* Every slide's text sits in the same place, so the block is as tall as the longest and nothing below jumps */}
          <div className="slide-stack" aria-live={told ? 'polite' : 'off'}>{SLIDES.map((x, i) => { const on = i === n, H = on ? 'h1' : 'p'; return (
            <div key={x.id} className={`slide-copy ${on ? 'on' : i === prev ? 'off' : ''}`} aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}: ${x.kicker}`} aria-hidden={!on} inert={!on}>
              <p className="kicker"><x.icon size={18} aria-hidden />{x.kicker}</p>
              <H className="t"><Title title={x.title} gold={x.gold} /></H>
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
        <div className="scenes">
          <svg className="orbit" viewBox="0 0 600 600" aria-hidden><circle cx="300" cy="300" r="296" /><g className="turn"><circle cx="300" cy="300" r="246" strokeDasharray="2 11" /><circle className="bead" cx="546" cy="300" r="6" /></g><g className="turn back"><circle cx="300" cy="300" r="188" /><circle className="bead s" cx="112" cy="300" r="4" /></g></svg>
          {scenes.map(([i, key]) => { const x = SLIDES[i]; return (
            <div key={key} className={`scene ${x.id} ${i === n ? '' : 'out'}`} inert={i !== n}>
              <Scene id={x.id} courses={courses} />
              <div className="floats"><Floats id={x.id} first={first} /></div>
            </div>) })}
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
