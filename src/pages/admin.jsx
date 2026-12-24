import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Mail, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { day, rupees, useStore } from '../store'
import { allLessons } from '../data/courses'
import { Avatar, Badge, Btn, Chips, Empty, Field, Head, IconBtn, Meter, Modal, Options, Stat } from '../components/ui'
import { Cover, MOTIFS } from '../components/Cover'
import { Portrait } from '../components/decor'
import { ProfilePhoto } from '../components/Picture'

/* The administrator's pages. Everything on the platform is managed here, inside the website.
   Only super administrators also see a link to the Django admin panel (/manage/). */

const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })
const COURSE = { draft: ['', 'Draft'], review: ['gold', 'In review'], published: ['ok', 'Published'], unpublished: ['red', 'Unpublished'] }
const ORDER = { created: ['', 'Started'], pending: ['gold', 'Waiting for the bank'], paid: ['ok', 'Paid'], failed: ['red', 'Failed'], review: ['red', 'Needs checking'] }
const ROLE = { student: 'Student', teacher: 'Teacher', admin: 'Administrator' }
const has = (text, ...parts) => !text || parts.some((p) => String(p ?? '').toLowerCase().includes(text.toLowerCase()))
const monthStart = () => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d }

function Find({ value, onChange, label }) {
  return <label className="find-in"><Search size={18} aria-hidden /><input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} /></label>
}
// Asks before something that cannot be undone
function Confirm({ open, title, children, yes, onYes, onClose, kind = 'red' }) {
  const [busy, setBusy] = useState(false)
  return <Modal open={open} onClose={onClose} title={title}>{children}<div className="row"><Btn kind={kind} disabled={busy} onClick={async () => { setBusy(true); await onYes(); setBusy(false) }}>{yes}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div></Modal>
}
// A small form state with field errors from the server
function useEdit(first) {
  const [v, setV] = useState(first), [err, setErr] = useState({}), [busy, setBusy] = useState(false)
  const f = (k) => ({ value: v[k] ?? '', onChange: (e) => setV((p) => ({ ...p, [k]: e.target.value })) })
  const run = async (fn, field = 'name') => { setBusy(true); const r = await fn(); setBusy(false); setErr(r.error ? { [r.field ?? field]: r.error } : {}); return r }
  return { v, setV, f, err, busy, run }
}

/* ---------------- Overview ---------------- */
const PAGES = [
  ['departments', 'Departments', 'Add, rename or remove departments and see their courses'],
  ['courses', 'Courses and prices', 'Create, edit, price, publish, return, unpublish or delete any course'],
  ['videos', 'Videos', 'Watch the videos teachers upload, and approve or return them'],
  ['tests', 'Weekly tests', 'Write, schedule and publish tests; see results and allow a retake'],
  ['enrolments', 'Enrolments', 'Enrol a student in a course, see progress, or remove them'],
  ['payments', 'Payments', 'Every payment and its bank status; ask the bank again or resend the email'],
  ['users', 'Users and teachers', 'Add teachers and administrators, edit details, reset passwords, suspend'],
  ['doubts', 'Doubts', 'Answer any student’s question'],
  ['live', 'Live classes', 'Schedule or cancel online classes for any course'],
  ['offline', 'Offline classes', 'Schedule or cancel in-person classes for any course'],
  ['messages', 'Messages', 'Read and close messages from the contact page'],
  ['chat', 'Chat answers', 'Write questions and answers for Disha, the help chat'],
]
export function AdminHome() {
  const { s, act, person, dept, allOrders, enrolments } = useStore()
  const wait = s.courses.filter((c) => c.status === 'review'), check = allOrders.filter((o) => o.status === 'review')
  const paid = allOrders.filter((o) => o.status === 'paid' && o.paidAt && new Date(o.paidAt) >= monthStart())
  const n = (role) => s.users.filter((u) => u.role === role).length
  return <div className="stack" style={{ gap: 44 }}>
    <Head level="h1" title="Overview" text="Manage the whole platform from these pages.">
      <Btn icon={Plus} to="/admin/courses/new">New course</Btn><Btn kind="line" icon={Plus} to="/admin/users?add=teacher">Add a teacher</Btn>
    </Head>
    <div className="stats">
      <Stat value={inr(paid.reduce((a, o) => a + o.amount, 0))} label={`received this month (${paid.length} payment${paid.length === 1 ? '' : 's'})`} />
      <Stat value={n('student')} label="students" /><Stat value={n('teacher')} label="teachers" /><Stat value={s.departments.length} label="departments" />
      <Stat value={s.courses.filter((c) => c.status === 'published').length} label="published courses" /><Stat value={enrolments.length} label="enrolments" />
      <Stat value={s.doubts.filter((d) => !d.answer).length} label="doubts waiting" /><Stat value={s.messages.filter((m) => !m.done).length} label="open messages" />
    </div>
    {check.length > 0 && <section className="card stack s alert-card"><h2 className="h4">{check.length} payment{check.length > 1 ? 's need' : ' needs'} checking</h2><p>The bank reported a payment that did not match the order. Confirm it with the bank before opening the courses.</p><div><Btn size="sm" to="/admin/payments?status=review">See them</Btn></div></section>}
    <section><Head title="Waiting for review">{wait.length > 0 && <Btn size="sm" kind="line" to="/admin/courses?status=review">All courses in review</Btn>}</Head>
      {wait.length ? <div className="card divide">{wait.map((c) => <div key={c.id} className="mini"><Cover course={c} /><div className="stack s"><h3>{c.title}</h3><p className="mute small">{person(c.teacher)?.name}, {dept(c.cat)?.name}, {allLessons(c).length} lessons, {rupees(c.price)}</p></div>
        <div className="row"><Btn size="sm" kind="line" to={`/courses/${c.id}`}>Read it</Btn><Btn size="sm" kind="soft" to={`/admin/courses/${c.id}`}>Edit</Btn><Btn size="sm" onClick={async () => { const r = await act.setCourseStatus(c.id, 'published'); if (!r.error) act.toast(`${c.title} is published`) }}>Publish</Btn></div></div>)}</div>
        : <p>No courses are waiting.</p>}</section>
    <section><Head title="Manage" /><div className="grid">{PAGES.map(([to, name, text]) => <Link key={to} className="card stack s panel-link" to={`/admin/${to}`}><h3>{name}</h3><p className="small mute">{text}</p></Link>)}</div></section>
    {s.adminUrl && <section className="card stack s"><h2 className="h4">Django admin panel</h2><p className="small mute">For super administrators only: the technical panel with every table, file uploads and notifications.</p><div><a className="btn line sm" href={s.adminUrl}>Open the Django admin panel</a></div></section>}
  </div>
}

