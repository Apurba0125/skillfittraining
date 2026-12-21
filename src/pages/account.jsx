import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Trash2 } from 'lucide-react'
import { day, homeFor, inr, rupees, time, useStore } from '../store'
import { Avatar, Btn, Empty, Field, Head, IconBtn } from '../components/ui'
import { Cover, Desk } from '../components/Cover'
import { emailOk, useForm } from '../components/bits'
import { Plane } from '../components/Plane'

const Side = () => { const { published } = useStore(); return <div className="pic"><Plane /><Desk courses={[published[1], published[5], published[3]].filter(Boolean)} /></div> }
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null)

export function LoginPage() {
  const { act, user } = useStore(), go = useNavigate(), [sp] = useSearchParams()
  const [v, f] = useForm({ email: '', password: '' }), [err, setErr] = useState({})
  const next = safeNext(sp.get('next'))
  if (user) return <Navigate to={next ?? homeFor(user.role)} replace />
  const enter = (email) => { const r = act.login(email); if (r.error) return setErr({ email: r.error }); go(next ?? homeFor(r.user.role), { replace: true }) }
  const send = (e) => { e.preventDefault(); const x = {}; if (!emailOk(v.email)) x.email = 'Enter an email such as name@example.com.'; if (!v.password) x.password = 'Enter your password.'; setErr(x); if (!Object.keys(x).length) enter(v.email) }
  return <div className="auth"><div><div className="box stack l"><div className="stack s"><h1>Log in</h1><p>New here? <Link to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p></div>
    <form className="stack" onSubmit={send} noValidate><Field label="Email" error={err.email}><input type="email" autoComplete="email" {...f('email')} /></Field><Field label="Password" error={err.password}><input type="password" autoComplete="current-password" {...f('password')} /></Field><Btn wide type="submit">Log in</Btn><Link to="/forgot">Forgot your password?</Link></form>
    <div className="card stack s" style={{ background: 'var(--quiet)' }}><h4>Try the demo</h4><p className="small">Open a sample account with one click. Passwords are not checked in this demo.</p><div className="row">{['student', 'teacher', 'admin'].map((r) => <Btn key={r} size="sm" kind="line" onClick={() => enter(`${r}@skillfittraining.test`)}>{r[0].toUpperCase() + r.slice(1)}</Btn>)}</div></div></div></div><Side /></div>
}

export function SignupPage() {
  const { act, user } = useStore(), go = useNavigate(), [sp] = useSearchParams()
  const [v, f, set] = useForm({ name: '', email: '', password: '', role: sp.get('role') === 'teacher' ? 'teacher' : 'student' }), [err, setErr] = useState({})
  const next = safeNext(sp.get('next'))
  if (user) return <Navigate to={next ?? homeFor(user.role)} replace />
  const send = (e) => {
    e.preventDefault(); const x = {}
    if (v.name.trim().length < 2) x.name = 'Enter your full name.'; if (!emailOk(v.email)) x.email = 'Enter an email such as name@example.com.'; if (v.password.length < 8) x.password = 'Use at least 8 characters.'
    if (Object.keys(x).length) return setErr(x)
    const r = act.signup(v); if (r.error) return setErr({ email: r.error }); go(next ?? homeFor(v.role), { replace: true })
  }
  return <div className="auth"><div><form className="stack" onSubmit={send} noValidate><div className="stack s"><h1>Create your account</h1><p>Already have one? <Link to="/login">Log in</Link></p></div>
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="strong" style={{ paddingBottom: 6 }}>I want to</legend><div className="pair" style={{ gap: 10, gridTemplateColumns: '1fr 1fr' }}>{[['student', 'Learn'], ['teacher', 'Teach']].map(([r, t]) => <label key={r} className="pick"><input type="radio" name="role" checked={v.role === r} onChange={() => set((p) => ({ ...p, role: r }))} />{t}</label>)}</div></fieldset>
    <Field label="Full name" error={err.name} hint="This is printed on your certificates."><input autoComplete="name" {...f('name')} /></Field><Field label="Email" error={err.email}><input type="email" autoComplete="email" {...f('email')} /></Field><Field label="Password" error={err.password} hint="At least 8 characters. This demo does not store it."><input type="password" autoComplete="new-password" {...f('password')} /></Field>
    <Btn wide type="submit">Create account</Btn><p className="small mute">By creating an account you accept the <Link to="/terms">terms and privacy notice</Link>.</p></form></div><Side /></div>
}

