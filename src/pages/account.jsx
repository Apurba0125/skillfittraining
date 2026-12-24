import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { day, homeFor, time, useStore } from '../store'
import { Avatar, Btn, Empty, Field, Head } from '../components/ui'
import { Desk } from '../components/Cover'
import { emailOk, useForm } from '../components/bits'
import { Plane } from '../components/Plane'
import { Portrait } from '../components/decor'
import { ProfilePhoto } from '../components/Picture'

const Side = () => { const { published } = useStore(); return <div className="pic"><Plane /><Desk courses={[published[1], published[5], published[3]].filter(Boolean)} /></div> }
const safeNext = (n) => (n && n.startsWith('/') && !n.startsWith('//') ? n : null)

export function LoginPage() {
  const { act, user, s } = useStore(), [sp] = useSearchParams()
  const [v, f] = useForm({ login: '', password: '' }), [err, setErr] = useState({}), [busy, setBusy] = useState(false)
  const next = safeNext(sp.get('next'))
  if (user) return <Navigate to={user.mustChange ? '/set-password' : next ?? homeFor(user.role)} replace />
  const send = async (e) => {
    e.preventDefault(); const x = {}; if (!v.login.trim()) x.login = 'Enter your email, mobile number or user ID.'; if (!v.password) x.password = 'Enter your password.'; setErr(x)
    if (Object.keys(x).length) return
    setBusy(true); const r = await act.login(v.login.trim(), v.password); setBusy(false)
    if (r.error) setErr({ [r.field === 'password' ? 'password' : 'login']: r.error })
  }
  return <div className="auth"><div><div className="box stack l"><div className="stack s"><h1>Log in</h1><p>New here? <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Register</Link></p></div>
    <form className="stack" onSubmit={send} noValidate><Field label="Email, mobile number or user ID" error={err.login} hint="Your user ID (such as SFS123456) is in the email we sent after your first payment."><input autoComplete="username" {...f('login')} /></Field><Field label="Password" error={err.password}><input type="password" autoComplete="current-password" {...f('password')} /></Field><Btn wide type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</Btn><Link to="/forgot">Forgot your password?</Link></form>
    {s.demo && <div className="card stack s" style={{ background: 'var(--quiet)' }}><h4>Try the demo</h4><p className="small">Open a sample account with one click. These buttons appear only while the server runs in demo mode.</p><div className="row">{['student', 'teacher', 'admin'].map((r) => <Btn key={r} size="sm" kind="line" onClick={() => act.demoLogin(r)}>{r[0].toUpperCase() + r.slice(1)}</Btn>)}</div></div>}</div></div><Side /></div>
}

/* One contact detail to verify with a code: email or mobile number */
function Verify({ channel, label, type, auto, hint }) {
  const { act, signup } = useStore()
  const done = signup[`${channel}Ok`], sentTo = signup[channel]
  const [to, setTo] = useState(sentTo), [code, setCode] = useState(''), [sent, setSent] = useState(!!sentTo && !done)
  const [err, setErr] = useState(''), [dev, setDev] = useState(''), [busy, setBusy] = useState(false)
  const send = async () => {
    const x = channel === 'email' ? (emailOk(to.trim()) ? '' : 'Enter an email such as name@example.com.') : (/^(\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}$/.test(to.trim()) ? '' : 'Enter a 10-digit mobile number.')
    if (x) return setErr(x)
    setBusy(true); const r = await act.sendCode(channel, to.trim()); setBusy(false)
    if (r.error) return setErr(r.error)
    setErr(''); setSent(true); setCode(''); setDev(r.devCode ?? '')
  }
  const check = async (e) => {
    e.preventDefault(); if (!/^\d{6}$/.test(code.trim())) return setErr('Enter the 6-digit code.')
    setBusy(true); const r = await act.checkCode(channel, code.trim()); setBusy(false)
    if (r.error) return setErr(r.error)
    setErr(''); setDev('')
  }
  if (done) return <div className="verified"><CheckCircle2 size={22} aria-hidden /><span><span className="strong">{label} verified</span><span className="small mute" style={{ display: 'block' }}>{channel === 'mobile' ? '+91 ' : ''}{sentTo}</span></span></div>
  return <div className="stack s">
    {!sent ? <form className="code-row" onSubmit={(e) => { e.preventDefault(); send() }} noValidate><Field label={label} error={err} hint={hint}><input type={type} autoComplete={auto} inputMode={channel === 'mobile' ? 'tel' : 'email'} value={to} onChange={(e) => setTo(e.target.value)} /></Field><Btn type="submit" kind="line" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</Btn></form>
      : <form className="code-row" onSubmit={check} noValidate><Field label={`Code sent to ${channel === 'mobile' ? '+91 ' : ''}${sentTo || to}`} error={err} hint={`It expires in 10 minutes.`}><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} /></Field><Btn type="submit" disabled={busy}>{busy ? 'Checking…' : 'Verify'}</Btn></form>}
    {dev && <p className="hint-box small" role="status"><b>Development mode:</b> the code is <b>{dev}</b>. It is shown here because {channel === 'email' ? 'email' : 'SMS'} sending is not set up yet; on the live site it is only {channel === 'email' ? 'emailed' : 'sent by SMS'}.</p>}
    {sent && <p className="small"><button type="button" className="linkish" onClick={send} disabled={busy}>Send a new code</button> · <button type="button" className="linkish" onClick={() => { setSent(false); setErr(''); setDev('') }}>Change {channel === 'mobile' ? 'number' : 'email'}</button></p>}
  </div>
}

