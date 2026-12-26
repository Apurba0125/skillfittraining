import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Circle, ClipboardCheck, Download, Flag, Hand, Lock, MapPin, Printer, Send, SkipForward } from 'lucide-react'
import { day, hours, isUrl, liveStatus, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { isOpen, scoreTest } from '../data/tests'
import { fileSize, useFileUrl } from '../files'
import { BRAND } from '../data/seed'
import { Badge, Btn, Empty, Field, Head, IconBtn, Meter, Modal, Stat, Tabs } from '../components/ui'
import { Portrait } from '../components/decor'
import { A4, download, drawCertificate, toDocx, toPdf, toPng } from '../certificate'
import { ModuleQuiz } from '../components/ModuleQuiz'
import { mmss, WatchedPlayer } from '../components/Player'
import { EnrolBox, NotFound } from './public'
import { dayName, Question } from '../components/bits'

const whyLocked = (steps, i) => { const m = steps[i]?.m, before = steps.slice(0, i).reverse().find((x) => x.m !== m && x.quiz); return before ? `Pass the quiz of “${before.m.title}” to open this module.` : 'Finish the module before this one to open it.' }

export function LearnPage() {
  const { id } = useParams(), [sp, setSp] = useSearchParams()
  const { course, mine, act, pct, s, user, person } = useStore()
  const c = course(id), e = mine(id), [tab, setTab] = useState('lesson'), [ask, setAsk] = useState('')
  const boss = user && c && (user.role === 'admin' || user.id === c.teacher)
  // Every lesson and quiz in the order they are taken
  const steps = c ? c.modules.flatMap((m) => [...m.lessons.map((l) => ({ m, l })), ...(m.quiz?.count ? [{ m, quiz: true }] : [])]) : []
  const at = (m) => e?.modules?.[m.id] ?? {}
  const can = (x) => boss || (x.quiz ? at(x.m).ready : !!at(x.m).open)
  const isDone = (x) => (x.quiz ? !!at(x.m).passed : !!e?.done.includes(x.l.id))
  const asked = sp.get('quiz') ? steps.findIndex((x) => x.quiz && x.m.id === sp.get('quiz')) : steps.findIndex((x) => x.l && x.l.id === (sp.get('lesson') ?? e?.last))
  const first = e ? steps.findIndex((x) => can(x) && !isDone(x)) : 0
  // Continue where they were, unless that module is not open
  const i = asked >= 0 && (sp.get('lesson') || sp.get('quiz') || can(steps[asked])) ? asked : Math.max(first, 0)
  const step = steps[i], l = step?.l, seen = l && e?.watched?.[l.id]
  const video = !!l && (l.hasVideo ?? !!(l.video || l.videoFile)), done = !!step && isDone(step)
  // Stay on this lesson when it becomes complete, instead of moving on in the middle of the video
  const chosen = sp.get('lesson') || sp.get('quiz'), start = step && (step.quiz ? `quiz=${step.m.id}` : `lesson=${l.id}`)
  useEffect(() => { if (!chosen && start) { setSp(start, { replace: true }); if (e && l && can(step)) act.openLesson(id, l.id) } }, [chosen, start]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <NotFound what="course" />
  if (!step) return <NotFound what="lesson" />
  const go = (x) => { setSp(x.quiz ? { quiz: x.m.id } : { lesson: x.l.id }); if (x.l && can(x)) act.openLesson(id, x.l.id); window.scrollTo({ top: 0 }) }
  const next = steps[i + 1], after = next && can(next), need = s.watchPercent ?? 80
  const finish = async (then) => { const r = await act.setDone(id, l.id, true); if (r.error) return; act.toast('Lesson completed'); if (then) go(then) }
  const doubts = s.doubts.filter((d) => d.course === id && d.uid === user?.id)
  const lock = (title, text, more) => <div className="stage"><div className="board"><Lock size={34} aria-hidden /><h2>{title}</h2><p>{text}</p>{more}</div></div>
  const plain = e && l && !video && !l.waiting && can(step)  // a lesson to read: the student marks it themselves
  return <div className="study"><main className="stack l">
    <div className="row between"><Link to={e ? '/student/courses' : `/courses/${id}`} className="row tight"><ArrowLeft size={18} aria-hidden />{e ? 'My courses' : 'Course page'}</Link><span className="mute">{c.title}</span></div>
    {step.quiz ? !e && !boss ? lock('Module quiz', 'Buy this course to take the quiz.', <div style={{ width: 260 }}><EnrolBox c={c} /></div>)
      : !can(step) ? lock('Module quiz', at(step.m).open ? 'Complete every lesson in this module to open the quiz.' : whyLocked(steps, i))
        : <ModuleQuiz key={step.m.id} cid={id} m={step.m} step={boss ? null : at(step.m)} next={next ? () => go(next) : null} />
      : <>
        {!e && !boss ? lock(l.title, 'Buy this course to open the lessons.', <div style={{ width: 260 }}><EnrolBox c={c} /></div>) : !can(step) ? lock(l.title, whyLocked(steps, i))
          : <WatchedPlayer key={l.id} cid={id} lesson={l} on={!!e && video} from={seen?.at} onDone={() => act.toast('Lesson completed')}>
            {boss ? <><p>No video in this lesson yet.</p><Btn kind="white" to={user.role === 'admin' ? '/admin/videos' : '/teach/videos'}>Add a video</Btn></> : <p>{l.waiting ? 'The video of this lesson is being checked. It appears here soon.' : 'This lesson has no video. Read the notes below, then mark it as complete.'}</p>}</WatchedPlayer>}
        <div className="row between"><div><h1 style={{ fontSize: 28 }}>{l.title}</h1><p className="mute">{l.min} {l.min === 1 ? 'minute' : 'minutes'}, {step.m.title}</p></div>
          <div className="row">{e && done && <Badge tone="ok">Completed</Badge>}{plain && !done && <Btn kind="line" icon={Circle} onClick={() => finish()}>Mark as complete</Btn>}
            {next && (plain && !done ? <Btn icon={SkipForward} onClick={() => finish(next)}>Complete and continue</Btn> : <Btn icon={SkipForward} disabled={!!e && !after} onClick={() => go(next)}>{next.quiz ? 'Take the module quiz' : 'Next lesson'}</Btn>)}{e?.cert && <Btn kind="line" to={`/certificate/${id}`}>Certificate</Btn>}</div></div>
        {e && video && !done && can(step) && <div className="card stack s"><div className="row between"><span className="strong">Watched {seen?.pct ?? 0}%</span><span className="small mute">{need}% needed</span></div><Meter value={Math.min(100, Math.round(((seen?.pct ?? 0) / need) * 100))} label="Watched, towards the part needed" /><p className="small mute">Watch at least {need}% of this video to complete the lesson. Parts you skip do not count.</p></div>}
        {e && can(step) ? <div><Tabs label="Lesson tools" value={tab} onChange={setTab} tabs={[{ id: 'lesson', name: 'Lesson notes' }, { id: 'notes', name: 'My notes' }, { id: 'doubts', name: `Doubts (${doubts.length})` }]} />
          {tab === 'lesson' ? <LessonNotes l={l} teacher={person(c.teacher)?.name} /> : tab === 'notes' ? <Field label={`Notes for “${l.title}”`} hint="Saved as you type. Only you can see them."><textarea style={{ minHeight: 150 }} value={e.notes[l.id] ?? ''} onChange={(x) => act.setNote(id, l.id, x.target.value)} /></Field>
            : <div className="stack l"><form className="stack" onSubmit={async (x) => { x.preventDefault(); if (!ask.trim()) return; const r = await act.askDoubt(id, l.id, ask.trim()); if (r.error) return; setAsk(''); act.toast('Doubt sent to your teacher') }}><Field label={`Ask ${person(c.teacher)?.name}`} hint="Say what you tried and where you got stuck."><textarea value={ask} onChange={(x) => setAsk(x.target.value)} /></Field><div><Btn type="submit" disabled={!ask.trim()}>Send doubt</Btn></div></form><DoubtList items={doubts} /></div>}</div>
          : boss ? <div className="stack l"><p className="card">You are viewing this course as staff. Progress and personal notes are kept only for students.</p><LessonNotes l={l} teacher={person(c.teacher)?.name} /></div> : null}</>}
  </main>
    <aside aria-label="Course content"><div className="stack s" style={{ padding: '0 11px' }}><h3>Course content</h3>{e && <><Meter value={pct(id)} /><span className="small">{pct(id)}% complete</span></>}</div>
      <div className="toc">{c.modules.map((m) => <div key={m.id}><h4>{m.title}{e && !at(m).open && <span className="small mute"> (locked)</span>}</h4>{steps.map((x, n) => { if (x.m !== m) return null; const ok = isDone(x), I = ok ? CheckCircle2 : !can(x) ? Lock : x.quiz ? ClipboardCheck : Circle
        return <button key={x.quiz ? 'quiz' : x.l.id} type="button" aria-current={n === i ? 'true' : undefined} disabled={!!e && !can(x)} onClick={() => go(x)}><I size={18} className={ok ? 'ok' : ''} aria-hidden /><span className="grow">{x.quiz ? 'Module quiz' : x.l.title}{ok && <span className="sr"> (completed)</span>}</span><span className="mute small">{x.quiz ? `Pass: ${m.quiz.pass}/${m.quiz.count * m.quiz.marks}` : x.l.waiting ? 'Soon' : `${x.l.min} min`}</span></button> })}</div>)}</div></aside></div>
}

function LessonNotes({ l, teacher }) {
  const f = useFileUrl(l.notesFile)
  if (!l.notes && !l.notesFile) return <p className="mute">{teacher} has not added notes to this lesson.</p>
  return <div className="card stack">{l.notes && <p style={{ whiteSpace: 'pre-line', color: 'var(--ink)' }}>{l.notes}</p>}
    {f.url && <div><a className="btn line sm" href={f.url} download={l.notesFile.name} target="_blank" rel="noreferrer"><Download size={18} aria-hidden />Download {l.notesFile.name}{l.notesFile.size ? ` (${fileSize(l.notesFile.size)})` : ''}</a></div>}</div>
}

export function DoubtList({ items, showCourse }) {
  const { course, person } = useStore()
  return <div className="stack">{items.map((d) => { const c = course(d.course); return <article key={d.id} className="card stack"><div className="row between"><span className="mute small">{showCourse && `${c?.title}, `}{allLessons(c).find((l) => l.id === d.lesson)?.title}, {day(d.at)}</span>{d.answer ? <Badge tone="ok">Answered</Badge> : <Badge tone="gold">Waiting</Badge>}</div><p className="strong">{d.text}</p>{d.answer && <div className="stack s" style={{ background: 'var(--brand-wash)', borderRadius: 12, padding: '14px 18px' }}><span className="small">{person(c.teacher)?.name}</span><p style={{ color: 'var(--ink)' }}>{d.answer}</p></div>}</article> })}</div>
}

export function LiveRoom() {
  const { id } = useParams(), { live, course, person, user, mine, act, reminders } = useStore(), l = live.find((x) => x.id === id)
  const [chat, setChat] = useState([]), [msg, setMsg] = useState(''), [hand, setHand] = useState(false), [, tick] = useState(0)
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 15000); return () => clearInterval(i) }, [])
  if (!l) return <NotFound what="class" />
  const c = course(l.course), t = person(l.teacher), st = liveStatus(l), host = user?.id === l.teacher, allowed = host || user?.role === 'admin' || l.open || mine(l.course)
  const info = <div className="stack s"><div className="row">{st === 'live' ? <Badge tone="red"><span className="dot" />{l.offline ? 'Happening now' : 'Live now'}</Badge> : <Badge tone="blue">{st === 'ended' ? 'Ended' : `${dayName(l.start)}, ${time(l.start)}`}</Badge>}</div><h1>{l.title}</h1><p className="mute">{t?.name}, <Link to={`/courses/${c.id}`}>{c.title}</Link>, {hours(l.min)}</p></div>
  if (l.offline && allowed) return <div className="wrap page"><div className="stack l" style={{ maxWidth: 680 }}>{info}
    <div className="card stack"><h2 className="h4">Offline class</h2><dl className="facts-list"><dt>Date</dt><dd>{new Date(l.start).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</dd><dt>Time</dt><dd>{time(l.start)}, for {hours(l.min)}</dd><dt>City</dt><dd>{l.city}</dd><dt>Address</dt><dd>{l.venue}</dd></dl>
      <div className="row"><Btn icon={MapPin} onClick={() => window.open(isUrl(l.link) ? l.link : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${l.venue}, ${l.city}`)}`, '_blank', 'noopener')}>Open map</Btn>{st === 'upcoming' && user.role === 'student' && <Btn kind="line" onClick={() => act.toggleReminder(id)}>{reminders.includes(id) ? 'Remove from timetable' : 'Add to timetable'}</Btn>}</div></div>
    <div><Btn kind="line" to={user.role === 'teacher' ? '/teach/offline' : user.role === 'admin' ? '/admin/offline' : '/offline'}>All offline classes</Btn></div></div></div>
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

const FILES = [['pdf', 'PDF', toPdf], ['png', 'PNG', toPng], ['docx', 'Word', toDocx]]

export function CertificatePage() {
  const { id } = useParams(), { course, mine, user, person, act } = useStore(), c = course(id), e = mine(id), ready = !!(c && e?.cert)
  const [art, setArt] = useState(null), [busy, setBusy] = useState(''), [bad, setBad] = useState(false)
  const teacher = person(c?.teacher)?.name ?? '', title = `Certificate of completion: ${user?.name}, ${c?.title}`
  useEffect(() => {
    if (!ready) return
    let on = true, url
    const date = new Date(e.completedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    drawCertificate({ brand: BRAND.name, student: user.name, course: c.title, teacher, date, id: e.cert, verify: `${location.host}${import.meta.env.BASE_URL}verify` })
      .then(async (canvas) => { const png = await toPng(canvas); if (on) { url = URL.createObjectURL(png); setArt({ canvas, url }) } }).catch(() => on && setBad(true))
    return () => { on = false; if (url) URL.revokeObjectURL(url) }
  }, [ready, user?.name, c?.title, teacher, e?.cert, e?.completedAt])
  if (!ready) return <div className="wrap page"><Empty level="h1" title="No certificate yet" text="Complete every lesson and pass every module quiz to earn it.">{c && <Btn to={`/learn/${id}`}>Continue course</Btn>}</Empty></div>
  const save = async (ext, name, make) => {
    setBusy(ext)
    try { download(await make(art.canvas, title), `${`${BRAND.name} certificate - ${user.name} - ${c.title}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()}.${ext}`); act.toast(`${name} file downloaded`) }
    catch { act.toast('The file could not be made. Try another format.') }
    setBusy('')
  }
  return <div className="wrap page stack l cert-page"><div className="row between no-print"><h1>Your certificate</h1><div className="row"><Btn kind="line" icon={Printer} disabled={!art} onClick={() => window.print()}>Print</Btn><Btn kind="line" to={`/verify?id=${e.cert}`}>Verify</Btn></div></div>
    <div className="card row between no-print"><div><h2 className="h4">Download</h2><p className="small mute">A4 page, ready to print. Choose the file you want.</p></div><div className="row" role="group" aria-label="Download the certificate">{FILES.map(([ext, name, make]) => <Btn key={ext} kind={ext === 'pdf' ? '' : 'soft'} icon={Download} disabled={!art || !!busy} onClick={() => save(ext, name, make)}>{busy === ext ? 'Preparing…' : name}</Btn>)}</div></div>
    <style>{'@media print{@page{size:A4 landscape;margin:0}}'}</style>
    {bad ? <p className="card" role="alert">The certificate could not be drawn in this browser. Open this page in an up-to-date Chrome, Edge, Firefox or Safari.</p>
      : art ? <img className="cert" src={art.url} width={A4.px} height={A4.py} alt={`${title}. Teacher: ${teacher}. Completed ${day(e.completedAt)}. Certificate ID ${e.cert}.`} /> : <div className="cert" role="status"><span className="sr">Preparing your certificate</span></div>}</div>
}