/* ---------------- Departments ---------------- */
function DeptForm({ d, onClose }) {
  const { act } = useStore(), { v, f, err, busy, run } = useEdit({ name: d.name ?? '', note: d.note ?? '', color: d.color ?? '#3f8fd9', motif: d.motif ?? 'code' })
  const save = async (e) => { e.preventDefault(); const r = await run(() => (d.id ? act.saveDept(d.id, v) : act.addDept(v))); if (!r.error) { act.toast(d.id ? 'Department saved' : 'Department added'); onClose() } }
  return <form className="stack" onSubmit={save} noValidate>
    <Field label="Name" error={err.name}><input maxLength={80} {...f('name')} /></Field>
    <Field label="Short line" hint="Shown under the name, such as “Class 6 to 10”"><input maxLength={160} {...f('note')} /></Field>
    <div className="pair"><Field label="Colour" error={err.color}><input type="color" {...f('color')} /></Field><Field label="Drawing" error={err.motif}><select {...f('motif')}><Options list={Object.keys(MOTIFS).map((k) => ({ id: k, name: k[0].toUpperCase() + k.slice(1) }))} /></select></Field></div>
    <div className="row"><Btn type="submit" disabled={busy}>{d.id ? 'Save department' : 'Add department'}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div>
  </form>
}
export function AdminDepartments() {
  const { s, act } = useStore(), [edit, setEdit] = useState(null), [del, setDel] = useState(null)
  const of = (d) => s.courses.filter((c) => c.cat === d.id)
  return <div className="stack l">
    <Head level="h1" title="Departments" text="Every course belongs to a department. A department can be removed once it has no courses."><Btn icon={Plus} onClick={() => setEdit({})}>Add department</Btn></Head>
    {s.departments.length ? <div className="tbl"><table><thead><tr><th>Department</th><th className="num">Courses</th><th className="num">Published</th><th className="num">Teachers</th><th /></tr></thead><tbody>
      {s.departments.map((d) => { const cs = of(d); return <tr key={d.id}>
        <td><div className="row tight" style={{ flexWrap: 'nowrap' }}><span className="swatch" style={{ background: d.color }} /><span><span className="strong">{d.name}</span><br /><span className="small mute">{d.note}</span></span></div></td>
        <td className="num"><Link to={`/admin/courses?dept=${d.id}`}>{cs.length}</Link></td><td className="num">{cs.filter((c) => c.status === 'published').length}</td>
        <td className="num">{s.users.filter((u) => u.role === 'teacher' && u.department === d.id).length}</td>
        <td><div className="row tight" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}><IconBtn label={`Edit ${d.name}`} icon={Pencil} onClick={() => setEdit(d)} /><IconBtn label={`Delete ${d.name}`} icon={Trash2} onClick={() => setDel(d)} /></div></td>
      </tr> })}
    </tbody></table></div> : <Empty title="No departments yet" text="Add one before creating courses."><Btn onClick={() => setEdit({})}>Add department</Btn></Empty>}
    <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? `Edit ${edit.name}` : 'Add a department'}>{edit && <DeptForm d={edit} onClose={() => setEdit(null)} />}</Modal>
    {del && (of(del).length
      ? <Modal open onClose={() => setDel(null)} title={`${del.name} still has courses`}><p>Move its {of(del).length} course{of(del).length > 1 ? 's' : ''} to another department (edit each course) or delete them first.</p><div className="row"><Btn to={`/admin/courses?dept=${del.id}`}>See its courses</Btn><Btn kind="line" onClick={() => setDel(null)}>Close</Btn></div></Modal>
      : <Confirm open title={`Delete ${del.name}?`} yes="Delete department" onClose={() => setDel(null)} onYes={async () => { const r = await act.removeDept(del.id); setDel(null); if (!r.error) act.toast('Department deleted') }}><p>It has no courses. This cannot be undone.</p></Confirm>)}
  </div>
}