const Step = ({ n, title, on, children }) => <li className={`reg-step${on ? ' on' : ''}`}><span className="num" aria-hidden>{n}</span><div className="stack s grow"><h2 className="h4">{title}</h2>{children}</div></li>

export function RegisterPage() {
  const { act, user, signup, cart } = useStore(), [sp] = useSearchParams(), go = useNavigate()
  const [name, setName] = useState(signup.name), [err, setErr] = useState('')
  const next = safeNext(sp.get('next')) ?? (cart.length ? '/cart' : '/courses')
  if (user) return <Navigate to={homeFor(user.role)} replace />
  const both = signup.emailOk && signup.mobileOk
  const finish = async (e) => {
    e.preventDefault(); if (name.trim().length < 2) return setErr('Enter your full name, as it should appear on certificates.')
    const r = await act.register(name.trim()); if (r.error) return setErr(r.error)
    go(next)
  }
  return <div className="auth"><div><div className="box stack l"><div className="stack s"><h1>Register</h1><p>Verify your email and mobile number, then choose your courses. Your account is created when your payment goes through, and we email your user ID and password.</p><p className="small">Already have an account? <Link to="/login">Log in</Link></p></div>
    {signup.done ? <div className="card stack" style={{ background: 'var(--quiet)' }}><h2 className="h4">You are registered, {signup.name}</h2><p className="small">Email {signup.email} · Mobile +91 {signup.mobile}</p><p>Add courses to your cart and pay. Your login details arrive by email straight after.</p><div className="row"><Btn to={cart.length ? '/cart' : '/courses'}>{cart.length ? `Go to cart (${cart.length})` : 'Choose courses'}</Btn><Btn kind="line" onClick={() => act.restartRegistration()}>Start again</Btn></div></div>
      : <ol className="reg-steps">
        <Step n="1" title="Your email" on={!signup.emailOk}><Verify channel="email" label="Email" type="email" auto="email" hint="Your login details and receipts are sent here." /></Step>
        <Step n="2" title="Your mobile number" on={signup.emailOk && !signup.mobileOk}><Verify channel="mobile" label="Mobile number" type="tel" auto="tel" hint="10 digits. We send a code by SMS." /></Step>
        <Step n="3" title="Your name" on={both}>{both ? <form className="stack s" onSubmit={finish} noValidate><Field label="Full name" error={err} hint="Printed on your certificates."><input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} /></Field><div><Btn type="submit">Continue to courses</Btn></div></form> : <p className="small mute">After both are verified.</p>}</Step>
      </ol>}
    <p className="small mute">By registering you accept the <Link to="/terms">terms and privacy notice</Link>. Teachers are added by the SkillFit administrator; to teach with us, <Link to="/contact?topic=Teaching">write to us</Link>.</p></div></div><Side /></div>
}

export function SetPasswordPage() {
  const { act, user } = useStore(), go = useNavigate()
  const [v, f] = useForm({ password: '', again: '' }), [err, setErr] = useState({}), [busy, setBusy] = useState(false)
  if (!user) return <Navigate to="/login" replace />
  if (!user.mustChange) return <Navigate to={homeFor(user.role)} replace />
  const send = async (e) => {
    e.preventDefault(); const x = {}
    if (v.password.length < 8) x.password = 'Use at least 8 characters.'; else if (v.password !== v.again) x.again = 'The two passwords are different.'
    if (Object.keys(x).length) return setErr(x)
    setBusy(true); const r = await act.setPassword(v.password); setBusy(false)
    if (r.error) return setErr({ password: r.error })
    act.toast('Your password is set. Welcome!'); go(homeFor(user.role))
  }
  return <div className="auth"><div><div className="box stack l"><div className="stack s"><h1>Choose your password</h1><p>Welcome, {user.name}. You logged in with the password from our email. Choose your own to open your courses.</p><p className="small mute">Your user ID: <b>{user.code}</b></p></div>
    <form className="stack" onSubmit={send} noValidate><Field label="New password" error={err.password} hint="At least 8 characters, not a common password, and not the one we emailed."><input type="password" autoComplete="new-password" {...f('password')} /></Field><Field label="Type it again" error={err.again}><input type="password" autoComplete="new-password" {...f('again')} /></Field><Btn wide type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</Btn></form>
    <button type="button" className="linkish small" onClick={async () => { await act.logout(); go('/') }}>Log out</button></div></div><Side /></div>
}

