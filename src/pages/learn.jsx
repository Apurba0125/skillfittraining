import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Circle, Download, Flag, Hand, Lock, Pause, Play, Printer, Send, SkipForward } from 'lucide-react'
import { day, hours, isUrl, liveStatus, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { isOpen, scoreTest } from '../data/tests'
import { fileSize, useFileUrl } from '../files'
import { BRAND } from '../data/seed'
import { Mark } from '../components/BrandMark'
import { Badge, Btn, Empty, Field, Head, IconBtn, Meter, Modal, Stat, Tabs } from '../components/ui'
import { Portrait } from '../components/decor'
import { EnrolBox, NotFound } from './public'
import { dayName, Question } from '../components/bits'

// YouTube and Vimeo links play in their own player; other links must lead to a video file
export const embedUrl = (u) => {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m)\./, '')
    const yt = h === 'youtu.be' ? x.pathname.slice(1) : h === 'youtube.com' || h === 'youtube-nocookie.com' ? x.searchParams.get('v') ?? x.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]+)/)?.[1] : null
    if (yt && /^[\w-]{6,}$/.test(yt)) return `https://www.youtube-nocookie.com/embed/${yt}`
    const vm = h === 'vimeo.com' ? x.pathname.match(/^\/(\d+)/)?.[1] : h === 'player.vimeo.com' ? x.pathname.match(/^\/video\/(\d+)/)?.[1] : null
    if (vm) return `https://player.vimeo.com/video/${vm}`
  } catch { /* not a link */ }
  return null
}

