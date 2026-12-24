import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronDown, FileText, Plus, Trash2, Video } from 'lucide-react'
import { day, isUrl, liveStatus, newId, time, useStore } from '../store'
import { allLessons, COVER_COLORS, LANGS, LEVELS } from '../data/courses'
import { isOpen, scoreTest } from '../data/tests'
import { MAX_COVER_MB, MAX_MB, MAX_NOTES_MB, measureVideo, saveFile } from '../files'
import { Avatar, Badge, Btn, Chips, Empty, Field, Head, IconBtn, Modal, Options, Stat } from '../components/ui'
import { Cover, MOTIFS } from '../components/Cover'
import { Attached, Picture } from '../components/Picture'
import { dayName, LiveRow, useForm } from '../components/bits'
import { NotFound } from './public'
import { VideoBadge } from './videos'

const STATUS = { draft: ['', 'Draft'], review: ['gold', 'In review'], published: ['ok', 'Published'], unpublished: ['red', 'Unpublished'] }
const Status = ({ v }) => <Badge tone={STATUS[v][0]}>{STATUS[v][1]}</Badge>

/* ---------------- Teacher (administrators use the same editors for every course) ---------------- */
const useOwn = () => {
  const { s, user, live } = useStore(), admin = user.role === 'admin'
  const courses = admin ? s.courses : s.courses.filter((c) => c.teacher === user.id), ids = courses.map((c) => c.id)
  return { admin, courses, ids, live: live.filter((l) => (admin || l.teacher === user.id) && liveStatus(l) !== 'ended'), doubts: s.doubts.filter((d) => ids.includes(d.course)), tests: s.tests.filter((t) => ids.includes(t.course)) }
}
// Where the editors live: /teach for teachers, /admin for administrators
export const useBase = () => (useStore().user?.role === 'admin' ? '/admin' : '/teach')

export function TeachHome() {
  const { user } = useStore(), o = useOwn(), wait = o.doubts.filter((d) => !d.answer)
  return <div className="stack" style={{ gap: 44 }}><Head level="h1" title={`Hello, ${user.name.split(' ')[0]}`}><Btn icon={Plus} to="/teach/courses/new">New course</Btn><Btn kind="line" icon={Plus} to="/teach/tests/new">New weekly test</Btn></Head>
    <div className="stats"><Stat value={o.courses.filter((c) => c.status === 'published').length} label="published courses" /><Stat value={o.courses.reduce((a, c) => a + c.learners, 0).toLocaleString('en-IN')} label="enrolled learners" /><Stat value={wait.length} label="doubts waiting" /><Stat value={o.tests.filter((t) => t.published).length} label="weekly tests" /></div>
    <section><Head title="Doubts waiting"><Btn size="sm" kind="line" to="/teach/doubts">All doubts</Btn></Head>{wait.length ? <div className="card divide">{wait.slice(0, 3).map((d) => <DoubtItem key={d.id} d={d} brief />)}</div> : <p>Nothing is waiting for an answer.</p>}</section>
    <section><Head title="Your next classes"><Btn size="sm" kind="line" to="/teach/live">Schedule a class</Btn></Head>{o.live.length ? <div className="card divide">{o.live.slice(0, 3).map((l) => <div key={l.id}><p className="small mute">{dayName(l.start)}</p><LiveRow l={l} /></div>)}</div> : <p>No classes scheduled.</p>}</section></div>
}
export function TeachCourses() {
  const { act } = useStore(), { courses, tests } = useOwn(), [del, setDel] = useState(null)
  return <div><Head level="h1" title="My courses"><Btn icon={Plus} to="/teach/courses/new">New course</Btn></Head>{courses.length ? <div className="divide">{courses.map((c) => <div key={c.id} className="mini"><Cover course={c} /><div className="stack s"><div className="row"><h3>{c.title || 'Untitled course'}</h3><Status v={c.status} /></div><p className="mute small">{allLessons(c).length} lessons, {tests.filter((t) => t.course === c.id).length} weekly tests, {c.learners.toLocaleString('en-IN')} learners</p>{c.note && <p className="small"><span className="strong">Admin note: </span>{c.note}</p>}</div><div className="row"><Btn size="sm" kind="line" to={`/teach/courses/${c.id}`}>Edit</Btn><Btn size="sm" kind="soft" to={`/courses/${c.id}`}>View</Btn>{c.status === 'draft' && <IconBtn label="Delete draft" icon={Trash2} onClick={() => setDel(c)} />}</div></div>)}</div> : <Empty title="Create your first course" text="Add modules and lessons with videos and notes, then send it for review."><Btn to="/teach/courses/new">New course</Btn></Empty>}
    <Modal open={!!del} onClose={() => setDel(null)} title="Delete this draft?"><p>“{del?.title || 'Untitled course'}”, its lessons, uploaded files and weekly tests will be removed. This cannot be undone.</p><div className="row"><Btn kind="red" onClick={async () => { const r = await act.removeDraft(del.id); setDel(null); if (!r.error) act.toast('Draft deleted') }}>Delete draft</Btn><Btn kind="line" onClick={() => setDel(null)}>Keep it</Btn></div></Modal></div>
}