export function ForgotPage() {
  return <div className="auth"><div><div className="box stack"><h1>Forgot your password?</h1><p>An administrator can reset it. Write to us from the <Link to="/contact?topic=Password">contact page</Link> with your user ID, email or mobile number. We will email you a new password, and you choose your own when you log in.</p><div className="row"><Btn to="/contact?topic=Password">Contact us</Btn><Btn kind="line" to="/login">Back to log in</Btn></div></div></div><Side /></div>
}

export function ProfilePage() {
  const { user, act } = useStore(), [v, f] = useForm({ name: user.name, title: user.title ?? '', bio: user.bio ?? '' }), [err, setErr] = useState({}), [photo, setPhoto] = useState(user.photo ?? null)
  const [pw, pf, setPw] = useForm({ current: '', password: '' }), [pwErr, setPwErr] = useState({})
  const save = async (e) => {
    e.preventDefault(); if (v.name.trim().length < 2) return setErr({ name: 'Enter your full name.' })
    const r = await act.saveProfile({ ...v, name: v.name.trim(), photo })
    if (r.error) return setErr({ [r.field ?? 'name']: r.error })
    setPhoto(r.state?.users.find((x) => x.id === user.id)?.photo ?? null); setErr({}); act.toast('Profile saved')
  }
  const change = async (e) => {
    e.preventDefault(); if (pw.password.length < 8) return setPwErr({ password: 'Use at least 8 characters.' })
    const r = await act.setPassword(pw.password, pw.current)
    if (r.error) return setPwErr({ [r.field === 'current' ? 'current' : 'password']: r.error })
    setPwErr({}); setPw({ current: '', password: '' }); act.toast('Password changed')
  }
  return <div className="wrap page"><div className="stack l" style={{ maxWidth: 720 }}><div className="row" style={{ gap: 20 }}>{user.role === 'teacher' ? <Portrait id={user.id} size={84} /> : <Avatar name={user.name} photo={user.photo} big />}<div><h1>{user.name}</h1><p className="mute">{user.email}</p></div></div>
    <div className="card stack s"><h2 className="h4">Your login details</h2><dl className="facts-list"><dt>User ID</dt><dd>{user.code}</dd><dt>Email</dt><dd>{user.email}</dd><dt>Mobile</dt><dd>{user.mobile ? `+91 ${user.mobile}` : '–'}</dd></dl><p className="small mute">You can log in with any of these. They were verified, so to change your email or mobile number, <Link to="/contact?topic=Account">ask an administrator</Link>.</p></div>
    <form className="card stack" onSubmit={save} noValidate><Field label="Full name" error={err.name} hint={user.role === 'student' ? 'Printed on your certificates' : undefined}><input autoComplete="name" {...f('name')} /></Field><ProfilePhoto image={photo} set={setPhoto} teacher={user.role === 'teacher'} />{user.role === 'teacher' && <><Field label="Subjects you teach"><input {...f('title')} /></Field><Field label="About you" hint="Shown on your public teacher page"><textarea {...f('bio')} /></Field></>}<div><Btn type="submit">Save profile</Btn></div></form>
    <form className="card stack" onSubmit={change} noValidate><h2 className="h4">Change your password</h2><div className="pair"><Field label="Current password" error={pwErr.current}><input type="password" autoComplete="current-password" {...pf('current')} /></Field><Field label="New password" error={pwErr.password} hint="At least 8 characters."><input type="password" autoComplete="new-password" {...pf('password')} /></Field></div><div><Btn type="submit" kind="line">Change password</Btn></div></form></div></div>
}

export function NotificationsPage() {
  const { inbox, act } = useStore()
  return <div className="wrap page"><div style={{ maxWidth: 780 }}><Head level="h1" title="Notifications">{inbox.some((n) => !n.read) && <Btn size="sm" kind="line" onClick={() => act.readInbox()}>Mark all as read</Btn>}</Head>{inbox.length ? <div className="card divide">{inbox.map((n) => <div key={n.id} className="row" style={{ flexWrap: 'nowrap' }}>{!n.read && <span className="dot" style={{ animation: 'none', flex: 'none' }} />}<div className="grow">{n.link.startsWith('/manage') ? <a href={n.link} onClick={() => act.readInbox(n.id)} className={n.read ? '' : 'strong'}>{n.text}</a> : <Link to={n.link} onClick={() => act.readInbox(n.id)} className={n.read ? '' : 'strong'}>{n.text}</Link>}<p className="mute small">{day(n.at)}, {time(n.at)}</p></div></div>)}</div> : <Empty title="No notifications yet" text="Answers, class changes and receipts will appear here." />}</div></div>
}
