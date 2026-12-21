import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, Award, BadgeCheck, Clock, FileText, Globe, Lock, PlayCircle, Signal, Star } from 'lucide-react'
import { marked } from 'marked'
import { day, hours, inr, liveStatus, rupees, useStore } from '../store'
import { allLessons, CATEGORIES, catName, LANGS, LEVELS, totalMin } from '../data/courses'
import { BRAND, PLANS } from '../data/seed'
import { TESTS } from '../data/tests'
import { Accordion, Badge, Btn, Chips, Empty, Field, Head, Meter, Options, Stars, Tabs, Ticks } from '../components/ui'
import { Cover, Motif } from '../components/Cover'
import { PageHead, Portrait, Ring } from '../components/decor'
import { Plane } from '../components/Plane'
import { CourseCard, emailOk, LiveCard, LiveList, Price, SaveBtn, useForm } from '../components/bits'
import manual from '../manual.md?raw'

export function Continue({ id }) {
  const { course, mine, pct } = useStore()
  const c = course(id), e = mine(id), next = allLessons(c).find((l) => l.id === e.last) ?? allLessons(c)[0]
  return (
    <div className="resume"><Plane /><Cover course={c} />
      <div className="stack"><p>Continue learning</p><h2>{c.title}</h2><p>Next lesson: <span className="strong">{next.title}</span></p>
        <div><Btn kind="white" to={`/learn/${id}`} icon={PlayCircle}>Continue</Btn></div></div>
      <Ring value={pct(id)} size={126} label="Course progress" />
    </div>
  )
}

export function CataloguePage() {
  const { published, person } = useStore()
  const [sp, setSp] = useSearchParams()
  const get = (k) => sp.get(k) ?? ''
  const set = (k, v) => setSp((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })
  const q = get('q').toLowerCase(), sort = get('sort') || 'popular'
  const list = useMemo(() => published
    .filter((c) => q.split(/\s+/).every((w) => `${c.title} ${c.blurb} ${catName(c.cat)} ${person(c.teacher)?.name}`.toLowerCase().includes(w)))
    .filter((c) => (!get('cat') || c.cat === get('cat')) && (!get('level') || c.level === get('level')) && (!get('lang') || c.lang === get('lang')) && (!get('price') || (get('price') === 'free') === (c.price === 0)))
    .sort({ popular: (a, b) => b.learners - a.learners, rating: (a, b) => b.rating - a.rating, newest: (a, b) => b.updated.localeCompare(a.updated), low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price }[sort] ?? (() => 0)),
  [published, sp]) // eslint-disable-line
  const subject = CATEGORIES.find((c) => c.id === get('cat'))
  const group = (k, name, items) => (
    <fieldset key={k}><legend>{name}</legend>{[['', 'Any'], ...items].map(([v, t]) => <label className="check" key={v}><input type="radio" name={k} checked={get(k) === v} onChange={() => set(k, v)} />{t}</label>)}</fieldset>
  )
  return (
    <><PageHead title={subject ? `${subject.name} courses` : 'All courses'} text={q ? `Results for “${get('q')}”` : subject ? subject.note : 'Find the right one by subject, level, language or price.'} color={subject?.color} motifs={subject ? [subject.motif] : ['triangle', 'atom']} />
    <div className="wrap page">
      <div className="row between" style={{ marginBottom: 26 }}><p role="status" className="strong">{list.length} {list.length === 1 ? 'course' : 'courses'}</p>
        <label className="row small" style={{ gap: 8 }}>Sort by<span className="field"><select id="sort" value={sort} onChange={(e) => set('sort', e.target.value)}><Options list={[{ id: 'popular', name: 'Most popular' }, { id: 'rating', name: 'Highest rated' }, { id: 'newest', name: 'Recently updated' }, { id: 'low', name: 'Price: low to high' }, { id: 'high', name: 'Price: high to low' }]} /></select></span></label>
      </div>
      <div className="browse">
        <div className="filters">
          {group("cat", "Subject", CATEGORIES.map((c) => [c.id, c.name]))}{group("level", "Level", LEVELS.map((x) => [x, x]))}
          {group("lang", "Language", LANGS.map((x) => [x, x]))}{group("price", "Price", [['free', 'Free'], ['paid', 'Paid']])}
        </div>
        <div className="stack l">
          {[...sp.keys()].some((k) => k !== 'sort') && <div><button type="button" className="link" onClick={() => setSp({})}>Clear filters</button></div>}
          {list.length ? <div className="grid">{list.map((c) => <CourseCard key={c.id} course={c} />)}</div>
            : <Empty title="No courses match" text="Try fewer words, or clear a filter."><Btn onClick={() => setSp({})}>Clear filters</Btn></Empty>}
        </div>
      </div>
    </div></>
  )
}