const blankQ = () => ({ k: newId('q'), q: '', o: ['', '', '', ''], a: 0, why: '' })
const newQuiz = () => ({ marks: 1, pass: 1, questions: [blankQ()] })

// One question with four options, for weekly tests and module quizzes
function QuestionEdit({ q, i, n, set, shift, remove, err, disabled }) {
  return <fieldset className="card stack qedit" disabled={disabled} aria-label={`Question ${i + 1}`}><div className="row between"><h3>Question {i + 1}</h3><div className="row tight"><IconBtn label={`Move question ${i + 1} up`} icon={ArrowUp} disabled={i === 0} onClick={() => shift(-1)} /><IconBtn label={`Move question ${i + 1} down`} icon={ArrowDown} disabled={i === n - 1} onClick={() => shift(1)} /><IconBtn label={`Remove question ${i + 1}`} icon={Trash2} disabled={n === 1} onClick={remove} /></div></div>
    {err && <p className="err" role="alert">{err}</p>}
    <Field label="Question"><textarea style={{ minHeight: 76 }} value={q.q} onChange={(e) => set({ q: e.target.value })} /></Field>
    <div className="stack s" role="group" aria-label={`Options for question ${i + 1}`}><span className="small mute">Options. Select the right answer with the circle.</span>{q.o.map((v, j) => <div key={j} className="row tight opt-edit"><input type="radio" name={`right-${q.k}`} aria-label={`Option ${'ABCD'[j]} is right`} checked={q.a === j} onChange={() => set({ a: j })} /><span className="strong" aria-hidden>{'ABCD'[j]}</span><div className="field grow"><input aria-label={`Question ${i + 1} option ${'ABCD'[j]}`} value={v} onChange={(e) => set({ o: q.o.map((x, m) => (m === j ? e.target.value : x)) })} /></div></div>)}</div>
    <Field label="Explanation (optional)"><input value={q.why} onChange={(e) => set({ why: e.target.value })} /></Field></fieldset>
}

// The quiz at the end of a module, with the marks a student needs to go on
function QuizFields({ quiz, set, n }) {
  if (!quiz) return <div className="hint-box row between"><span className="small">Module {n} has no quiz. Every new module needs one: students must pass it to open the next module.</span><Btn size="sm" kind="line" icon={Plus} onClick={() => set(newQuiz())}>Add a quiz</Btn></div>
  const qs = quiz.questions, total = qs.length * (Number(quiz.marks) || 0), put = (questions) => set({ ...quiz, questions })
  return <details className="acc quiz-edit"><summary><span>Module {n} quiz <span className="small mute">{qs.length} {qs.length === 1 ? 'question' : 'questions'}, {quiz.pass || 0} of {total} marks to pass</span></span><ChevronDown size={20} aria-hidden /></summary><div className="stack">
    <p className="small mute">Students take this after completing every lesson of the module. They must reach the pass marks to open the next module, and can try again until they do.</p>
    <div className="pair"><Field label="Marks for each right answer"><input type="number" min="0.25" step="0.25" value={quiz.marks} onChange={(e) => set({ ...quiz, marks: e.target.value })} /></Field><Field label="Marks needed to pass" hint={`Out of ${total}`} error={Number(quiz.pass) > total ? `The total is only ${total}.` : ''}><input type="number" min="0.25" max={total} step="0.25" value={quiz.pass} onChange={(e) => set({ ...quiz, pass: e.target.value })} /></Field></div>
    {qs.map((q, i) => <QuestionEdit key={q.k} q={q} i={i} n={qs.length} set={(d) => put(qs.map((x, j) => (j === i ? { ...x, ...d } : x)))} shift={(d) => put(move(qs, i, d))} remove={() => put(qs.filter((_, j) => j !== i))} />)}
    <div><Btn size="sm" kind="soft" icon={Plus} onClick={() => put([...qs, blankQ()])}>Add question</Btn></div></div></details>
}

const blankLesson = () => ({ id: newId('l'), title: '', min: 10, video: '', videoFile: null, notes: '', notesFile: null })
const blank = (uid, cat) => ({ id: newId('c-'), isNew: true, title: '', cat, motif: 'ledger', color: COVER_COLORS[6], image: null, teacher: uid, level: 'Beginner', lang: 'English', rating: 0, ratings: 0, learners: 0, price: 0, status: 'draft', blurb: '', outcomes: [], needs: ['No prior study needed'], modules: [{ id: newId('m'), title: 'Module 1', lessons: [blankLesson()], quiz: newQuiz() }] })
const withKeys = (c) => { c.modules.forEach((m) => m.quiz?.questions.forEach((q) => { q.k = newId('q') })); return c }
const move = (a, i, d) => { const b = [...a], j = i + d; if (j < 0 || j >= b.length) return a; [b[i], b[j]] = [b[j], b[i]]; return b }