export function ForgotPage() {
  const [email, setEmail] = useState(''), [err, setErr] = useState(''), [sent, setSent] = useState(false)
  return <div className="auth"><div><div className="box">{sent ? <div className="stack"><Plane light className="inline" /><h1>Check your email</h1><p>If {email} has an account, a reset link will arrive there. This demo does not send real emails.</p><div><Btn to="/login">Back to log in</Btn></div></div>
    : <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); emailOk(email) ? setSent(true) : setErr('Enter an email such as name@example.com.') }}><h1>Reset your password</h1><p>Enter the email on your account and we will send a reset link.</p><Field label="Email" error={err}><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field><Btn wide type="submit">Send reset link</Btn><Link to="/login">Back to log in</Link></form>}</div></div><Side /></div>
}

function Summary({ q }) {
  return <div className="stack s"><div className="row between"><span>Subtotal</span><span>{rupees(q.sub)}</span></div>{q.off > 0 && <div className="row between" style={{ color: 'var(--ok)' }}><span>Coupon {q.coupon.code}</span><span>−{rupees(q.off)}</span></div>}<div className="row between strong" style={{ borderTop: '1px solid var(--line)', paddingTop: 12, fontSize: 21 }}><span>Total</span><span>{rupees(q.total)}</span></div></div>
}
export function CartPage() {
  const { quote, act, user, person } = useStore(), q = quote(), [code, setCode] = useState(''), [err, setErr] = useState('')
  if (user && user.role !== 'student') return <Navigate to={homeFor(user.role)} replace />
  if (!q.items.length) return <div className="wrap page"><Empty level="h1" title="Your cart is empty" text="Courses you add will wait for you here."><Btn to="/courses">Browse courses</Btn></Empty></div>
  return <div className="wrap page"><Head level="h1" title="Cart" /><div className="split"><div className="divide">{q.items.map((i) => <div key={i.id} className="mini" style={i.course ? {} : { gridTemplateColumns: '1fr auto' }}>{i.course && <Cover course={i.course} />}<div><h3>{i.title}</h3><p className="mute small">{i.course ? person(i.course.teacher)?.name : 'Opens every course while active'}</p></div><div className="row"><span className="price">{inr(i.price)}</span><IconBtn label={`Remove ${i.title}`} icon={Trash2} onClick={() => act.removeFromCart(i.id)} /></div></div>)}</div>
    <div className="card stack"><h3>Order summary</h3>
      {q.coupon ? <div className="row between"><span className="strong">{q.coupon.code} applied</span><button type="button" className="link" onClick={act.clearCoupon}>Remove</button></div> : <form className="row" style={{ alignItems: 'start', flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); const x = act.applyCoupon(code); setErr(x); if (!x) setCode('') }}><div className="grow"><Field label="Coupon code" error={err} hint="Try WELCOME10"><input value={code} onChange={(e) => setCode(e.target.value)} /></Field></div><Btn kind="soft" type="submit" style={{ marginTop: 30 }}>Apply</Btn></form>}
      <Summary q={q} /><Btn wide to="/checkout">Go to checkout</Btn></div></div></div>
}