export function EnrolBox({ c }) {
  const { user, mine, plan, s, act } = useStore()
  const go = useNavigate()
  if (mine(c.id)) return <Btn wide to={`/learn/${c.id}`} icon={PlayCircle}>Go to course</Btn>
  if (user && user.role !== 'student') return <p className="small mute">You are logged in as a {user.role}. Use a student account to enrol.</p>
  if (c.price === 0 || plan) return <Btn wide onClick={() => { if (!user) return go(`/login?next=/courses/${c.id}`); act.enrolFree(c.id); act.toast('You are enrolled'); go(`/learn/${c.id}`) }}>{plan && c.price ? 'Enrol with Plus' : 'Enrol for free'}</Btn>
  const inCart = s.cart.some((i) => i.id === c.id)
  const add = () => act.addToCart({ type: 'course', id: c.id })
  return <div className="stack s"><Btn wide onClick={() => { add(); go('/checkout') }}>Buy now</Btn>{inCart ? <Btn wide kind="soft" to="/cart">View cart</Btn> : <Btn wide kind="line" onClick={() => { add(); act.toast('Added to cart') }}>Add to cart</Btn>}<p className="small mute">Also included in <Link to="/plans">Plus</Link></p></div>
}

export function CoursePage() {
  const { id } = useParams()
  const { course, person, user, live, s, pct, act, mine } = useStore()
  const c = course(id), [stars, setStars] = useState(5), [text, setText] = useState('')
  const canSee = c && (c.status === 'published' || user?.role === 'admin' || user?.id === c.teacher || mine(id))
  if (!canSee) return <NotFound what="course" />
  const t = person(c.teacher), lessons = allLessons(c), next = live.filter((l) => l.course === id && liveStatus(l) !== 'ended'), test = TESTS.find((x) => x.course === id), reviews = s.reviews.filter((r) => r.course === id)
  return (
    <>
      <section className="chero" style={{ '--c': c.color }}><div className="wrap split"><div className="stack">
        <p><Link to={`/courses?cat=${c.cat}`}>{catName(c.cat)}</Link></p><h1>{c.title}</h1><p className="lead">{c.blurb}</p>
        <div className="row" style={{ gap: '6px 20px' }}><Stars value={c.rating} count={c.ratings} />{c.learners > 0 && <span>{c.learners.toLocaleString('en-IN')} learners</span>}<span>Taught by <Link to={`/teachers/${t?.id}`}>{t?.name}</Link></span></div>
        {c.status !== 'published' && <div><Badge tone="gold">Preview: not published</Badge></div>}
      </div></div></section>
      <div className="wrap split" style={{ paddingBlock: '44px 88px' }}>
        <div className="stack" style={{ gap: 48 }}>
          <section><Head title="What you will learn" /><Ticks cols items={c.outcomes} /></section>
          <section><Head title="Course content" text={`${c.modules.length} modules, ${lessons.length} lessons, ${hours(totalMin(c))} in total`} />
            {c.modules.map((m, i) => <Accordion key={m.id} title={m.title} open={i === 0}><div className="divide">{m.lessons.map((l) => <div key={l.id} className="lesson">{l.free || mine(id) ? <PlayCircle size={19} aria-hidden /> : <Lock size={17} aria-hidden />}<span className="grow">{l.free && !mine(id) ? <Link to={`/learn/${id}?lesson=${l.id}`}>{l.title}</Link> : l.title}</span>{l.free && !mine(id) && <Badge tone="blue">Preview</Badge>}<span className="mute small">{l.min} min</span></div>)}</div></Accordion>)}
          </section>
          {next.length > 0 && <section><Head title="Live classes" /><LiveList items={next} /></section>}
          {test && <section className="card row between"><div><h3>{test.title}</h3><p className="mute">{test.questions.length} questions, {test.min} minutes</p></div><Btn kind="line" to={`/tests/${test.id}`}>Take the test</Btn></section>}
          <section><Head title="Before you start" /><Ticks items={c.needs} /></section>
          <section><Head title="Your teacher" /><div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 20 }}><Portrait id={t?.id} size={96} /><div className="stack s"><h3><Link to={`/teachers/${t?.id}`}>{t?.name}</Link></h3><p className="mute">{t?.title}</p><p>{t?.bio}</p></div></div></section>
          <section><Head title="Reviews" />
            {reviews.length ? <div className="divide">{reviews.map((r) => <div key={r.id} className="stack s"><div className="row"><span className="strong">{person(r.uid)?.name}</span><Stars value={r.stars} /><span className="mute small">{day(r.at)}</span></div><p>{r.text}</p></div>)}</div> : <p className="mute">No written reviews yet.</p>}
            {mine(id) && pct(id) >= 50 && <form className="card stack" style={{ marginTop: 20 }} onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; act.review(id, stars, text.trim()); setText(''); act.toast('Review saved') }}>
              <h3>Write a review</h3><fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="sr">Rating</legend><div className="row tight">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" className="icon-btn" aria-label={`${n} stars`} aria-pressed={stars === n} onClick={() => setStars(n)}><Star size={24} color="var(--gold)" fill={n <= stars ? 'var(--gold)' : 'none'} /></button>)}</div></fieldset>
              <Field label="What would help the next student?"><textarea value={text} onChange={(e) => setText(e.target.value)} /></Field><div><Btn type="submit" disabled={!text.trim()}>Save review</Btn></div></form>}
          </section>
        </div>
        <div className="aside page-split"><div className="buy"><Cover course={c} /><div className="row between"><Price c={c} /><SaveBtn id={c.id} /></div><EnrolBox c={c} />
          <ul className="ticks small">{[[Clock, hours(totalMin(c))], [Signal, c.level], [Globe, `Taught in ${c.lang}`], [FileText, 'Notes saved beside each lesson'], [Award, 'Certificate on completion']].map(([I, x]) => <li key={x}><I size={18} aria-hidden style={{ color: 'var(--blue)' }} />{x}</li>)}</ul></div></div>
      </div>
    </>
  )
}