// The course's own cover picture, shown instead of the colour and drawing
const CoverPicture = ({ image, set }) => <Picture kind="cover" label="Cover picture" image={image} set={set}
  hint={`Your own picture instead of the drawing: PNG, JPG or WebP, up to ${MAX_COVER_MB} MB. Wide pictures (16:10, such as 1600 × 1000) fit best.`}
  note="Shown instead of the colour and drawing. Remove it to use them again." />

function LessonFields({ l, n, set }) {
  const [busy, setBusy] = useState(''), [sent, setSent] = useState(0), [err, setErr] = useState({})
  const pick = (k) => async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    const video = k === 'videoFile', mb = video ? MAX_MB : MAX_NOTES_MB
    const bad = file.size > mb * 1e6 ? `Choose a file under ${mb} MB.` : video && !file.type.startsWith('video/') ? 'Choose a video file, such as MP4 or WebM.' : ''
    setErr((p) => ({ ...p, [k]: bad })); if (bad) return
    setBusy(k)
    setSent(0)
    const [r, seconds] = await Promise.all([saveFile(file, video ? 'video' : 'notes', setSent), video ? measureVideo(file) : null])
    setBusy('')
    if (r.error) return setErr((p) => ({ ...p, [k]: r.error }))
    set({ [k]: { upload: r.upload, name: r.name, size: r.size, url: r.url }, ...(video ? { video: '', videoSeconds: seconds, ...(seconds ? { min: Math.max(1, Math.ceil(seconds / 60)) } : {}) } : {}) })
  }
  return <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))' }}>
    <div className="stack s">{l.videoFile ? <div className="field"><span className="label">Lesson {n} video</span><Attached icon={Video} file={l.videoFile} onRemove={() => set({ videoFile: null })} /></div>
      : <Field label={`Lesson ${n} video`} error={err.videoFile} hint={busy === 'videoFile' ? `Uploading ${sent}%. Keep this page open` : `MP4 or WebM, up to ${MAX_MB} MB`}><input type="file" accept="video/*" disabled={!!busy} onChange={pick('videoFile')} /></Field>}
      {l.videoStatus && <span className="row tight"><VideoBadge l={l} />{l.videoStatus === 'rejected' && <span className="small">{l.videoNote}</span>}</span>}</div>
    <div className="stack s"><Field label={`Lesson ${n} notes`} hint="Shown under the video"><textarea style={{ minHeight: 76 }} value={l.notes} onChange={(e) => set({ notes: e.target.value })} /></Field>
      {l.notesFile ? <Attached icon={FileText} file={l.notesFile} onRemove={() => set({ notesFile: null })} />
        : <Field label="Notes file (optional)" error={err.notesFile} hint={busy === 'notesFile' ? `Uploading ${sent}%` : `PDF, slides, document or image, up to ${MAX_NOTES_MB} MB; students can download it`}><input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,image/*" disabled={!!busy} onChange={pick('notesFile')} /></Field>}</div>
  </div>
}

export function CourseEditor() {
  const { id } = useParams(), { s, course, user, act, depts } = useStore(), go = useNavigate(), old = course(id), base = useBase(), admin = user.role === 'admin'
  const teachers = s.users.filter((u) => u.role === 'teacher' && (u.status === 'active' || u.id === old?.teacher))
  const [c, setC] = useState(() => (old ? withKeys(structuredClone(old)) : blank(admin ? teachers[0]?.id ?? '' : user.id, depts[0]?.id ?? ''))), [busy, setBusy] = useState(false), [err, setErr] = useState({}), [out, setOut] = useState(c.outcomes.join('\n')), [need, setNeed] = useState(c.needs.join('\n'))
  if (id && (!old || (old.teacher !== user.id && !admin))) return <NotFound what="course" />
  if (admin && !teachers.length) return <Empty level="h1" title="Add a teacher first" text="Every course belongs to a teacher."><Btn to="/admin/users?add=teacher">Add a teacher</Btn></Empty>
  const f = (k) => ({ value: c[k], onChange: (e) => setC((p) => ({ ...p, [k]: e.target.value })) })
  const mod = (mi, fn) => setC((p) => ({ ...p, modules: p.modules.map((m, i) => (i === mi ? fn(m) : m)) }))
  const les = (mi, li, d) => mod(mi, (m) => ({ ...m, lessons: m.lessons.map((l, i) => (i === li ? { ...l, ...d } : l)) }))
  const lines = (t) => [...new Set(t.split('\n').map((x) => x.trim()).filter(Boolean))]
  const save = async (send) => {
    const next = { ...c, title: c.title.trim(), outcomes: lines(out), needs: lines(need) }, x = {}
    if (next.title.length < 4) x.title = 'Enter a title of at least 4 characters.'
    if (admin && !(Number(next.price) >= 0 && String(next.price).trim() !== '')) x.price = 'Enter a price in rupees. Use 0 for a free course.'
    if (send || c.status === 'published') {
      if (next.blurb.trim().length < 20) x.blurb = 'Describe the course in at least 20 characters.'
      if (!next.outcomes.length) x.out = 'Add at least one thing students will learn.'
      if (!allLessons(next).length || next.modules.some((m) => !m.title.trim()) || allLessons(next).some((l) => !l.title.trim() || !(l.min > 0))) x.mods = 'Every module needs a name, and every lesson needs a title and a length above 0.'
    }
    setErr(x); if (Object.keys(x).length) { act.toast('Some details need fixing'); return }
    setBusy(true); const r = await act.saveCourse(next, send); setBusy(false)
    if (r.error) { setErr({ [['title', 'blurb', 'out', 'cat', 'price', 'teacher'].includes(r.field) ? r.field : 'mods']: r.error }); act.toast('Some details need fixing'); return }
    act.toast(send ? 'Sent for review' : 'Course saved'); go(`${base}/courses`)
  }
  return <div className="stack l"><Head level="h1" title={old ? 'Edit course' : 'New course'}><Status v={c.status} /></Head>
    <div className="split" style={{ gridTemplateColumns: undefined }}><div className="stack"><Field label="Title" error={err.title}><input maxLength={70} {...f('title')} /></Field><Field label="Short description" error={err.blurb} hint="One or two sentences, shown on the course page"><textarea {...f('blurb')} /></Field>
      <div className="pair"><Field label="Department" error={err.cat}><select {...f('cat')}><Options list={depts} /></select></Field><Field label="Level"><select {...f('level')}><Options list={LEVELS} /></select></Field><Field label="Language"><select {...f('lang')}><Options list={LANGS} /></select></Field></div>
      {admin && <div className="pair"><Field label="Teacher" error={err.teacher}><select {...f('teacher')}><Options list={teachers.map((t) => ({ id: t.id, name: t.name }))} /></select></Field><Field label="Price (₹)" error={err.price} hint="0 makes the course free"><input type="number" min="0" step="1" {...f('price')} /></Field><Field label="Status" hint="Only published courses are in the catalogue"><select {...f('status')}><Options list={Object.entries(STATUS).map(([k, v]) => ({ id: k, name: v[1] }))} /></select></Field></div>}
      <Field label="What students will learn" error={err.out} hint="One per line"><textarea value={out} onChange={(e) => setOut(e.target.value)} /></Field><Field label="What they need before starting" hint="One per line"><textarea style={{ minHeight: 76 }} value={need} onChange={(e) => setNeed(e.target.value)} /></Field></div>
      <div className="stack"><h3>Cover</h3><Cover course={c} /><CoverPicture image={c.image} set={(image) => setC((p) => ({ ...p, image }))} />{!c.image && <><div className="chips" role="group" aria-label="Cover colour">{COVER_COLORS.map((x) => <button key={x} type="button" aria-label={`Colour ${x}`} aria-pressed={c.color === x} onClick={() => setC((p) => ({ ...p, color: x }))} style={{ width: 40, height: 40, borderRadius: 10, border: c.color === x ? '3px solid var(--ink)' : '1px solid var(--line)', background: x }} />)}</div><Field label="Drawing"><select {...f('motif')}><Options list={Object.keys(MOTIFS).map((k) => ({ id: k, name: k[0].toUpperCase() + k.slice(1) }))} /></select></Field></>}</div></div>
    <section className="stack"><Head title="Modules and lessons" text={`Upload a video for each lesson, add notes, and end each module with a quiz.${admin ? '' : ' An administrator approves each video before students see it, and sets the price.'}`} />
      <p className="hint-box small">Uploaded videos and notes are stored on the server when you save the course. Keep this page open until each upload shows its file name.</p>
      {err.mods && <p className="err" role="alert">{err.mods}</p>}
      {c.modules.map((m, mi) => <div key={m.id} className="card stack"><div className="row" style={{ alignItems: 'end' }}><div className="grow"><Field label={`Module ${mi + 1} name`}><input value={m.title} onChange={(e) => mod(mi, (x) => ({ ...x, title: e.target.value }))} /></Field></div><div className="row tight"><IconBtn label="Move module up" icon={ArrowUp} disabled={mi === 0} onClick={() => setC((p) => ({ ...p, modules: move(p.modules, mi, -1) }))} /><IconBtn label="Move module down" icon={ArrowDown} disabled={mi === c.modules.length - 1} onClick={() => setC((p) => ({ ...p, modules: move(p.modules, mi, 1) }))} /><IconBtn label="Remove module" icon={Trash2} disabled={c.modules.length === 1} onClick={() => setC((p) => ({ ...p, modules: p.modules.filter((_, i) => i !== mi) }))} /></div></div>
        <div className="divide">{m.lessons.map((l, li) => <div key={l.id} className="stack s lesson-edit"><div className="row" style={{ alignItems: 'end' }}><div className="grow"><Field label={`Lesson ${li + 1} title`}><input value={l.title} onChange={(e) => les(mi, li, { title: e.target.value })} /></Field></div><div style={{ width: 110 }}><Field label="Minutes"><input type="number" min="1" value={l.min} onChange={(e) => les(mi, li, { min: Number(e.target.value) })} /></Field></div><div className="row tight"><IconBtn label="Move lesson up" icon={ArrowUp} disabled={li === 0} onClick={() => mod(mi, (x) => ({ ...x, lessons: move(x.lessons, li, -1) }))} /><IconBtn label="Move lesson down" icon={ArrowDown} disabled={li === m.lessons.length - 1} onClick={() => mod(mi, (x) => ({ ...x, lessons: move(x.lessons, li, 1) }))} /><IconBtn label="Remove lesson" icon={Trash2} onClick={() => mod(mi, (x) => ({ ...x, lessons: x.lessons.filter((_, i) => i !== li) }))} /></div></div>
          <LessonFields l={l} n={li + 1} set={(d) => les(mi, li, d)} /></div>)}</div>
        <div><Btn size="sm" kind="soft" icon={Plus} onClick={() => mod(mi, (x) => ({ ...x, lessons: [...x.lessons, blankLesson()] }))}>Add lesson</Btn></div>
        <QuizFields quiz={m.quiz} n={mi + 1} set={(quiz) => mod(mi, (x) => ({ ...x, quiz }))} /></div>)}
      <div><Btn kind="line" icon={Plus} onClick={() => setC((p) => ({ ...p, modules: [...p.modules, { id: newId('m'), title: `Module ${p.modules.length + 1}`, lessons: [blankLesson()], quiz: newQuiz() }] }))}>Add module</Btn></div></section>
    <div className="row">{admin ? <Btn disabled={busy} onClick={() => save(false)}>{old ? 'Save changes' : 'Create course'}</Btn> : c.status === 'published' ? <Btn disabled={busy} onClick={() => save(false)}>Save changes</Btn> : c.status === 'review' ? <Btn disabled={busy} onClick={() => save(true)}>Save and keep in review</Btn> : <><Btn disabled={busy} onClick={() => save(true)}>Send for review</Btn><Btn kind="line" disabled={busy} onClick={() => save(false)}>Save {c.status === 'draft' ? 'draft' : 'changes'}</Btn></>}<Btn kind="line" to={`${base}/courses`}>Cancel</Btn></div></div>
}

/* ---------------- Weekly tests ---------------- */
const testState = (t) => (!t.published ? ['', 'Draft'] : isOpen(t) ? ['ok', 'Open'] : ['gold', 'Scheduled'])
const pctOf = (t, a) => Math.max(0, scoreTest(t, a.answers).pct)

export function TeachTests() {
  const { s, course, person, act } = useStore(), o = useOwn(), base = useBase(), [res, setRes] = useState(null), [del, setDel] = useState(null), [k, setK] = useState('all'), [retake, setRetake] = useState(null)
  const takes = (t) => s.attempts.filter((a) => a.test === t.id)
  const list = o.tests.filter((t) => k === 'all' || t.course === k).sort((a, b) => a.course.localeCompare(b.course) || a.week - b.week)
  return <div className="stack l"><Head level="h1" title="Weekly tests" text={o.admin ? 'Every weekly test on the platform. Write, schedule, publish or take a test back, see results and allow a retake.' : 'Set a test for each week of your course. Students enrolled in it are told when you publish one, and each student takes it once.'}>{o.courses.length > 0 && <Btn icon={Plus} to={`${base}/tests/new`}>New weekly test</Btn>}</Head>
    {o.courses.length > 1 && (o.admin ? <div style={{ maxWidth: 360 }}><Field label="Course"><select value={k} onChange={(e) => setK(e.target.value)}><Options list={[{ id: 'all', name: 'All courses' }, ...o.courses.map((c) => ({ id: c.id, name: c.title || 'Untitled course' }))]} /></select></Field></div> : <Chips value={k} onChange={setK} list={[{ id: 'all', name: 'All courses' }, ...o.courses.map((c) => ({ id: c.id, name: c.title || 'Untitled course' }))]} />)}
    {list.length ? <div className="tbl"><table><thead><tr><th>Test</th><th>Course</th><th>Opens</th><th>Status</th><th className="num">Taken</th><th className="num">Average</th><th /></tr></thead><tbody>{list.map((t) => { const a = takes(t), [tone, name] = testState(t); return <tr key={t.id}><td><span className="strong">{t.title}</span><br /><span className="small mute">Week {t.week}, {t.questions.length} questions, {t.min} min</span></td><td>{course(t.course)?.title}</td><td style={{ whiteSpace: 'nowrap' }}>{day(t.opens)}</td><td><Badge tone={tone}>{name}</Badge></td><td className="num">{a.length}</td><td className="num">{a.length ? `${Math.round(a.reduce((x, y) => x + pctOf(t, y), 0) / a.length)}%` : '–'}</td><td><div className="row tight" style={{ flexWrap: 'nowrap' }}><Btn size="sm" kind="line" to={`${base}/tests/${t.id}`}>Edit</Btn>{a.length > 0 && <Btn size="sm" kind="soft" onClick={() => setRes(t)}>Results</Btn>}{o.admin && t.published && <Btn size="sm" kind="soft" onClick={async () => { const r = await act.publishTest(t.id, false); if (!r.error) act.toast('Test taken back to draft') }}>Unpublish</Btn>}<IconBtn label={`Delete ${t.title}`} icon={Trash2} onClick={() => setDel(t)} /></div></td></tr> })}</tbody></table></div>
      : <Empty title={o.courses.length ? 'No weekly tests yet' : 'Create a course first'} text={o.courses.length ? 'Add questions with four options each. You choose the week, the opening date and the marks.' : 'Weekly tests belong to a course.'}>{o.courses.length ? <Btn to={`${base}/tests/new`}>New weekly test</Btn> : <Btn to={`${base}/courses/new`}>New course</Btn>}</Empty>}
    <Modal open={!!res} onClose={() => setRes(null)} title={`Results: ${res?.title ?? ''}`}>{res && <div className="tbl"><table><thead><tr><th>Student</th><th>Taken</th><th className="num">Right</th><th className="num">Score</th>{o.admin && <th />}</tr></thead><tbody>{takes(res).map((a) => { const r = scoreTest(res, a.answers); return <tr key={a.id}><td className="strong">{person(a.uid)?.name ?? 'Former student'}</td><td style={{ whiteSpace: 'nowrap' }}>{day(a.at)}</td><td className="num">{r.right} of {res.questions.length}</td><td className="num">{r.score}/{r.max} ({pctOf(res, a)}%)</td>{o.admin && <td><button type="button" className="link" onClick={() => setRetake(a)}>Allow a retake</button></td>}</tr> })}</tbody></table></div>}</Modal>
    <Modal open={!!retake} onClose={() => setRetake(null)} title="Allow a retake?"><p>{person(retake?.uid)?.name ?? 'The student'}’s result will be deleted so they can take “{res?.title}” again. They are told by a notification.</p><div className="row"><Btn kind="red" onClick={async () => { const r = await act.removeAttempt(retake.id); setRetake(null); if (!r.error) { act.toast('Result deleted. The student can take the test again.'); if (takes(res).length <= 1) setRes(null) } }}>Delete the result</Btn><Btn kind="line" onClick={() => setRetake(null)}>Keep it</Btn></div></Modal>
    <Modal open={!!del} onClose={() => setDel(null)} title="Delete this weekly test?"><p>“{del?.title}” {del && takes(del).length ? `and the ${takes(del).length} result${takes(del).length > 1 ? 's' : ''} students have for it ` : ''}will be removed. This cannot be undone.</p><div className="row"><Btn kind="red" onClick={async () => { const r = await act.removeTest(del.id); setDel(null); if (!r.error) act.toast('Test deleted') }}>Delete test</Btn><Btn kind="line" onClick={() => setDel(null)}>Keep it</Btn></div></Modal></div>
}

const pad = (n) => String(n).padStart(2, '0')
const dateInput = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
const tomorrow = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); return d.toISOString() }