/* ---------------- Courses and prices ---------------- */
function PriceForm({ c, onClose }) {
  const { act } = useStore(), { v, f, err, busy, run } = useEdit({ price: String(c.price ?? 0) })
  const save = async (e) => { e.preventDefault(); const r = await run(() => act.setPrice(c.id, v.price), 'price'); if (!r.error) { act.toast(`Price set to ${rupees(Number(v.price))}`); onClose() } }
  return <form className="stack" onSubmit={save} noValidate><Field label="Price (₹)" error={err.price} hint="0 makes the course free. Students who already paid keep their access."><input type="number" min="0" step="1" autoFocus {...f('price')} /></Field>
    <div className="row"><Btn type="submit" disabled={busy}>Save price</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div></form>
}
function StatusForm({ c, status, onClose }) {
  const { act } = useStore(), [note, setNote] = useState(c.note ?? '')
  const back = status === 'draft'
  return <form className="stack" onSubmit={async (e) => { e.preventDefault(); const r = await act.setCourseStatus(c.id, status, note.trim()); if (!r.error) { act.toast(back ? 'Returned to the teacher' : 'Course unpublished'); onClose() } }}>
    <p>{back ? 'The course goes back to its teacher as a draft so they can change it and send it again.' : 'The course leaves the catalogue. Students already enrolled keep their access.'} The teacher is told, with your note.</p>
    <Field label="Note for the teacher" hint="For example, what to change"><textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    <div className="row"><Btn type="submit" kind={back ? '' : 'red'}>{back ? 'Return to the teacher' : 'Unpublish'}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div></form>
}
export function AdminCourses() {
  const { s, act, person, dept } = useStore(), [q, setQ] = useSearchParams(), [text, setText] = useState('')
  const [price, setPrice] = useState(null), [change, setChange] = useState(null), [del, setDel] = useState(null)
  const status = q.get('status') || 'all', cat = q.get('dept') || 'all'
  const set = (k, v) => setQ((p) => { const n = new URLSearchParams(p); if (v === 'all') n.delete(k); else n.set(k, v); return n }, { replace: true })
  const order = ['review', 'draft', 'published', 'unpublished']
  const list = s.courses.filter((c) => (status === 'all' || c.status === status) && (cat === 'all' || c.cat === cat) && has(text, c.title, person(c.teacher)?.name))
    .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.title.localeCompare(b.title))
  const count = (k) => s.courses.filter((c) => k === 'all' || c.status === k).length
  const publish = async (c) => { const r = await act.setCourseStatus(c.id, 'published'); if (!r.error) act.toast(`${c.title} is published`) }
  return <div className="stack l">
    <Head level="h1" title="Courses and prices" text="Every course on the platform. Create or edit any course, set its price, and publish, return or unpublish it. Teachers are told about each change."><Btn icon={Plus} to="/admin/courses/new">New course</Btn></Head>
    <Chips value={status} onChange={(v) => set('status', v)} list={[['all', 'All'], ...order.map((k) => [k, COURSE[k][1]])].map(([id, name]) => ({ id, name: `${name} (${count(id)})` }))} />
    <div className="admin-tools"><Find value={text} onChange={setText} label="Search by course or teacher" /><select aria-label="Department" value={cat} onChange={(e) => set('dept', e.target.value)}><Options list={[{ id: 'all', name: 'All departments' }, ...s.departments]} /></select></div>
    {list.length ? <div className="tbl"><table><thead><tr><th>Course</th><th className="num">Price</th><th>Status</th><th className="num">Learners</th><th /></tr></thead><tbody>
      {list.map((c) => <tr key={c.id}>
        <td><Link className="strong" to={`/admin/courses/${c.id}`}>{c.title || 'Untitled course'}</Link><br /><span className="small mute">{person(c.teacher)?.name}, {dept(c.cat)?.name}, {allLessons(c).length} lessons</span></td>
        <td className="num"><button type="button" className="link" onClick={() => setPrice(c)} aria-label={`Change the price of ${c.title}, now ${rupees(c.price)}`}>{rupees(c.price)}</button></td>
        <td><Badge tone={COURSE[c.status][0]}>{COURSE[c.status][1]}</Badge>{allLessons(c).some((l) => l.videoStatus === 'pending') && <p className="small"><Link to="/admin/videos">Videos to approve</Link></p>}{c.note && c.status !== 'published' && <p className="small mute" style={{ maxWidth: '28ch' }}>{c.note}</p>}</td>
        <td className="num">{c.learners.toLocaleString('en-IN')}</td>
        <td><div className="row tight" style={{ flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
          {c.status !== 'published' && <Btn size="sm" onClick={() => publish(c)}>Publish</Btn>}
          {c.status === 'review' && <Btn size="sm" kind="line" onClick={() => setChange({ c, status: 'draft' })}>Return</Btn>}
          {c.status === 'published' && <Btn size="sm" kind="line" onClick={() => setChange({ c, status: 'unpublished' })}>Unpublish</Btn>}
          <Btn size="sm" kind="soft" to={`/admin/courses/${c.id}`}>Edit</Btn>
          <IconBtn label={`Delete ${c.title}`} icon={Trash2} onClick={() => setDel(c)} />
        </div></td>
      </tr>)}
    </tbody></table></div> : <Empty title="No courses match" text="Try another status, department or search." />}
    <Modal open={!!price} onClose={() => setPrice(null)} title={`Price of ${price?.title ?? ''}`}>{price && <PriceForm c={price} onClose={() => setPrice(null)} />}</Modal>
    <Modal open={!!change} onClose={() => setChange(null)} title={change?.status === 'draft' ? `Return ${change?.c.title}?` : `Unpublish ${change?.c.title}?`}>{change && <StatusForm {...change} onClose={() => setChange(null)} />}</Modal>
    <Confirm open={!!del} title={`Delete ${del?.title ?? ''}?`} yes="Delete course" onClose={() => setDel(null)} onYes={async () => { const r = await act.removeDraft(del.id); setDel(null); if (!r.error) act.toast('Course deleted') }}>
      <p>Its lessons, uploaded files, weekly tests and results will be removed{del?.learners ? <>, and <span className="strong">{del.learners} enrolled student{del.learners > 1 ? 's' : ''}</span> will lose access</> : ''}. Payment records are kept. This cannot be undone.</p>
      {del?.learners > 0 && <p className="hint-box small">To stop new students without affecting enrolled ones, unpublish the course instead.</p>}
    </Confirm>
  </div>
}

/* ---------------- Enrolments ---------------- */
function EnrolForm({ onClose }) {
  const { s, act } = useStore(), students = s.users.filter((u) => u.role === 'student' && u.status === 'active')
  const { v, f, err, busy, run } = useEdit({ student: '', course: s.courses.find((c) => c.status === 'published')?.id ?? s.courses[0]?.id ?? '' })
  const save = async (e) => { e.preventDefault(); const r = await run(() => act.adminEnrol(v.student.trim(), v.course), 'student'); if (!r.error) { act.toast('Student enrolled and told'); onClose() } }
  return <form className="stack" onSubmit={save} noValidate>
    <Field label="Student" error={err.student} hint="User ID, email or mobile number. Start typing to pick from the list."><input list="students" autoComplete="off" {...f('student')} /></Field>
    <datalist id="students">{students.map((u) => <option key={u.id} value={u.code}>{u.name}, {u.email}</option>)}</datalist>
    <Field label="Course" error={err.course}><select {...f('course')}><Options list={s.courses.map((c) => ({ id: c.id, name: `${c.title}${c.status === 'published' ? '' : ` (${COURSE[c.status][1].toLowerCase()})`}` }))} /></select></Field>
    <p className="small mute">The course opens without a payment. Use this for offline payments, scholarships or corrections.</p>
    <div className="row"><Btn type="submit" disabled={busy}>Enrol student</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div>
  </form>
}
export function AdminEnrolments() {
  const { s, enrolments, person, course, act } = useStore(), [text, setText] = useState(''), [cid, setCid] = useState('all'), [add, setAdd] = useState(false), [del, setDel] = useState(null)
  const list = enrolments.filter((e) => (cid === 'all' || e.course === cid) && has(text, person(e.uid)?.name, person(e.uid)?.code, person(e.uid)?.email, course(e.course)?.title))
  return <div className="stack l">
    <Head level="h1" title="Enrolments" text="Who is enrolled in which course, how far they have got, and how they got access."><Btn icon={Plus} onClick={() => setAdd(true)}>Enrol a student</Btn></Head>
    <div className="admin-tools"><Find value={text} onChange={setText} label="Search by student or course" /><select aria-label="Course" value={cid} onChange={(e) => setCid(e.target.value)}><Options list={[{ id: 'all', name: 'All courses' }, ...s.courses.map((c) => ({ id: c.id, name: c.title }))]} /></select></div>
    <p className="small mute">{list.length} enrolment{list.length === 1 ? '' : 's'}</p>
    {list.length ? <div className="tbl"><table><thead><tr><th>Student</th><th>Course</th><th>Enrolled</th><th style={{ minWidth: 130 }}>Progress</th><th>Access</th><th /></tr></thead><tbody>
      {list.slice(0, 300).map((e) => { const p = person(e.uid); return <tr key={e.id}>
        <td><span className="strong">{p?.name ?? 'Former student'}</span><br /><span className="small mute">{p?.code}</span></td>
        <td>{course(e.course)?.title}</td><td style={{ whiteSpace: 'nowrap' }}>{day(e.at)}</td>
        <td><Meter value={e.progress} label={`Progress of ${p?.name}`} /><span className="small mute">{e.progress}%{e.cert && <><br />Certificate {e.cert}</>}</span></td>
        <td>{e.order ? <Link to={`/admin/payments?order=${e.order}`}>Paid, {e.order}</Link> : <span className="small mute">Added by an administrator, or free</span>}</td>
        <td><IconBtn label={`Remove ${p?.name} from ${course(e.course)?.title}`} icon={Trash2} onClick={() => setDel(e)} /></td>
      </tr> })}
    </tbody></table></div> : <Empty title="No enrolments match" text="Try another course or search." />}
    {list.length > 300 && <p className="small mute">Showing the first 300. Search or choose a course to see others.</p>}
    <Modal open={add} onClose={() => setAdd(false)} title="Enrol a student">{add && <EnrolForm onClose={() => setAdd(false)} />}</Modal>
    <Confirm open={!!del} title="Remove this enrolment?" yes="Remove from course" onClose={() => setDel(null)} onYes={async () => { const r = await act.removeEnrolment(del.id); setDel(null); if (!r.error) act.toast('Enrolment removed') }}>
      <p>{person(del?.uid)?.name} loses access to {course(del?.course)?.title}, with their progress, notes and certificate. They are told. Payment records are kept.</p>
    </Confirm>
  </div>
}

/* ---------------- Payments ---------------- */
function OrderDetails({ o, onClose }) {
  const { act } = useStore(), [busy, setBusy] = useState(false), [sure, setSure] = useState(false)
  const go = (fn, done) => async () => { setBusy(true); const r = await fn(o.number); setBusy(false); if (!r.error) act.toast(done) }
  const rows = [['Status', <Badge key="s" tone={ORDER[o.status][0]}>{ORDER[o.status][1]}</Badge>], ['Amount', inr(o.amount)], ['Courses', o.titles.join(', ') || '–'],
    ['Buyer', `${o.name}, ${o.email}${o.mobile ? `, ${o.mobile}` : ''}`], ['Started', `${day(o.at)}`], ['Paid', o.paidAt ? day(o.paidAt) : '–'],
    ['Paid through', o.gateway === 'free' ? 'Free (no payment)' : o.gateway === 'hdfc' ? 'HDFC Bank' : 'Test gateway'], ['Status from the bank', o.bank || '–'],
    ['Payment method', o.method || '–'], ['Transaction ID', o.txn || '–'], ['Courses opened', o.opened ? day(o.opened) : 'Not yet'],
    ['Account', o.newAccount ? 'Made by this payment' : o.uid ? 'Existing student' : 'Not made yet'], ['Email sent', o.emailed ? day(o.emailed) : 'No']]
  return <div className="stack">
    <dl className="facts-list order-facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {o.status === 'review' && <p className="hint-box small">The bank reported this payment, but the amount or order did not match. Confirm with HDFC Bank that the full amount was received before opening the courses.</p>}
    <div className="row">
      {['created', 'pending'].includes(o.status) && o.gateway !== 'free' && <Btn disabled={busy} onClick={go(act.checkOrder, 'Asked the bank again')}>Ask the bank again</Btn>}
      {o.status === 'review' && (sure ? <Btn kind="red" disabled={busy} onClick={go(act.openOrder, 'Courses opened and the student emailed')}>Yes, the money was received: open the courses</Btn> : <Btn onClick={() => setSure(true)}>Open the courses…</Btn>)}
      {o.opened && <Btn kind="line" icon={Mail} disabled={busy} onClick={go(act.resendOrder, 'Email sent again')}>Send the email again</Btn>}
      {o.uid && <Btn kind="soft" to={`/admin/users?q=${encodeURIComponent(o.email)}`}>See the student</Btn>}
      <Btn kind="line" onClick={onClose}>Close</Btn>
    </div>
  </div>
}
export function AdminPayments() {
  const { allOrders } = useStore(), [q, setQ] = useSearchParams(), [text, setText] = useState('')
  const status = q.get('status') || 'all', open = allOrders.find((o) => o.number === q.get('order'))
  const set = (k, v) => setQ((p) => { const n = new URLSearchParams(p); if (!v || v === 'all') n.delete(k); else n.set(k, v); return n }, { replace: true })
  const group = (o) => (o.status === 'created' ? 'pending' : o.status)
  const list = allOrders.filter((o) => (status === 'all' || group(o) === status) && has(text, o.number, o.name, o.email, o.mobile, o.txn))
  const paid = allOrders.filter((o) => o.status === 'paid'), month = paid.filter((o) => o.paidAt && new Date(o.paidAt) >= monthStart())
  const count = (k) => allOrders.filter((o) => k === 'all' || group(o) === k).length
  return <div className="stack l">
    <Head level="h1" title="Payments" text="Every payment through HDFC Bank. Payments are records of money, so they cannot be edited or deleted." />
    <div className="stats"><Stat value={inr(month.reduce((a, o) => a + o.amount, 0))} label={`received this month (${month.length})`} /><Stat value={inr(paid.reduce((a, o) => a + o.amount, 0))} label={`received in all (${paid.length})`} /><Stat value={count('pending')} label="waiting for the bank" /><Stat value={count('review')} label="need checking" /></div>
    <Chips value={status} onChange={(v) => set('status', v)} list={[['all', 'All'], ['paid', 'Paid'], ['pending', 'Waiting'], ['review', 'Needs checking'], ['failed', 'Failed']].map(([id, name]) => ({ id, name: `${name} (${count(id)})` }))} />
    <div className="admin-tools"><Find value={text} onChange={setText} label="Search by order, name, email, mobile or transaction" /></div>
    {list.length ? <div className="tbl"><table><thead><tr><th>Order</th><th>Buyer</th><th>Courses</th><th className="num">Amount</th><th>Status</th><th /></tr></thead><tbody>
      {list.slice(0, 300).map((o) => <tr key={o.number}>
        <td><span className="strong">{o.number}</span><br /><span className="small mute">{day(o.at)}</span></td>
        <td>{o.name}<br /><span className="small mute">{o.email}{o.mobile && `, ${o.mobile}`}</span></td>
        <td className="small">{o.titles.join(', ')}</td><td className="num">{inr(o.amount)}</td>
        <td><Badge tone={ORDER[o.status][0]}>{ORDER[o.status][1]}</Badge></td>
        <td><Btn size="sm" kind="line" onClick={() => set('order', o.number)}>Details</Btn></td>
      </tr>)}
    </tbody></table></div> : <Empty title={allOrders.length ? 'No payments match' : 'No payments yet'} text={allOrders.length ? 'Try another status or search.' : 'Payments appear here as soon as a student starts paying.'} />}
    <Modal open={!!open} onClose={() => set('order', '')} title={`Payment ${open?.number ?? ''}`}>{open && <OrderDetails key={open.number + open.status} o={open} onClose={() => set('order', '')} />}</Modal>
  </div>
}

/* ---------------- Users and teachers ---------------- */
function UserForm({ u, role, onClose }) {
  const { s, user: me, act } = useStore()
  const { v, setV, f, err, busy, run } = useEdit(u ? { name: u.name, email: u.email, mobile: u.mobile, role: u.role, department: u.department, title: u.title, bio: u.bio, photo: u.photo, super: u.super } : { name: '', email: '', mobile: '', role: role || 'teacher', department: '', title: '', bio: '', photo: null, super: false })
  const save = async (e) => {
    e.preventDefault()
    const r = await run(() => (u ? act.saveUser(u.id, v) : act.addUser(v)))
    if (r.error) return
    act.toast(u ? 'Details saved' : r.emailed ? `Login details emailed to ${v.email.trim().toLowerCase()} (user ID ${r.code})` : `Account made (user ID ${r.code}), but the email could not be sent`)
    onClose()
  }
  const self = u?.id === me.id
  return <form className="stack" onSubmit={save} noValidate>
    <Field label="Full name" error={err.name}><input maxLength={120} {...f('name')} /></Field>
    <div className="pair"><Field label="Email" error={err.email}><input type="email" {...f('email')} /></Field><Field label="Mobile number" error={err.mobile} hint="10 digits, optional"><input inputMode="numeric" {...f('mobile')} /></Field></div>
    <div className="pair"><Field label="Role" error={err.role} hint={self ? 'You cannot change your own role' : undefined}><select disabled={self} {...f('role')}><Options list={Object.entries(ROLE).map(([id, name]) => ({ id, name }))} /></select></Field>
      <Field label="Department" hint="For teachers"><select {...f('department')}><Options list={[{ id: '', name: 'None' }, ...s.departments]} /></select></Field></div>
    <ProfilePhoto image={v.photo} set={(photo) => setV((p) => ({ ...p, photo }))} teacher={v.role === 'teacher'} />
    {v.role === 'teacher' && <><Field label="Teaches" hint="Shown on their public page, such as “Physics for JEE”"><input maxLength={120} {...f('title')} /></Field><Field label="About them"><textarea {...f('bio')} /></Field></>}
    {me.super && v.role === 'admin' && !self && <label className="check"><input type="checkbox" checked={!!v.super} onChange={(e) => setV((p) => ({ ...p, super: e.target.checked }))} />Super administrator (can also open the Django admin panel)</label>}
    {!u && <p className="hint-box small">They get an email with their user ID and the default password. They must choose their own password the first time they log in. Students normally get their account by paying for a course.</p>}
    <div className="row"><Btn type="submit" disabled={busy}>{u ? 'Save details' : 'Add and email login details'}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div>
  </form>
}
export function AdminUsers() {
  const { s, user: me, act, dept } = useStore(), [q, setQ] = useSearchParams(), [text, setText] = useState(q.get('q') ?? '')
  const [edit, setEdit] = useState(q.get('add') ? { add: q.get('add') } : null), [reset, setReset] = useState(null), [stop, setStop] = useState(null)
  const role = q.get('role') || 'all'
  const setRole = (v) => setQ((p) => { const n = new URLSearchParams(p); if (v === 'all') n.delete('role'); else n.set('role', v); return n }, { replace: true })
  const close = () => { setEdit(null); if (q.get('add')) setQ((p) => { const n = new URLSearchParams(p); n.delete('add'); return n }, { replace: true }) }
  const list = s.users.filter((u) => (role === 'all' || u.role === role) && has(text, u.name, u.email, u.mobile, u.code)).sort((a, b) => a.name.localeCompare(b.name))
  const count = (k) => s.users.filter((u) => k === 'all' || u.role === k).length
  const locked = (u) => u.super && !me.super  // only a super administrator changes a super administrator
  return <div className="stack l">
    <Head level="h1" title="Users and teachers" text="Add teachers and administrators here. Students get their account when they pay for their first course."><Btn icon={Plus} onClick={() => setEdit({ add: 'teacher' })}>Add a teacher or administrator</Btn></Head>
    <Chips value={role} onChange={setRole} list={[['all', 'Everyone'], ['student', 'Students'], ['teacher', 'Teachers'], ['admin', 'Administrators']].map(([id, name]) => ({ id, name: `${name} (${count(id)})` }))} />
    <div className="admin-tools"><Find value={text} onChange={setText} label="Search by name, email, mobile or user ID" /></div>
    {list.length ? <div className="tbl"><table><thead><tr><th>Name</th><th>User ID</th><th>Role</th><th>Joined</th><th /></tr></thead><tbody>
      {list.slice(0, 300).map((u) => <tr key={u.id}>
        <td>{u.role === 'teacher' ? <Portrait id={u.id} size={40} /> : u.photo && <Avatar name={u.name} photo={u.photo} />}<span className="strong">{u.name}</span>{u.id === me.id && <span className="small mute"> (you)</span>}<br /><span className="small mute" style={{ overflowWrap: 'anywhere' }}>{u.email}</span><div className="row tight" style={{ marginTop: 4 }}>{u.super && <Badge tone="blue">Super administrator</Badge>}{u.status !== 'active' && <Badge tone="red">Suspended</Badge>}{u.mustChange && <Badge tone="gold">Has not set a password</Badge>}</div></td>
        <td><span className="strong">{u.code}</span>{u.mobile && <><br /><span className="small mute">{u.mobile}</span></>}</td>
        <td>{ROLE[u.role]}{u.department && <><br /><span className="small mute">{dept(u.department)?.name}</span></>}</td>
        <td style={{ whiteSpace: 'nowrap' }}>{day(u.joined)}</td>
        <td style={{ minWidth: 190 }}>{locked(u) ? <span className="small mute">Super administrators only</span> : <div className="row tight">
          <Btn size="sm" kind="line" onClick={() => setEdit(u)}>Edit</Btn>
          {u.id !== me.id && <><Btn size="sm" kind="soft" onClick={() => setReset(u)}>Reset password</Btn>
            {u.status === 'active' ? <Btn size="sm" kind="soft" onClick={() => setStop(u)}>Suspend</Btn> : <Btn size="sm" kind="soft" onClick={async () => { const r = await act.setActive(u.id, true); if (!r.error) act.toast(`${u.name} can log in again`) }}>Restore</Btn>}</>}
        </div>}</td>
      </tr>)}
    </tbody></table></div> : <Empty title="No one matches" text="Try another search." />}
    {list.length > 300 && <p className="small mute">Showing the first 300. Search to find others.</p>}
    <Modal open={!!edit} onClose={close} title={edit?.id ? `Edit ${edit.name}` : 'Add a teacher or administrator'}>{edit && <UserForm u={edit.id ? edit : null} role={edit.add} onClose={close} />}</Modal>
    <Confirm open={!!reset} kind="" title={`Reset ${reset?.name ?? ''}’s password?`} yes="Reset and email it" onClose={() => setReset(null)} onYes={async () => { const r = await act.resetPassword(reset.id); setReset(null); if (!r.error) act.toast(r.emailed ? 'Password reset and emailed' : 'Password reset, but the email could not be sent') }}>
      <p>Their password becomes the default one and is emailed to {reset?.email}. They must choose their own when they next log in.</p>
    </Confirm>
    <Confirm open={!!stop} title={`Suspend ${stop?.name ?? ''}?`} yes="Suspend account" onClose={() => setStop(null)} onYes={async () => { const r = await act.setActive(stop.id, false); setStop(null); if (!r.error) act.toast('Account suspended') }}>
      <p>They cannot log in until you restore the account. Their courses, progress and payments are kept.</p>
    </Confirm>
  </div>
}

/* ---------------- Messages ---------------- */
export function AdminMessages() {
  const { s, act } = useStore(), [k, setK] = useState('open')
  const list = s.messages.filter((m) => (k === 'open') === !m.done)
  return <div className="stack l">
    <Head level="h1" title="Messages" text="Messages sent from the contact page. Reply by email, then mark them as done." />
    <Chips value={k} onChange={setK} list={[{ id: 'open', name: `Open (${s.messages.filter((m) => !m.done).length})` }, { id: 'done', name: 'Done' }]} />
    {list.length ? <div className="stack">{list.map((m) => <article key={m.id} className="card stack s">
      <div className="row between"><span className="row tight"><Badge tone="blue">{m.topic}</Badge><span className="strong">{m.name}</span></span><span className="small mute">{day(m.at)}</span></div>
      <p style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>
      <div className="row"><a className="btn sm line" href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.topic}`)}`}><Mail size={18} aria-hidden />Reply to {m.email}</a>
        <Btn size="sm" kind={m.done ? 'soft' : ''} onClick={async () => { const r = await act.messageDone(m.id, !m.done); if (!r.error) act.toast(m.done ? 'Message reopened' : 'Marked as done') }}>{m.done ? 'Reopen' : 'Mark as done'}</Btn></div>
    </article>)}</div> : <Empty title={k === 'open' ? 'No open messages' : 'Nothing here yet'} text="Messages from the contact page appear here." />}
  </div>
}