export function LivePage() {
  const { live } = useStore()
  const [cat, setCat] = useState('all'), { course } = useStore()
  const list = live.filter((l) => liveStatus(l) !== 'ended' && (cat === 'all' || course(l.course)?.cat === cat))
  return <><PageHead title="Live classes" text="Classes marked “Open to all” need only a free account. Others are for students of the course." color="#d93654" motifs={['speech', 'atom']} /><div className="wrap page">
    <div style={{ marginBottom: 32 }}><Chips list={[{ id: 'all', name: 'All' }, ...CATEGORIES]} value={cat} onChange={setCat} /></div>
    {list.length ? <div className="grid wide">{list.map((l) => <LiveCard key={l.id} l={l} />)}</div> : <Empty title="No classes scheduled here" text="Choose another subject, or look at the recorded courses."><Btn to="/courses">See courses</Btn></Empty>}</div></>
}

export function TestsPage() {
  const { s, user } = useStore()
  return <><PageHead title="Practice tests" text="Timed, marked straight away and free with any student account. Take each one as often as you like." color="#0f7c86" motifs={['pulley', 'triangle']} /><div className="wrap page">
    <div className="grid tests">{TESTS.map((t) => {
      const c = CATEGORIES.find((x) => x.id === t.cat), n = s.attempts.filter((a) => a.uid === user?.id && a.test === t.id).length
      return <article key={t.id} className="card row" style={{ flexWrap: 'nowrap', alignItems: 'stretch', gap: 22 }}><div className="cat" style={{ '--c': c.color, width: 'clamp(84px, 24vw, 150px)', minHeight: 170, flex: 'none' }}><Motif name={c.motif} /></div>
        <div className="stack s grow"><h3>{t.title}</h3><p className="mute">{t.questions.length} questions, {t.min} minutes</p><p className="small">+{t.right} for a correct answer, {t.wrong ? `${String(t.wrong).replace('-', '−')} for a wrong one` : 'no negative marking'}{n > 0 && `. Taken ${n} ${n === 1 ? 'time' : 'times'}`}</p><div style={{ marginTop: 6 }}><Btn size="sm" to={`/tests/${t.id}`}>{n ? 'Take again' : 'Start test'}</Btn></div></div></article>
    })}</div></div></>
}