export function TestEditor() {
  const { id } = useParams(), { s, test, act } = useStore(), go = useNavigate(), o = useOwn(), base = useBase(), old = test(id)
  const weekFor = (cid) => Math.max(0, ...s.tests.filter((t) => t.course === cid).map((t) => t.week)) + 1
  const [t, setT] = useState(() => (old ? { ...structuredClone(old), questions: old.questions.map((q) => ({ ...q, k: newId('q') })) } : { id: newId('t'), isNew: true, title: '', course: o.courses[0]?.id ?? '', week: weekFor(o.courses[0]?.id), opens: tomorrow(), min: 10, right: 1, wrong: 0, published: false, questions: [blankQ()] }))
  const [opens, setOpens] = useState(dateInput(t.opens)), [err, setErr] = useState({})
  if (id && (!old || !o.ids.includes(old.course))) return <NotFound what="test" />
  if (!o.courses.length) return <Empty level="h1" title="Create a course first" text="Weekly tests belong to a course."><Btn to={`${base}/courses/new`}>New course</Btn></Empty>
  const taken = !!old && s.attempts.some((a) => a.test === old.id)
  const f = (k, num) => ({ value: t[k], onChange: (e) => setT((p) => ({ ...p, [k]: num ? e.target.value === '' ? '' : Number(e.target.value) : e.target.value })) })
  const setQ = (i, d) => setT((p) => ({ ...p, questions: p.questions.map((q, j) => (j === i ? { ...q, ...d } : q)) }))
  const save = async (pub) => {
    const qs = t.questions.map(({ k, ...q }) => ({ ...q, q: q.q.trim(), o: q.o.map((x) => x.trim()), why: q.why.trim() }))
    const next = { ...t, title: t.title.trim(), opens, published: pub, questions: qs }, x = {}
    if (next.title.length < 4) x.title = 'Enter a title of at least 4 characters.'
    if (!o.ids.includes(next.course)) x.course = o.admin ? 'Choose a course.' : 'Choose one of your courses.'
    if (!(Number.isInteger(next.week) && next.week >= 1 && next.week <= 52)) x.week = 'Use a week from 1 to 52.'
    if (!opens || Number.isNaN(new Date(`${opens}T00:00`).getTime())) x.opens = 'Choose the day the test opens.'
    if (!(Number.isInteger(next.min) && next.min >= 1 && next.min <= 180)) x.min = 'Use 1 to 180 minutes.'
    if (!(next.right > 0 && next.right <= 100)) x.right = 'Give more than 0 marks for a right answer.'
    if (!(next.wrong <= 0 && next.wrong >= -next.right)) x.wrong = 'Use 0, or a negative mark no larger than the mark for a right answer.'
    if (pub) {
      if (!qs.length) x.qs = 'Add at least one question.'
      qs.forEach((q, i) => { if (!q.q || q.o.some((v) => !v)) x[`q${i}`] = 'Write the question and all four options.'; else if (new Set(q.o.map((v) => v.toLowerCase())).size < 4) x[`q${i}`] = 'The four options must be different.' })
    }
    setErr(x); if (Object.keys(x).length) { act.toast('Some details need fixing'); return }
    const r = await act.saveTest(next)
    if (r.error) { setErr({ [r.field ?? 'title']: r.error }); act.toast('Some details need fixing'); return }
    act.toast(pub ? (old?.published ? 'Test saved' : 'Test published to students') : 'Draft saved'); go(`${base}/tests`)
  }
  const [tone, name] = testState(t)
  return <div className="stack l"><Head level="h1" title={old ? 'Edit weekly test' : 'New weekly test'}><Badge tone={tone}>{name}</Badge></Head>
    <div className="card stack"><Field label="Title" error={err.title}><input maxLength={70} placeholder="For example: Motion in one dimension" {...f('title')} /></Field>
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}><Field label="Course" error={err.course}><select value={t.course} disabled={taken} onChange={(e) => setT((p) => ({ ...p, course: e.target.value, week: old ? p.week : weekFor(e.target.value) }))}><Options list={o.courses.map((c) => ({ id: c.id, name: c.title || 'Untitled course' }))} /></select></Field><Field label="Week" error={err.week}><input type="number" min="1" max="52" {...f('week', true)} /></Field><Field label="Opens on" error={err.opens} hint="Students can take it from this day"><input type="date" value={opens} onChange={(e) => setOpens(e.target.value)} /></Field></div>
      <div className="pair" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))' }}><Field label="Time allowed, in minutes" error={err.min}><input type="number" min="1" max="180" disabled={taken} {...f('min', true)} /></Field><Field label="Marks for a right answer" error={err.right}><input type="number" min="0.5" step="0.5" disabled={taken} {...f('right', true)} /></Field><Field label="Marks for a wrong answer" error={err.wrong} hint="0, or negative marking such as -1"><input type="number" max="0" step="0.25" disabled={taken} {...f('wrong', true)} /></Field></div>
      {taken && <p className="hint-box small">Students have already taken this test, so its questions, time and marks are locked to keep their scores fair. You can still change the title, week and opening day.</p>}</div>
    <section className="stack"><Head title={`Questions (${t.questions.length})`} text="Write each question with four options and choose the right one. The explanation is shown to students with their result." />{err.qs && <p className="err" role="alert">{err.qs}</p>}
      {t.questions.map((q, i) => <QuestionEdit key={q.k} q={q} i={i} n={t.questions.length} disabled={taken} err={err[`q${i}`]} set={(d) => setQ(i, d)} shift={(d) => setT((p) => ({ ...p, questions: move(p.questions, i, d) }))} remove={() => setT((p) => ({ ...p, questions: p.questions.filter((_, j) => j !== i) }))} />)}
      {!taken && <div><Btn kind="line" icon={Plus} onClick={() => setT((p) => ({ ...p, questions: [...p.questions, blankQ()] }))}>Add question</Btn></div>}</section>
    <div className="row">{old?.published ? <Btn onClick={() => save(true)}>Save changes</Btn> : <><Btn onClick={() => save(true)}>Publish to students</Btn><Btn kind="line" onClick={() => save(false)}>Save draft</Btn></>}<Btn kind="line" to={`${base}/tests`}>Cancel</Btn></div></div>
}

