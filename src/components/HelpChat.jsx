import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Send, X } from 'lucide-react'
import { liveStatus, rupees, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { BRAND } from '../data/seed'
import { dayName } from './bits'
import { Guide } from './Guide'

/* The help chat. It answers from the website's own data (courses, prices, teachers, departments, live classes)
   the answers administrators write (Admin > Chat answers) and the rules written here, so it needs no outside service and nothing typed leaves the website. */

const QUICK = ['How do I enrol?', 'Price list', 'Teachers', 'Departments', 'Payments', 'Certificates', 'Rules and terms', 'Contact']
const n_ = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`
const words = (t) => t.toLowerCase().replace(/[^a-z0-9₹ ]+/g, ' ').split(/\s+/).filter(Boolean)
const has = (q, list) => list.some((k) => (k.includes(' ') ? q.text.includes(k) : q.set.has(k) || [...q.set].some((w) => w.length > 4 && w.startsWith(k) && k.length > 4)))

// Each topic: the words that point to it, and what to answer
const TOPICS = [
  { id: 'hello', keys: ['hi', 'hello', 'hey', 'namaste', 'good morning', 'good evening'], say: () => ({ text: `Hello! I can help with courses, prices, teachers, enrolling, payments, tests, certificates and the rules of ${BRAND.name}. What would you like to know?` }) },
  { id: 'thanks', keys: ['thanks', 'thank', 'thankyou', 'ok thanks', 'great'], say: () => ({ text: 'You are welcome. Ask me anything else, any time.' }) },
  { id: 'enrol', keys: ['enrol', 'enroll', 'enrolment', 'enrollment', 'join', 'register', 'registration', 'signup', 'sign up', 'admission', 'buy', 'purchase', 'start learning', 'how to start'], say: () => ({
    text: 'Enrolling takes a few minutes:',
    steps: ['Find a course in the catalogue and choose Buy now or Add to cart.', 'Register: we send a one-time code to your email and another to your mobile number.', 'Pay on the HDFC Bank page with UPI, card or net banking.', 'Your user ID and password arrive by email. Log in, choose your own password, and every lesson opens.'],
    links: [['/courses', 'Browse courses'], ['/register', 'Register']],
  }) },
  { id: 'price', keys: ['price', 'prices', 'fee', 'fees', 'cost', 'costs', 'how much', 'rate', 'charges', 'pricing', 'price list', 'cheap', 'cheapest', 'free', '₹', 'rupees', 'rs'], say: (q, d) => {
    const list = [...d.published].sort((a, b) => a.price - b.price)
    if (!list.length) return { text: 'No courses are on sale right now. Please check again soon.' }
    const free = list.filter((c) => !(c.price > 0))
    return { text: `Prices of our ${list.length} courses, lowest first. You pay once and keep the course:${free.length ? ` ${free.length} ${free.length === 1 ? 'is' : 'are'} free.` : ''}`,
      items: list.map((c) => [`/courses/${c.id}`, c.title, rupees(c.price)]), links: [['/courses', 'Open the catalogue']] }
  } },
  { id: 'teachers', keys: ['teacher', 'teachers', 'faculty', 'tutor', 'tutors', 'mentor', 'who teaches', 'instructor', 'sir', 'madam', 'professor'], say: (q, d) => ({
    text: `Our ${d.teachers.length} teachers:`, items: d.teachers.map((t) => [`/teachers/${t.id}`, t.name, t.title || n_(d.coursesOf(t).length, 'course')]), links: [['/teachers', 'All teachers']],
  }) },
  { id: 'depts', keys: ['department', 'departments', 'subject', 'subjects', 'category', 'categories', 'stream', 'what courses', 'which courses', 'courses available', 'course list', 'all courses'], say: (q, d) => ({
    text: 'Courses are grouped into these departments:', items: d.depts.map((x) => [`/courses?cat=${x.id}`, x.name, n_(d.published.filter((c) => c.cat === x.id).length, 'course')]), links: [['/courses', 'See every course']],
  }) },
  { id: 'offline', keys: ['offline', 'offline class', 'offline classes', 'in person', 'classroom', 'physical class', 'venue', 'face to face'], say: (q, d) => {
    const next = d.live.filter((l) => l.offline && liveStatus(l) !== 'ended').slice(0, 4)
    return { text: next.length ? 'Teachers also hold classes in person. Coming up:' : 'Teachers can hold classes in person. None are scheduled right now.',
      items: next.map((l) => [`/offline/${l.id}`, l.title, `${dayName(l.start)}, ${time(l.start)}, ${l.city}`]), links: [['/offline', 'All offline classes']] }
  } },
  { id: 'live', keys: ['live', 'live class', 'live classes', 'class timing', 'schedule', 'timetable', 'zoom', 'meet', 'online class'], say: (q, d) => {
    const next = d.live.filter((l) => !l.offline && liveStatus(l) !== 'ended').slice(0, 4)
    return { text: next.length ? 'Teachers run live classes for their courses. Coming up:' : 'Teachers run live classes for their courses. None are scheduled right now.',
      items: next.map((l) => [`/live/${l.id}`, l.title, liveStatus(l) === 'live' ? 'Live now' : `${dayName(l.start)}, ${time(l.start)}`]), links: [['/live', 'All live classes']] }
  } },
  { id: 'tests', keys: ['test', 'tests', 'weekly test', 'exam', 'exams', 'quiz', 'marks', 'score', 'result', 'results', 'retake', 'negative marking'], say: () => ({
    text: 'Each week your teacher sets a short timed test for the course. You are told when it opens and you take it once. Your score appears straight away, with the reason each answer is right. Some tests use negative marking; the test page says so before you start.',
    links: [['/tests', 'How weekly tests work']],
  }) },
  { id: 'cert', keys: ['certificate', 'certificates', 'certification', 'certified', 'verify', 'verification'], say: () => ({
    text: 'Watch the lessons, pass the quiz at the end of each module, and your certificate appears under Certificates in your dashboard. It shows your name and your user ID, which anyone can check on our Verify page.',
    links: [['/verify', 'Verify a certificate']],
  }) },
  { id: 'pay', keys: ['payment', 'payments', 'pay', 'upi', 'card', 'net banking', 'netbanking', 'hdfc', 'gateway', 'paid', 'failed', 'transaction', 'receipt', 'invoice', 'emi'], say: () => ({
    text: 'You pay on the secure HDFC Bank page with UPI, debit or credit card, or net banking. We never see your card or bank details. If a payment fails, no course opens and any amount taken is returned by the bank. After paying, your purchases are listed under Purchases in your dashboard. If the email does not come, check spam, then contact us with your order number.',
    links: [['/cart', 'Your cart'], ['/contact?topic=Payment', 'Payment help']],
  }) },
  { id: 'refund', keys: ['refund', 'refunds', 'money back', 'cancel', 'cancellation', 'return'], say: () => ({
    text: `For a refund or cancellation, write to us with your order number and we will help. The terms page has the rules for payments and your account. Email: ${BRAND.email}.`,
    links: [['/contact?topic=Payment', 'Ask about a refund'], ['/terms', 'Terms and privacy']],
  }) },
  { id: 'login', keys: ['login', 'log in', 'password', 'forgot', 'user id', 'userid', 'username', 'otp', 'code', 'locked', 'reset'], say: () => ({
    text: 'Log in with your user ID (it starts with SF and was in your welcome email), your email or your mobile number. The first time, you must choose your own password. Codes for registering are sent to your email and mobile and last 10 minutes. Forgot your password? Ask us and an administrator will reset it.',
    links: [['/login', 'Log in'], ['/contact?topic=Password', 'Password help']],
  }) },
  { id: 'rules', keys: ['rule', 'rules', 'regulation', 'regulations', 'terms', 'policy', 'policies', 'privacy', 'conditions', 'data', 'guidelines'], say: () => ({
    text: 'The main rules:',
    steps: ['Your account is for you only. Keep your password private; you choose it at your first log in.', 'A course you buy stays in your account. If a payment fails, no course opens.', 'Each weekly test can be taken once, within its time limit.', 'Reviews and doubts must be respectful and about the course. Administrators remove ones that break the rules, and can suspend accounts that misuse the site.', 'We store your name, email, mobile number, progress, notes, test answers and payments so you can learn on any device. Passwords are stored only as secure hashes.'],
    links: [['/terms', 'Read the terms and privacy']],
  }) },
  { id: 'about', keys: ['about', 'skillfit', 'skill fit', 'academy', 'who are you', 'what is this', 'website', 'company'], say: (q, d) => ({
    text: `${BRAND.name} Academy (Learn · Develop · Excel) offers ${d.published.length} courses with video lessons, notes, live classes, weekly tests and certificates, for school, entrance exams, university and work.`,
    links: [['/about', 'About us']],
  }) },
  { id: 'contact', keys: ['contact', 'support', 'help desk', 'helpline', 'phone', 'call', 'email', 'mail', 'whatsapp', 'complaint', 'talk', 'human', 'person'], say: () => ({
    text: `Write to ${BRAND.email} or call ${BRAND.phone}, or send a message from the contact page. We reply by email.`, links: [['/contact', 'Contact us']],
  }) },
  { id: 'teach', keys: ['become teacher', 'become a teacher', 'teach with', 'teach here', 'teach at', 'want to teach', 'teaching', 'teaching job', 'job', 'jobs', 'vacancy', 'career with', 'apply teacher', 'hiring'], say: () => ({
    text: 'Teachers are added by our administrator. Tell us about your subject and experience on the contact page and we will get back to you.', links: [['/contact?topic=Teaching', 'Teach with us']],
  }) },
  { id: 'device', keys: ['mobile app', 'app', 'android', 'iphone', 'phone browser', 'laptop', 'tablet', 'device', 'offline', 'download'], say: () => ({
    text: 'Every page works in a phone, tablet or computer browser, including lessons and tests. Notes files can be downloaded; videos play online.',
  }) },
  { id: 'doubt', keys: ['doubt', 'doubts', 'ask teacher', 'question to teacher', 'stuck'], say: () => ({
    text: 'Inside any lesson, open the Doubts tab and write your question. Your teacher answers, and you get a notification. You can also ask in a live class.',
  }) },
  { id: 'language', keys: ['language', 'languages', 'hindi', 'bengali', 'english', 'medium'], say: (q, d) => {
    const langs = [...new Set(d.published.map((c) => c.lang))]
    return { text: `Courses are taught in ${langs.join(', ')}. Each course page shows its language, and the catalogue can filter by it.`, links: [['/courses', 'Open the catalogue']] }
  } },
]

// A specific course or teacher named in the question. Everyday words such as "class" or "course" do not count,
// and short forms match the start of a word ("maths" finds "Mathematics").
const GENERIC = new Set(['for', 'and', 'the', 'with', 'class', 'classes', 'course', 'courses', 'first', 'steps', 'basics', 'introduction', 'intro', 'learn', 'from'])
const meets = (t, q) => q.set.has(t) || [...q.set].some((w) => w.length >= 4 && !GENERIC.has(w) && t.startsWith(w.replace(/s$/, '')))
function findCourse(q, published) {
  let best = null, score = 0, hits = 0
  for (const c of published) {
    const t = words(c.title).filter((w) => (w.length > 2 || /^\d+$/.test(w)) && !GENERIC.has(w))
    const hit = t.filter((w) => meets(w, q)).length
    const s = t.length ? hit / t.length : 0
    if (hit && (s > score || (s === score && hit > hits))) { best = c; score = s; hits = hit }
  }
  return best && (score >= 0.5 || words(best.title).some((w) => w.length > 5 && !GENERIC.has(w) && meets(w, q))) ? best : null
}
const findTeacher = (q, teachers) => teachers.find((t) => words(t.name).some((w) => w.length > 2 && q.set.has(w)))

// Questions and answers written by administrators. These work in any language.
const SMALL = new Set('a an and any are at be can could do does for from get have has how i in is it me my of on or our please tell that the there this to we what when where which who will with would you your'.split(' '))
const terms = (t) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))
// The written answer that fits best. `sure` means it comes before the built-in topics.
function findWritten(text, list) {
  const typed = terms(text), line = ` ${typed.join(' ')} `, mine = typed.filter((w) => !SMALL.has(w))
  let best = null, top = 0
  for (const x of list) {
    const all = terms(x.question), main = all.filter((w) => !SMALL.has(w))
    const hit = main.filter((w) => mine.some((m) => same(w, m))).length
    const key = x.keywords.split(',').map((k) => terms(k).join(' ')).some((k) => k && line.includes(` ${k} `))
    const covers = hit / (main.length || 1), partly = mine.length ? mine.filter((m) => main.some((w) => same(w, m))).length / mine.length : 0
    const score = all.join(' ') === typed.join(' ') ? 4 : key ? 2 + covers : covers >= 0.6 ? 1 + covers : partly >= 0.6 ? partly / 2 : 0
    if (score > top) { best = x; top = score }
  }
  return best && { text: best.answer, sure: top > 1 }
}

export function answer(text, d) {
  const written = findWritten(text, d.written)
  if (written?.sure) return { text: written.text }
  const q = { text: ` ${words(text).join(' ')} `, set: new Set(words(text)) }
  const topic = TOPICS.map((t) => ({ t, n: t.keys.filter((k) => has(q, [k])).length })).filter((x) => x.n).sort((a, b) => b.n - a.n)[0]?.t
  const c = findCourse(q, d.published), teacher = findTeacher(q, d.teachers)
  if (c && (!topic || ['price', 'teachers', 'enrol', 'depts', 'live', 'tests'].includes(topic.id))) {
    const by = d.person(c.teacher)
    return { text: `${c.title}: ${rupees(c.price)}${c.price > 0 ? ', pay once and keep it' : ''}. Taught by ${by?.name ?? 'our teacher'} in ${c.lang}, ${c.level.toLowerCase()} level, ${allLessons(c).length} lessons, ${d.dept(c.cat)?.name ?? ''}.`,
      links: [[`/courses/${c.id}`, 'Open the course'], ['/register', 'Register to buy']] }
  }
  if (teacher && (!topic || ['teachers', 'hello', 'about', 'contact'].includes(topic.id))) {
    const cs = d.coursesOf(teacher)
    return { text: `${teacher.name}${teacher.title ? `, ${teacher.title}` : ''}. ${teacher.bio || ''}`.trim(), items: cs.map((x) => [`/courses/${x.id}`, x.title, rupees(x.price)]), links: [[`/teachers/${teacher.id}`, `About ${teacher.name.split(' ')[0]}`]] }
  }
  if (topic) return topic.say(q, d)
  if (written) return { text: written.text }
  return { text: 'Sorry, I am not sure about that. Try one of these topics, or ask our team on the contact page.', quick: true, links: [['/contact', 'Contact us']] }
}

const KEY = 'skillfit-help-chat'
const hello = { from: 'bot', text: `Hi! I am Disha, the ${BRAND.name} helper. Ask me how to enrol, prices, teachers, departments, payments, tests, certificates or the rules.`, quick: true }

export default function HelpChat() {
  const { s, published, person, dept } = useStore(), loc = useLocation()
  const [open, setOpen] = useState(false), [text, setText] = useState('')
  // Disha says hello once per visit, a moment after the page opens
  const [hint, setHint] = useState(false)
  useEffect(() => {
    let seen = false
    try { seen = sessionStorage.getItem(KEY + '-hi') === '1' } catch { /* private window */ }
    if (seen) return
    const a = setTimeout(() => { setHint(true); try { sessionStorage.setItem(KEY + '-hi', '1') } catch { /* private window */ } }, 1800)
    const b = setTimeout(() => setHint(false), 11000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])
  const [msgs, setMsgs] = useState(() => { try { return JSON.parse(sessionStorage.getItem(KEY)) || [hello] } catch { return [hello] } })
  const end = useRef(null), input = useRef(null), btn = useRef(null)
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-40))) } catch { /* private window */ } }, [msgs])
  useEffect(() => { if (open) { end.current?.scrollIntoView({ block: 'end' }); input.current?.focus({ preventScroll: true }) } }, [open, msgs])
  useEffect(() => setOpen(false), [loc.pathname])
  const teachers = s.users.filter((u) => u.role === 'teacher' && u.status === 'active' && published.some((c) => c.teacher === u.id))
  const written = (s.chat ?? []).filter((x) => x.active), quick = [...QUICK, ...written.filter((x) => x.button).map((x) => x.question)]
  const data = { written, published, teachers, depts: s.departments, live: s.live, person, dept, coursesOf: (t) => published.filter((c) => c.teacher === t.id) }
  const ask = (q) => { const t = q.trim(); if (!t) return; setMsgs((m) => [...m, { from: 'me', text: t }, { from: 'bot', ...answer(t, data) }]); setText('') }
  const close = () => { setOpen(false); btn.current?.focus() }
  return <>
    {open && <section className="chat" role="dialog" aria-label={`${BRAND.name} helper`} onKeyDown={(e) => e.key === 'Escape' && close()}>
      <header><Guide size={44} /><span><b>Disha</b><small>{BRAND.name} helper · replies at once</small></span><button type="button" className="icon-btn" aria-label="Close the helper" onClick={close}><X size={20} aria-hidden /></button></header>
      <div className="chat-log" aria-live="polite">
        {msgs.map((m, i) => <div key={i} className={`msg ${m.from}`}>
          <p>{m.text}</p>
          {m.steps && <ol>{m.steps.map((x) => <li key={x}>{x}</li>)}</ol>}
          {m.items?.length > 0 && <ul className="msg-list">{m.items.map(([to, a, b]) => <li key={to + a}><Link to={to}>{a}</Link><span>{b}</span></li>)}</ul>}
          {m.links && <div className="msg-links">{m.links.map(([to, a]) => <Link key={to} to={to}>{a}</Link>)}</div>}
          {m.quick && i === msgs.length - 1 && <div className="chat-quick">{quick.map((x) => <button key={x} type="button" onClick={() => ask(x)}>{x}</button>)}</div>}
        </div>)}
        <div ref={end} />
      </div>
      {!msgs[msgs.length - 1].quick && <div className="chat-quick row-scroll">{quick.map((x) => <button key={x} type="button" onClick={() => ask(x)}>{x}</button>)}</div>}
      <form onSubmit={(e) => { e.preventDefault(); ask(text) }}><input ref={input} aria-label="Type your question" placeholder="Type your question" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} /><button type="submit" className="send" aria-label="Send" disabled={!text.trim()}><Send size={18} aria-hidden /></button></form>
    </section>}
    <div className={`chat-fab-wrap ${open ? 'on' : ''}`}>
      {!open && <p className={`chat-hint ${hint ? 'show' : ''}`} aria-hidden>Hi! I’m Disha. <b>Need help?</b></p>}
      <button ref={btn} type="button" className="chat-fab" aria-expanded={open} aria-label={open ? 'Close the helper' : 'Ask Disha, the helper'} onClick={() => { setHint(false); open ? close() : setOpen(true) }}>
        <Guide size={66} follow={!open} />{open && <span className="chat-x"><X size={16} aria-hidden /></span>}
      </button>
    </div>
  </>
}