export function PlansPage() {
  const { user, plan, act } = useStore()
  const go = useNavigate()
  return <><PageHead title="Start free, then open everything" text="Move to Plus when you want every course and your teachers’ help." color="#6a4bb0" motifs={['ledger', 'bars']} /><div className="wrap page">
    <div className="grid three">{PLANS.map((p) => {
      const main = p.id === 'plus', on = plan?.id === p.id
      return <section key={p.id} className={`card plan ${main ? 'main' : ''}`}>
        <h2>{p.name}</h2><p><span className="sum">{rupees(p.price)}</span>{p.per && ` per ${p.per}`}</p>
        <div className="grow"><Ticks items={p.points} /></div>
        {on ? <p className="strong">Active until {day(plan.until)}</p> : user && user.role !== 'student' ? <p className="small">Plans are for student accounts.</p>
          : p.id === 'free' ? <Btn kind="line" to={user ? '/courses' : '/signup'}>{user ? 'Browse courses' : 'Create free account'}</Btn>
          : <Btn kind={main ? 'white' : ''} onClick={() => { act.addToCart({ type: 'plan', id: p.id }); go('/checkout') }}>Choose {p.name}</Btn>}
      </section>
    })}</div>
    <div className="card row between" style={{ marginTop: 28 }}><div><h3>For schools and colleges</h3><p>Need access for a whole class? Tell us how many students you have and we will reply with a price.</p></div><Btn kind="line" to="/contact?topic=Schools and colleges">Contact us</Btn></div></div></>
}

export function TeachersPage() {
  const { s, published } = useStore()
  const list = s.users.filter((u) => u.role === 'teacher' && u.status === 'active' && published.some((c) => c.teacher === u.id))
  return <><PageHead title="Teachers" text="Read how each teacher works, then see their courses." color="#17694d" motifs={['flask', 'code']} /><div className="wrap page">
    <div className="grid wide">{list.map((t) => { const n = published.filter((c) => c.teacher === t.id).length; return <article key={t.id} className="card stack"><div className="row" style={{ flexWrap: 'nowrap', gap: 16 }}><Portrait id={t.id} size={92} /><div><h3><Link to={`/teachers/${t.id}`}>{t.name}</Link></h3><p className="mute">{t.title}</p></div></div><p>{t.bio}</p><p className="small mute">{n} {n === 1 ? 'course' : 'courses'}</p></article> })}</div></div></>
}
export function TeacherPage() {
  const { id } = useParams(), { person, published } = useStore(), t = person(id)
  if (t?.role !== 'teacher') return <NotFound what="teacher" />
  const list = published.filter((c) => c.teacher === id)
  return <div className="wrap page stack" style={{ gap: 48 }}><div className="row" style={{ gap: 24 }}><Portrait id={t.id} size={168} /><div className="stack s"><h1>{t.name}</h1><p className="mute">{t.title}</p><p className="lead">{t.bio}</p></div></div>
    <section><Head title="Courses" />{list.length ? <div className="grid">{list.map((c) => <CourseCard key={c.id} course={c} />)}</div> : <p>No published courses yet.</p>}</section></div>
}

export function AboutPage() {
  const { published, live } = useStore()
  return <div className="wrap page"><div className="split" style={{ alignItems: 'center' }}><div className="stack l"><h1>One place for lessons, live classes and tests</h1><p className="lead">{BRAND.name} brings recorded courses, scheduled live classes, doubt solving and timed tests together, so a student does not need a different app for each.</p>
    <p className="lead">Students learn and practise. Teachers build courses and answer doubts. Administrators review every course before it reaches the catalogue.</p><div className="row"><Btn to="/courses">Browse courses</Btn><Btn kind="line" to="/signup?role=teacher">Teach with us</Btn></div></div>
    <div className="card divide">{[[published.length, 'published courses'], [published.reduce((a, c) => a + allLessons(c).length, 0), 'lessons'], [live.length, 'live classes on the timetable'], [TESTS.length, 'practice tests']].map(([n, t]) => <div key={t} className="row" style={{ gap: 18 }}><b style={{ font: '460 46px/1 var(--display)', fontVariantNumeric: 'lining-nums', color: 'var(--blue)', width: 80 }}>{n}</b>{t}</div>)}</div></div></div>
}