const localInput = (d) => { const x = new Date(d - new Date(d).getTimezoneOffset() * 60000); return x.toISOString().slice(0, 16) }
// Schedule or cancel classes. Live (online) and offline (in person) classes have the same form, except for where they are held.
export function TeachLive({ offline = false }) {
  const { act } = useStore(), o = useOwn(), list = o.live.filter((l) => l.offline === offline), pub = o.courses.filter((c) => c.status === 'published'), [open, setOpen] = useState(false), [del, setDel] = useState(null), [err, setErr] = useState({})
  const first = () => ({ title: '', course: pub[0]?.id ?? '', start: localInput(Math.ceil(Date.now() / 36e5) * 36e5 + 864e5), min: 60, link: '', city: '', venue: '', open: false })
  const [v, f, set] = useForm(first())
  const save = async (e) => { e.preventDefault(); const x = {}; if (v.title.trim().length < 4) x.title = 'Enter a title of at least 4 characters.'; if (!(new Date(v.start) > new Date())) x.start = 'Choose a time in the future.'; if (!(Number(v.min) >= 10)) x.min = 'Use at least 10 minutes.'; if (v.link && !isUrl(v.link)) x.link = 'The link must start with https://.'; if (offline && v.city.trim().length < 2) x.city = 'Enter the area or city.'; if (offline && v.venue.trim().length < 5) x.venue = 'Enter the full address.'; setErr(x); if (Object.keys(x).length) return; const r = await act.addLive({ ...v, offline, title: v.title.trim(), min: Number(v.min), start: new Date(v.start).toISOString() }); if (r.error) return setErr({ [r.field ?? 'title']: r.error }); act.toast('Class scheduled'); setOpen(false); set(first()) }
  const { person } = useStore()
  return <div><Head level="h1" title={offline ? 'Offline classes' : 'Live classes'} text={o.admin ? `Every upcoming ${offline ? 'in-person' : 'online'} class on the platform. Schedule one for any published course, or cancel one.` : offline ? 'Classes held in person, at an address you give.' : undefined}><Btn icon={Plus} disabled={!pub.length} onClick={() => setOpen(true)}>Schedule a class</Btn></Head>{!pub.length && <p style={{ marginBottom: 20 }}>You need a published course before you can schedule a class.</p>}
    {list.length ? <div className="card divide">{list.map((l) => <div key={l.id} className="stack s"><p className="small mute">{dayName(l.start)}{o.admin && `, ${person(l.teacher)?.name ?? ''}`}</p><LiveRow l={l} /><div><button type="button" className="link red" onClick={() => setDel(l)}>Cancel class</button></div></div>)}</div> : <Empty title="No classes scheduled" text="Students of the course are told when you add one." />}
    <Modal open={open} onClose={() => setOpen(false)} title={offline ? 'Schedule an offline class' : 'Schedule a class'}><form className="stack" onSubmit={save} noValidate><Field label="Title" error={err.title}><input {...f('title')} /></Field><Field label="Course"><select {...f('course')}><Options list={pub.map((c) => ({ id: c.id, name: o.admin ? `${c.title} (${person(c.teacher)?.name ?? ''})` : c.title }))} /></select></Field><div className="pair"><Field label="Date and time" error={err.start}><input type="datetime-local" {...f('start')} /></Field><Field label="Minutes" error={err.min}><input type="number" min="10" {...f('min')} /></Field></div>{offline && <><Field label="Area or city" error={err.city} hint="Everyone can see this"><input maxLength={80} {...f('city')} /></Field><Field label="Full address" error={err.venue} hint="Shown only to students who can attend"><textarea style={{ minHeight: 76 }} maxLength={300} {...f('venue')} /></Field></>}<Field label={offline ? 'Map link (optional)' : 'Video link (optional)'} error={err.link} hint={offline ? 'Google Maps. Without one, the map searches for the address' : 'Zoom, Google Meet or any stream'}><input type="url" placeholder="https://" {...f('link')} /></Field><label className="check"><input type="checkbox" checked={v.open} onChange={(e) => set((p) => ({ ...p, open: e.target.checked }))} />Open to all students</label><Btn type="submit">Schedule class</Btn></form></Modal>
    <Modal open={!!del} onClose={() => setDel(null)} title="Cancel this class?"><p>Students of the course will be told that “{del?.title}” is cancelled.</p><div className="row"><Btn kind="red" onClick={async () => { const r = await act.cancelLive(del); setDel(null); if (!r.error) act.toast('Class cancelled') }}>Cancel class</Btn><Btn kind="line" onClick={() => setDel(null)}>Keep it</Btn></div></Modal></div>
}
function DoubtItem({ d, brief }) {
  const { person, course, act } = useStore(), base = useBase(), [t, setT] = useState(''), c = course(d.course)
  return <article className="stack s"><p className="small mute row tight"><Avatar name={person(d.uid)?.name} photo={person(d.uid)?.photo} /><span>{person(d.uid)?.name}, {c.title}, {allLessons(c).find((l) => l.id === d.lesson)?.title}, {day(d.at)}</span></p><p className="strong">{d.text}</p>{d.answer ? <p>{d.answer}</p> : brief ? <div><Link to={`${base}/doubts`}>Answer</Link></div> : <form className="stack s" onSubmit={async (e) => { e.preventDefault(); const r = await act.answerDoubt(d.id, t.trim()); if (!r.error) act.toast('Answer sent') }}><Field label="Your answer"><textarea value={t} onChange={(e) => setT(e.target.value)} /></Field><div><Btn size="sm" type="submit" disabled={!t.trim()}>Send answer</Btn></div></form>}</article>
}
export function TeachDoubts() { const { doubts, admin } = useOwn(), [k, setK] = useState('wait'), list = doubts.filter((d) => (k === 'wait') === !d.answer); return <div><Head level="h1" title="Doubts" text={admin ? 'Questions from students in every course. Teachers usually answer their own; you can answer any of them.' : undefined} /><div style={{ marginBottom: 24 }}><Chips value={k} onChange={setK} list={[{ id: 'wait', name: 'Waiting' }, { id: 'done', name: 'Answered' }]} /></div>{list.length ? <div className="stack">{list.map((d) => <div className="card" key={d.id}><DoubtItem d={d} /></div>)}</div> : <Empty title={k === 'wait' ? 'Nothing is waiting' : 'No answers yet'} text="Questions from your students appear here." />}</div> }