const mmss = (n) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, '0')}`

function Player({ lesson, onEnd }) {
  const len = lesson.min * 60
  const [t, setT] = useState(0), [on, setOn] = useState(false), [speed, setSpeed] = useState(1)
  const end = useRef(onEnd); end.current = onEnd
  useEffect(() => { if (!on) return; const i = setInterval(() => setT((x) => Math.min(len, x + speed / 4)), 250); return () => clearInterval(i) }, [on, speed, len])
  useEffect(() => { if (t >= len && on) { setOn(false); end.current() } }, [t, len, on])
  const up = useFileUrl(lesson.videoFile)
  if (up.url) return <div className="stage"><video src={up.url} controls controlsList="nodownload" onEnded={() => onEnd()} /></div>
  if (embedUrl(lesson.video)) return <div className="stage"><iframe src={embedUrl(lesson.video)} title={lesson.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" /></div>
  if (isUrl(lesson.video)) return <div className="stage"><video src={lesson.video} controls onEnded={() => onEnd()} /></div>
  return <div className="stage"><div className="board"><p>{on ? 'Playing' : t > 0 ? 'Paused' : `${lesson.min} minutes`}</p><h2>{lesson.title}</h2><p className="small">No video is attached to this lesson yet</p></div>
    <div className="ctrl"><IconBtn label={on ? 'Pause' : 'Play'} icon={on ? Pause : Play} onClick={() => { if (t >= len) setT(0); setOn(!on) }} /><span>{mmss(t)}</span><input type="range" aria-label="Position in lesson" min="0" max={len} value={t} onChange={(e) => setT(Number(e.target.value))} /><span>{mmss(len)}</span><select aria-label="Playback speed" value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>{[1, 1.25, 1.5, 2].map((x) => <option key={x} value={x}>{x}×</option>)}</select></div></div>
}

export function LearnPage() {
  const { id } = useParams(), [sp, setSp] = useSearchParams()
  const { course, mine, act, pct, s, user, person } = useStore()
  const c = course(id), e = mine(id), [tab, setTab] = useState('lesson'), [ask, setAsk] = useState('')
  if (!c) return <NotFound what="course" />
  const all = allLessons(c), lid = sp.get('lesson') ?? e?.last, l = all.find((x) => x.id === lid) ?? all[0]
  if (!l) return <NotFound what="lesson" />
  const boss = user && (user.role === 'admin' || user.id === c.teacher)
  const open = () => e || boss
  const go = (x) => { setSp({ lesson: x.id }); act.openLesson(id, x.id); window.scrollTo({ top: 0 }) }
  const next = all[all.indexOf(l) + 1], done = e?.done.includes(l.id), finish = () => { if (e && !done) { act.setDone(id, l.id, true); act.toast('Lesson completed') } }
  const doubts = s.doubts.filter((d) => d.course === id && d.uid === user?.id)
  return <div className="study"><main className="stack l">
    <div className="row between"><Link to={e ? '/student/courses' : `/courses/${id}`} className="row tight"><ArrowLeft size={18} aria-hidden />{e ? 'My courses' : 'Course page'}</Link><span className="mute">{c.title}</span></div>
    {open(l) ? <Player key={l.id} lesson={l} onEnd={finish} /> : <div className="stage"><div className="board"><Lock size={34} aria-hidden /><h2>{l.title}</h2><p>Buy this course to open the lessons.</p><div style={{ width: 260 }}><EnrolBox c={c} /></div></div></div>}
    <div className="row between"><div><h1 style={{ fontSize: 28 }}>{l.title}</h1><p className="mute">{l.min} minutes, lesson {all.indexOf(l) + 1} of {all.length}</p></div>
      <div className="row">{e && <Btn kind={done ? 'soft' : 'line'} icon={done ? CheckCircle2 : Circle} aria-pressed={done} onClick={() => (done ? act.setDone(id, l.id, false) : finish())}>{done ? 'Completed' : 'Mark as complete'}</Btn>}{next && <Btn icon={SkipForward} onClick={() => { finish(); go(next) }}>{e && !done ? 'Complete and continue' : 'Next lesson'}</Btn>}{e?.cert && pct(id) === 100 && <Btn kind="line" to={`/certificate/${id}`}>Certificate</Btn>}</div></div>
    {e ? <div><Tabs label="Lesson tools" value={tab} onChange={setTab} tabs={[{ id: 'lesson', name: 'Lesson notes' }, { id: 'notes', name: 'My notes' }, { id: 'doubts', name: `Doubts (${doubts.length})` }]} />
      {tab === 'lesson' ? <LessonNotes l={l} teacher={person(c.teacher)?.name} /> : tab === 'notes' ? <Field label={`Notes for “${l.title}”`} hint="Saved as you type. Only you can see them."><textarea style={{ minHeight: 150 }} value={e.notes[l.id] ?? ''} onChange={(x) => act.setNote(id, l.id, x.target.value)} /></Field>
        : <div className="stack l"><form className="stack" onSubmit={async (x) => { x.preventDefault(); if (!ask.trim()) return; const r = await act.askDoubt(id, l.id, ask.trim()); if (r.error) return; setAsk(''); act.toast('Doubt sent to your teacher') }}><Field label={`Ask ${person(c.teacher)?.name}`} hint="Say what you tried and where you got stuck."><textarea value={ask} onChange={(x) => setAsk(x.target.value)} /></Field><div><Btn type="submit" disabled={!ask.trim()}>Send doubt</Btn></div></form><DoubtList items={doubts} /></div>}</div>
      : boss ? <div className="stack l"><p className="card">You are viewing this course as staff. Progress and personal notes are kept only for students.</p><LessonNotes l={l} teacher={person(c.teacher)?.name} /></div> : null}
  </main>
    <aside aria-label="Course content"><div className="stack s" style={{ padding: '0 11px' }}><h3>Course content</h3>{e && <><Meter value={pct(id)} /><span className="small">{pct(id)}% complete</span></>}</div>
      <div className="toc">{c.modules.map((m) => <div key={m.id}><h4>{m.title}</h4>{m.lessons.map((x) => { const ok = e?.done.includes(x.id), I = ok ? CheckCircle2 : open(x) ? Circle : Lock; return <button key={x.id} type="button" aria-current={x.id === l.id ? 'true' : undefined} onClick={() => go(x)}><I size={18} className={ok ? 'ok' : ''} aria-hidden /><span className="grow">{x.title}{ok && <span className="sr"> (completed)</span>}</span><span className="mute small">{x.min} min</span></button> })}</div>)}</div></aside></div>
}

function LessonNotes({ l, teacher }) {
  const f = useFileUrl(l.notesFile)
  if (!l.notes && !l.notesFile) return <p className="mute">{teacher} has not added notes to this lesson.</p>
  return <div className="card stack">{l.notes && <p style={{ whiteSpace: 'pre-line', color: 'var(--ink)' }}>{l.notes}</p>}
    {f.url && <div><a className="btn line sm" href={f.url} download={l.notesFile.name} target="_blank" rel="noreferrer"><Download size={18} aria-hidden />Download {l.notesFile.name}{l.notesFile.size ? ` (${fileSize(l.notesFile.size)})` : ''}</a></div>}</div>
}

export function DoubtList({ items, showCourse }) {
  const { course, person } = useStore()
  return <div className="stack">{items.map((d) => { const c = course(d.course); return <article key={d.id} className="card stack"><div className="row between"><span className="mute small">{showCourse && `${c?.title}, `}{allLessons(c).find((l) => l.id === d.lesson)?.title}, {day(d.at)}</span>{d.answer ? <Badge tone="ok">Answered</Badge> : <Badge tone="gold">Waiting</Badge>}</div><p className="strong">{d.text}</p>{d.answer && <div className="stack s" style={{ background: 'var(--blue-wash)', borderRadius: 12, padding: '14px 18px' }}><span className="small">{person(c.teacher)?.name}</span><p style={{ color: 'var(--ink)' }}>{d.answer}</p></div>}</article> })}</div>
}

export function LiveRoom() {
  const { id } = useParams(), { live, course, person, user, mine, act, reminders } = useStore(), l = live.find((x) => x.id === id)
  const [chat, setChat] = useState([]), [msg, setMsg] = useState(''), [hand, setHand] = useState(false), [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 15000); return () => clearInterval(i) }, [])
  if (!l) return <NotFound what="live class" />
  const c = course(l.course), t = person(l.teacher), st = liveStatus(l), host = user?.id === l.teacher, allowed = host || user?.role === 'admin' || l.open || mine(l.course)
  const info = <div className="stack s"><div className="row">{st === 'live' ? <Badge tone="red"><span className="dot" />Live now</Badge> : <Badge tone="blue">{st === 'ended' ? 'Ended' : `${dayName(l.start)}, ${time(l.start)}`}</Badge>}</div><h1>{l.title}</h1><p className="mute">{t?.name}, <Link to={`/courses/${c.id}`}>{c.title}</Link>, {hours(l.min)}</p></div>
  if (st !== 'live' || !allowed) return <div className="wrap page"><div className="stack l" style={{ maxWidth: 680 }}>{info}{!allowed ? <div className="card stack"><p>This class is for students of {c.title}.</p><div style={{ maxWidth: 280 }}><EnrolBox c={c} /></div></div> : st === 'ended' ? <Btn to="/live">See upcoming classes</Btn> : <div className="card row between"><p>The room opens at {time(l.start)}.</p>{user.role === 'student' && <Btn kind="line" onClick={() => act.toggleReminder(id)}>{reminders.includes(id) ? 'Remove from timetable' : 'Add to timetable'}</Btn>}</div>}</div></div>
  return <div className="wrap page stack l">{info}<div className="room"><div className="stack"><div className="stage"><div className="board"><Portrait id={t.id} size={130} /><h2>{t.name}</h2>{isUrl(l.link) ? <Btn kind="white" onClick={() => window.open(l.link, '_blank', 'noopener')}>Open class video</Btn> : <p className="small">Demo room: the video appears here once a streaming service is connected</p>}</div><div className="ctrl" style={{ justifyContent: 'center' }}>{!host && user.role === 'student' && <Btn size="sm" kind={hand ? 'white' : 'soft'} icon={Hand} aria-pressed={hand} onClick={() => setHand(!hand)}>{hand ? 'Lower hand' : 'Raise hand'}</Btn>}<Btn size="sm" kind="red" to={user.role === 'teacher' ? '/teach/live' : '/live'}>Leave class</Btn></div></div>{hand && <p role="status">Your hand is raised.</p>}</div>
    <div className="card chat"><h3>Class chat</h3><ul aria-live="polite">{chat.length ? chat.map((m) => <li key={m.id}><span className="strong">{user.name}</span> <span className="mute small">{time(m.at)}</span><p>{m.text}</p></li>) : <li className="mute">Ask the first question.</li>}</ul><form className="row" style={{ flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); if (!msg.trim()) return; setChat((x) => [...x, { id: x.length, at: new Date(), text: msg.trim() }]); setMsg('') }}><div className="field grow"><input aria-label="Message" placeholder="Write a message" value={msg} onChange={(e) => setMsg(e.target.value)} /></div><IconBtn type="submit" label="Send message" icon={Send} /></form></div></div></div>
}

export function TestPage() {
  const { id } = useParams(), { act, user, test, mine, course, attemptOf, s } = useStore(), t = test(id), go = useNavigate()
  const key = `test-${id}-${user?.id}`
  // The server records when the test was started, so the clock keeps running across refreshes and devices
  const [run, setRun] = useState(() => {
    const begun = s.started?.[id]
    if (!begun || !t) return null
    let saved = null; try { saved = JSON.parse(sessionStorage.getItem(key)) } catch { /* none */ }
    return { i: 0, ans: Array(t.questions.length).fill(null), flag: [], ...saved, start: Date.parse(begun) }
  })
  const begin = async () => { const r = await act.startTest(id); if (r.started) setRun({ start: Date.parse(r.started), i: 0, ans: Array(t.questions.length).fill(null), flag: [] }) }
  const [left, setLeft] = useState(0), [sure, setSure] = useState(false), sent = useRef(false)
  useEffect(() => { try { run ? sessionStorage.setItem(key, JSON.stringify(run)) : sessionStorage.removeItem(key) } catch { /* storage blocked: the test still works */ } }, [run, key])
  const submit = async () => {
    if (sent.current || !run) return; sent.current = true
    const a = await act.saveAttempt({ test: id, answers: run.ans })
    if (a.error) { sent.current = false; setSure(false); return }
    try { sessionStorage.removeItem(key) } catch { /* ignore */ }
    go(`/results/${a.id}`, { replace: true })
  }
  const sub = useRef(submit); sub.current = submit
  useEffect(() => { if (!run) return; const f = () => { const x = Math.max(0, Math.round((run.start + t.min * 60000 - Date.now()) / 1000)); setLeft(x); if (!x) sub.current() }; f(); const i = setInterval(f, 500); return () => clearInterval(i) }, [run?.start]) // eslint-disable-line
  if (!t || !t.published || (course(t.course)?.status !== 'published' && !mine(t.course))) return <NotFound what="test" />
  const n = t.questions.length, c = course(t.course), done = attemptOf(id)
  const head = <div className="stack s"><p className="mute">Week {t.week}, <Link to={`/courses/${c.id}`}>{c.title}</Link></p><h1>{t.title}</h1></div>
  if (!run && (done || !mine(t.course) || !isOpen(t))) return <div className="wrap page"><div className="stack l" style={{ maxWidth: 660 }}>{head}
    {done ? <div className="card stack s"><p>You took this test on {day(done.at)}. Each weekly test can be taken once.</p><div><Btn to={`/results/${done.id}`}>See your answers</Btn></div></div>
      : !mine(t.course) ? <div className="card stack"><p>This weekly test is for students of {c.title}.</p><div style={{ maxWidth: 280 }}><EnrolBox c={c} /></div></div>
      : <div className="card"><p>This test opens on {day(t.opens)}.</p></div>}<div><Btn kind="line" to="/student/tests">All weekly tests</Btn></div></div></div>
  if (!run) return <div className="wrap page"><div className="stack l" style={{ maxWidth: 660 }}>{head}<div className="stats"><Stat value={n} label="questions" /><Stat value={`${t.min} min`} label="time limit" /><Stat value={n * t.right} label="total marks" /></div><div className="stack"><h3>Before you start</h3><ul className="stack s"><li>You can take this test once. The timer starts at once and does not pause if you leave the page.</li><li>A correct answer earns {t.right}. {t.wrong ? `A wrong answer loses ${Math.abs(t.wrong)}.` : 'Wrong answers lose nothing.'} Skipped questions score 0.</li><li>You can change answers and flag questions until you submit.</li><li>The test submits itself when time runs out.</li></ul></div><div className="row"><Btn onClick={begin}>Start test</Btn><Btn kind="line" to="/student/tests">Back to weekly tests</Btn></div></div></div>
  const q = t.questions[run.i], at = (i) => setRun((r) => ({ ...r, i })), pick = (v) => setRun((r) => ({ ...r, ans: r.ans.map((a, i) => (i === r.i ? v : a)) })), blank = run.ans.filter((a) => a == null).length
  return <div className="wrap page"><div className="quiz"><section className="stack l"><div><p className="mute">Question {run.i + 1} of {n}</p><h1 style={{ fontSize: 28, marginTop: 6 }}>{q.q}</h1></div><Question q={q} picked={run.ans[run.i]} onPick={pick} />
    <div className="row between"><div className="row"><Btn kind="line" disabled={run.i === 0} onClick={() => at(run.i - 1)}>Previous</Btn>{run.i < n - 1 ? <Btn onClick={() => at(run.i + 1)}>Next</Btn> : <Btn onClick={() => setSure(true)}>Submit test</Btn>}</div><div className="row"><button type="button" className="link" disabled={run.ans[run.i] == null} onClick={() => pick(null)}>Clear answer</button><Btn kind="line" size="sm" icon={Flag} aria-pressed={run.flag.includes(run.i)} onClick={() => setRun((r) => ({ ...r, flag: r.flag.includes(r.i) ? r.flag.filter((x) => x !== r.i) : [...r.flag, r.i] }))}>{run.flag.includes(run.i) ? 'Remove flag' : 'Flag for later'}</Btn></div></div></section>
    <aside className="card stack"><div><p className="mute">Time left</p><p className={`clock ${left < 60 ? 'low' : ''}`} role="timer">{mmss(left)}</p></div><div className="palette">{t.questions.map((_, i) => <button key={i} type="button" className={run.flag.includes(i) ? 'flag' : run.ans[i] != null ? 'done' : ''} aria-current={i === run.i ? 'true' : undefined} aria-label={`Question ${i + 1}${run.flag.includes(i) ? ', flagged' : ''}${run.ans[i] != null ? ', answered' : ', not answered'}`} onClick={() => at(i)}>{i + 1}</button>)}</div><p className="small mute">Green: answered. Yellow: flagged.</p><Btn wide onClick={() => setSure(true)}>Submit test</Btn></aside></div>
    <Modal open={sure} onClose={() => setSure(false)} title="Submit this test?"><p>{blank ? `${blank} of ${n} questions have no answer. ` : 'You have answered every question. '}You cannot change answers after submitting, and the test cannot be taken again.</p><div className="row"><Btn onClick={submit}>Submit test</Btn><Btn kind="line" onClick={() => setSure(false)}>Keep working</Btn></div></Modal></div>
}

export function ResultPage() {
  const { id } = useParams(), { s, user, test, course } = useStore(), a = s.attempts.find((x) => x.id === id && x.uid === user?.id), t = a && test(a.test)
  if (!t) return <NotFound what="result" />
  const r = scoreTest(t, a.answers), c = course(t.course)
  return <div className="wrap page stack" style={{ gap: 40, maxWidth: 900 }}><div className="stack"><p className="mute">Week {t.week}, {c?.title}, taken {day(a.at)}</p><h1>{t.title}: you scored {String(r.score).replace('-', '−')} out of {r.max}</h1><Meter value={r.pct} label="Score" /></div><div className="stats"><Stat value={r.right} label="correct" /><Stat value={r.wrong} label="wrong" /><Stat value={r.skipped} label="skipped" /><Stat value={mmss(a.used)} label="time used" /></div><div className="row"><Btn to="/student/tests">All weekly tests</Btn><Btn kind="line" to={`/learn/${t.course}`}>Back to the course</Btn></div>
    <section><Head title="Answers explained" /><div className="stack">{t.questions.map((q, i) => <article key={i} className="card stack"><div className="row between" style={{ alignItems: 'start' }}><h3 className="grow">{i + 1}. {q.q}</h3>{a.answers[i] == null ? <Badge>Skipped</Badge> : a.answers[i] === q.a ? <Badge tone="ok">Correct</Badge> : <Badge tone="red">Wrong</Badge>}</div><Question q={q} picked={a.answers[i]} show />{q.why && <p><span className="strong">Why: </span>{q.why}</p>}</article>)}</div></section></div>
}

export function CertificatePage() {
  const { id } = useParams(), { course, mine, user, person } = useStore(), c = course(id), e = mine(id)
  if (!c || !e?.cert) return <div className="wrap page"><Empty level="h1" title="No certificate yet" text="Complete every lesson in the course to earn it.">{c && <Btn to={`/learn/${id}`}>Continue course</Btn>}</Empty></div>
  return <div className="wrap page stack l center" style={{ textAlign: 'left' }}><div className="row between no-print" style={{ width: '100%', maxWidth: 940 }}><h1>Your certificate</h1><div className="row"><Btn icon={Printer} onClick={() => window.print()}>Print or save as PDF</Btn><Btn kind="line" to={`/verify?id=${e.cert}`}>Verify</Btn></div></div>
    <style>{'@media print{@page{size:A4 landscape;margin:8mm}}'}</style><div className="cert"><div><div><h2>Certificate of completion</h2><p className="cert-brand"><Mark />{BRAND.name} Academy</p></div><div><p>This certifies that</p><p className="who">{user.name}</p><p style={{ marginTop: '2cqw' }}>has completed every lesson of</p><p className="what">{c.title}</p></div><footer><span><b>{person(c.teacher)?.name}</b>Teacher</span><span><b>{day(e.completedAt)}</b>Date completed</span><span><b>{e.cert}</b>Certificate ID</span></footer></div></div></div>
}