export function ContactPage() {
  const { act, user } = useStore(), [sp] = useSearchParams()
  const [v, f, set] = useForm({ name: user?.name ?? '', email: user?.email ?? '', topic: sp.get('topic') ?? 'Course question', text: '' })
  const [err, setErr] = useState({}), [sent, setSent] = useState(false)
  const send = (e) => {
    e.preventDefault()
    const x = {}; if (!v.name.trim()) x.name = 'Enter your name.'; if (!emailOk(v.email)) x.email = 'Enter an email such as name@example.com.'; if (v.text.trim().length < 10) x.text = 'Write at least 10 characters so we can help.'
    setErr(x); if (Object.keys(x).length) return
    act.sendMessage(v); setSent(true); set((p) => ({ ...p, text: '' }))
  }
  return <div className="wrap page split"><div>{sent ? <Empty title="Message sent" text="The support team can now see it in their inbox."><Btn kind="line" onClick={() => setSent(false)}>Send another</Btn></Empty> : <form className="stack" onSubmit={send} noValidate><h1>Contact us</h1>
    <div className="pair"><Field label="Name" error={err.name}><input autoComplete="name" {...f('name')} /></Field><Field label="Email" error={err.email}><input type="email" autoComplete="email" {...f('email')} /></Field></div>
    <Field label="Topic"><select {...f('topic')}><Options list={['Course question', 'Payment or refund', 'Technical problem', 'Schools and colleges', 'Teaching']} /></select></Field>
    <Field label="Message" error={err.text}><textarea {...f('text')} /></Field><div><Btn type="submit">Send message</Btn></div></form>}</div>
    <div className="card stack"><h3>Quicker answers</h3><p>The <Link to="/help">user manual</Link> explains every screen, step by step.</p><p><span className="strong">Email</span><br />{BRAND.email}</p><p><span className="strong">Phone</span><br />{BRAND.phone}</p></div></div>
}

export function VerifyPage() {
  const { s, person, course } = useStore(), [sp, setSp] = useSearchParams(), [id, setId] = useState(sp.get('id') ?? '')
  const asked = (sp.get('id') ?? '').trim().toUpperCase()
  let hit = null
  for (const uid in s.learn) for (const cid in s.learn[uid]) if (asked && s.learn[uid][cid].cert === asked) hit = { who: person(uid), c: course(cid), at: s.learn[uid][cid].completedAt }
  return <div className="wrap page"><div className="stack l" style={{ maxWidth: 620, marginInline: 'auto' }}><div className="stack s"><h1>Verify a certificate</h1><p className="lead">Enter the ID printed at the bottom of the certificate.</p></div>
    <form className="row" style={{ alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); setSp({ id: id.trim() }) }}><div className="grow"><Field label="Certificate ID"><input placeholder="PC-7F3A91" value={id} onChange={(e) => setId(e.target.value)} /></Field></div><Btn type="submit">Verify</Btn></form>
    <div role="status">{asked && (hit ? <div className="card stack s" style={{ background: 'var(--ok-wash)', border: 0 }}><h3 className="row"><BadgeCheck color="var(--ok)" aria-hidden />This certificate is valid</h3><p>{hit.who.name} completed <span className="strong">{hit.c.title}</span> on {day(hit.at)}.</p></div> : <div className="card" style={{ background: 'var(--red-wash)', border: 0 }}><h3>No certificate has this ID</h3><p>Check each letter and number, then try again.</p></div>)}</div></div></div>
}