export function CheckoutPage() {
  const { quote, act, s } = useStore(), q = quote(), [how, setHow] = useState('UPI'), [paid, setPaid] = useState(null), [busy, setBusy] = useState(false)
  if (paid) return <div className="wrap page"><div className="stack center" style={{ maxWidth: 560, marginInline: 'auto' }}><CheckCircle2 size={60} color="var(--ok)" aria-hidden /><h1>Payment complete</h1><p className="lead">Order {paid.id} for {rupees(paid.total)}. {paid.items.some((i) => i.type === 'plan') ? 'Your plan is active now.' : 'Your courses are ready.'}</p><div className="row" style={{ justifyContent: 'center' }}>{paid.items.find((i) => i.type === 'course') ? <Btn to={`/learn/${paid.items.find((i) => i.type === 'course').id}`}>Start learning</Btn> : <Btn to="/courses">Choose a course</Btn>}<Btn kind="line" to="/student/orders">View order</Btn></div></div></div>
  if (!q.items.length) return <Navigate to="/cart" replace />
  const pay = () => { setBusy(true); setTimeout(() => setPaid(act.checkout(how)), 900) }
  return <div className="wrap page"><Head level="h1" title="Checkout" /><div className="split"><div className="stack"><h3>How would you like to pay?</h3>{[['UPI', 'Any UPI app'], ['Card', 'Credit or debit card'], ['Net banking', 'All major banks']].map(([k, t]) => <label key={k} className="pick"><input type="radio" name="pay" checked={how === k} onChange={() => setHow(k)} /><span>{k}<span className="small mute" style={{ display: 'block', fontWeight: 400 }}>{t}</span></span></label>)}<p className="card small" style={{ background: 'var(--gold-wash)', border: 0, color: '#4a3200' }}>Demo checkout: no money is taken and no card details are asked for. A payment gateway would open here.</p></div>
    <div className="card stack"><h3>Your order</h3>{q.items.map((i) => <div key={i.id} className="row between" style={{ flexWrap: 'nowrap' }}><span>{i.title}</span><span>{rupees(i.price)}</span></div>)}<Summary q={q} /><Btn wide disabled={busy} onClick={pay}>{busy ? 'Processing' : `Pay ${rupees(q.total)}`}</Btn>{!s.coupon && <Link className="small" to="/cart">Have a coupon?</Link>}</div></div></div>
}

export function ProfilePage() {
  const { user, act, plan } = useStore(), [v, f] = useForm({ name: user.name, phone: user.phone ?? '', title: user.title ?? '', bio: user.bio ?? '' }), [err, setErr] = useState('')
  return <div className="wrap page"><div className="stack l" style={{ maxWidth: 720 }}><div className="row" style={{ gap: 20 }}><Avatar name={user.name} big /><div><h1>{user.name}</h1><p className="mute">{user.email}</p></div></div>
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (v.name.trim().length < 2) return setErr('Enter your full name.'); setErr(''); act.saveProfile({ ...v, name: v.name.trim() }); act.toast('Profile saved') }}><div className="pair"><Field label="Full name" error={err} hint={user.role === 'student' ? 'Printed on your certificates' : undefined}><input autoComplete="name" {...f('name')} /></Field><Field label="Phone"><input type="tel" autoComplete="tel" {...f('phone')} /></Field></div>{user.role === 'teacher' && <><Field label="Subjects you teach"><input {...f('title')} /></Field><Field label="About you" hint="Shown on your public teacher page"><textarea {...f('bio')} /></Field></>}<div><Btn type="submit">Save profile</Btn></div></form>
    {user.role === 'student' && <div className="card row between"><div><h3>{plan ? 'Plus is active' : 'Free plan'}</h3><p className="mute">{plan ? `Until ${day(plan.until)}` : 'Plus opens every course.'}</p></div><Btn kind="line" to="/plans">{plan ? 'See plans' : 'Compare plans'}</Btn></div>}</div></div>
}

export function NotificationsPage() {
  const { inbox, act } = useStore()
  return <div className="wrap page"><div style={{ maxWidth: 780 }}><Head level="h1" title="Notifications">{inbox.some((n) => !n.read) && <Btn size="sm" kind="line" onClick={() => act.readInbox()}>Mark all as read</Btn>}</Head>{inbox.length ? <div className="card divide">{inbox.map((n) => <div key={n.id} className="row" style={{ flexWrap: 'nowrap' }}>{!n.read && <span className="dot" style={{ animation: 'none', flex: 'none' }} />}<div className="grow"><Link to={n.link} onClick={() => act.readInbox(n.id)} className={n.read ? '' : 'strong'}>{n.text}</Link><p className="mute small">{day(n.at)}, {time(n.at)}</p></div></div>)}</div> : <Empty title="No notifications yet" text="Answers, class changes and receipts will appear here." />}</div></div>
}