/* ---------------- Questions and answers for the help chat ---------------- */
function ChatForm({ x, onClose }) {
  const { act } = useStore(), { v, setV, f, err, busy, run } = useEdit({ question: x.question ?? '', keywords: x.keywords ?? '', answer: x.answer ?? '', button: x.button ?? false, active: x.active ?? true })
  const save = async (e) => { e.preventDefault(); const r = await run(() => act.saveChat(x.id, v), 'question'); if (!r.error) { act.toast(x.id ? 'Answer saved' : 'Question added'); onClose() } }
  const tick = (k) => ({ type: 'checkbox', checked: v[k], onChange: (e) => setV((p) => ({ ...p, [k]: e.target.checked })) })
  return <form className="stack" onSubmit={save} noValidate>
    <Field label="Question" error={err.question} hint="As a visitor would ask it, such as “Do you have a hostel?”"><input maxLength={200} {...f('question')} /></Field>
    <Field label="Answer" error={err.answer}><textarea rows={5} maxLength={2000} {...f('answer')} /></Field>
    <Field label="Other words (optional)" hint="Separated by commas, such as “room, stay”. Any question with one of these words gets this answer."><input maxLength={300} {...f('keywords')} /></Field>
    <label className="check"><input {...tick('button')} />Show the question as a button in the chat</label>
    <label className="check"><input {...tick('active')} />Use this answer in the chat</label>
    <div className="row"><Btn type="submit" disabled={busy}>{x.id ? 'Save answer' : 'Add question'}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div>
  </form>
}
export function AdminChat() {
  const { s, act } = useStore(), [edit, setEdit] = useState(null), [del, setDel] = useState(null), [text, setText] = useState('')
  const list = s.chat.filter((x) => has(text, x.question, x.keywords, x.answer))
  return <div className="stack l">
    <Head level="h1" title="Chat answers" text="Write questions and answers for Disha, the help chat. Your answers come before her built-in ones."><Btn icon={Plus} onClick={() => setEdit({})}>Add a question</Btn></Head>
    {s.chat.length > 0 && <div className="admin-tools"><Find value={text} onChange={setText} label="Search questions and answers" /></div>}
    {list.length ? <div className="stack">{list.map((x) => <article key={x.id} className="card stack s">
      <div className="row between" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><h2 className="h4">{x.question}</h2><div className="row tight" style={{ flexWrap: 'nowrap' }}><IconBtn label={`Edit ${x.question}`} icon={Pencil} onClick={() => setEdit(x)} /><IconBtn label={`Delete ${x.question}`} icon={Trash2} onClick={() => setDel(x)} /></div></div>
      <p style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{x.answer}</p>
      {x.keywords && <p className="small mute">Other words: {x.keywords}</p>}
      {(x.button || !x.active) && <div className="row tight">{x.button && <Badge tone="blue">Button</Badge>}{!x.active && <Badge>Not in use</Badge>}</div>}
    </article>)}</div> : s.chat.length ? <Empty title="Nothing matches" text="Try another search." /> : <Empty title="No questions yet" text="Disha already answers questions about courses, prices, payments and more. Add anything else people ask."><Btn onClick={() => setEdit({})}>Add a question</Btn></Empty>}
    <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? 'Edit this answer' : 'Add a question'}>{edit && <ChatForm x={edit} onClose={() => setEdit(null)} />}</Modal>
    <Confirm open={!!del} title="Delete this question?" yes="Delete question" onClose={() => setDel(null)} onYes={async () => { const r = await act.removeChat(del.id); setDel(null); if (!r.error) act.toast('Question deleted') }}><p>“{del?.question}” and its answer are removed from the chat. This cannot be undone.</p></Confirm>
  </div>
}