marked.use({ renderer: { heading({ tokens, depth, text }) { return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>` } } })
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const manualHtml = marked.parse(manual.replaceAll('{{brand}}', BRAND.name).replaceAll('{{email}}', BRAND.email).replaceAll('](/', `](${import.meta.env.BASE_URL}`)).replaceAll('<table>', '<div class="tw"><table>').replaceAll('</table>', '</table></div>')
const manualToc = [...manual.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim())
export function HelpPage() {
  useEffect(() => { const id = decodeURIComponent(location.hash.slice(1)); if (id) document.getElementById(id)?.scrollIntoView() }, [])
  return <div className="wrap page manual"><nav aria-label="Manual contents">{manualToc.map((t) => <a key={t} href={`#${slug(t)}`}>{t}</a>)}</nav><article className="prose" dangerouslySetInnerHTML={{ __html: manualHtml }} /></div>
}

export function TermsPage() {
  return <div className="wrap page"><article className="prose"><h1>Terms and privacy</h1><h2>What this demo stores</h2><p>This version has no server. Your name, email, progress, notes and orders stay in this browser. Passwords and payment details are never stored. Clearing the browser’s site data removes everything.</p><h2>Before going live</h2><p>Replace this page with your organisation’s own terms of use, refund policy and privacy notice, reviewed by someone qualified to do so.</p></article></div>
}

const Part = ({ name, children }) => <section className="stack" style={{ paddingBlock: 28, borderTop: '1px solid var(--line)' }}><h3>{name}</h3>{children}</section>
export function UiKitPage() {
  const [tab, setTab] = useState('a'), [chip, setChip] = useState('x'), { published, act } = useStore()
  return <div className="wrap page"><Head level="h1" title="UI components" text="The building blocks used on every page. They live in src/components." />
    <Part name="Colours"><div className="row" style={{ gap: 20 }}>{['ink', 'blue', 'blue-deep', 'blue-wash', 'red', 'gold', 'ok', 'line'].map((c) => <div key={c}><div style={{ width: 92, height: 62, borderRadius: 12, background: `var(--${c})` }} /><span className="small">{c}</span></div>)}</div></Part>
    <Part name="Buttons"><div className="row"><Btn>Primary</Btn><Btn kind="soft">Soft</Btn><Btn kind="line">Outline</Btn><Btn kind="red">Destructive</Btn><Btn size="sm">Small</Btn><Btn disabled>Disabled</Btn></div></Part>
    <Part name="Badges and progress"><div className="row"><Badge>Draft</Badge><Badge tone="blue">Preview</Badge><Badge tone="ok">Published</Badge><Badge tone="gold">In review</Badge><Badge tone="red"><span className="dot" />Live now</Badge></div><div className="stack" style={{ maxWidth: 380 }}><Meter value={45} /><Meter value={100} /></div></Part>
    <Part name="Form fields"><div className="pair"><Field label="Name" hint="As it should appear on certificates"><input defaultValue="Riya Sen" /></Field><Field label="Email" error="Enter an email such as name@example.com."><input defaultValue="riya@" /></Field><Field label="Level"><select><Options list={LEVELS} /></select></Field></div></Part>
    <Part name="Tabs and chips"><Tabs label="Example" value={tab} onChange={setTab} tabs={[{ id: 'a', name: 'Notes' }, { id: 'b', name: 'Doubts' }]} /><Chips value={chip} onChange={setChip} list={[{ id: 'x', name: 'All' }, { id: 'y', name: 'School' }, { id: 'z', name: 'University' }]} /></Part>
    <Part name="Accordion"><div><Accordion title="Newton's laws">Three lessons, 72 minutes.</Accordion></div></Part>
    <Part name="Toast"><div><Btn kind="line" onClick={() => act.toast('Saved for later')}>Show a toast</Btn></div></Part>
    <Part name="Course card and cover"><div className="grid">{published.slice(0, 4).map((c) => <CourseCard key={c.id} course={c} />)}</div></Part>
    <Part name="Empty state"><Empty title="Nothing saved yet" text="Use the heart on any course to keep it here."><Btn size="sm" to="/courses">Browse courses</Btn></Empty></Part></div>
}

export const NotFound = ({ what = 'page' }) => <div className="wrap page"><Empty level="h1" title={`We could not find this ${what}`} text="The link may be old, or the address may have a typing mistake."><div className="row"><Btn to="/">Go to home</Btn><Btn kind="line" to="/courses" icon={ArrowRight}>Browse courses</Btn></div></Empty></div>
