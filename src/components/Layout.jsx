import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bot, CircleHelp, Clapperboard, Award, BarChart3, Bell, BookOpen, Building2, CalendarDays, ChevronDown, ClipboardCheck, GraduationCap, Heart, Home, LogOut, Mail, MapPin, Menu, MessageCircleQuestion, Receipt, Search, ShieldCheck, ShoppingCart, UserRound, Users, X } from 'lucide-react'
import { homeFor, liveStatus, useStore, day } from '../store'
import { isOpen } from '../data/tests'
import { BRAND } from '../data/seed'
import { Mark } from './BrandMark'
import { Avatar, Btn, IconBtn } from './ui'
import { Portrait } from './decor'
import FooterScene from './FooterScene'
import HelpChat from './HelpChat'

export const Logo = () => (
  <Link to="/" className="logo" aria-label={`${BRAND.name} home`}><Mark /><span className="logo-words" aria-hidden><b>SKILL FIT</b><small>Training Academy</small></span></Link>
)

function Pop({ trigger, className = '', children }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc])
  useEffect(() => {
    if (!open) return
    const out = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus() } }
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc) }
  }, [open])
  return <div className="pop" ref={ref}>{trigger({ onClick: () => setOpen(!open), 'aria-expanded': open })}{open && <div className={`menu ${className}`}>{children}</div>}</div>
}

function SearchBox() {
  const [q, setQ] = useState('')
  const go = useNavigate()
  return (
    <form className="find" role="search" onSubmit={(e) => { e.preventDefault(); go(`/courses?q=${encodeURIComponent(q.trim())}`) }}>
      <Search size={19} aria-hidden /><input type="search" aria-label="Search courses" placeholder="Search courses" value={q} onChange={(e) => setQ(e.target.value)} />
    </form>
  )
}

const MAIN = [['/live', 'Live classes'], ['/offline', 'Offline classes'], ['/tests', 'Weekly tests'], ['/teachers', 'Teachers'], ['/about', 'About']]

function Header() {
  const { s, user, course, inbox, act, depts } = useStore()
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation(), go = useNavigate()
  useEffect(() => setDrawer(false), [loc])
  const unread = inbox.filter((n) => !n.read).length
  const certs = user?.role === 'student' ? Object.entries(s.learn[user.id] ?? {}).filter(([id, e]) => e.cert && course(id)) : []
  const leave = async () => { await act.logout(); go('/') }
  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Main">
          <Pop className="left big" trigger={(p) => <button type="button" {...p}>Courses <ChevronDown size={17} aria-hidden /></button>}>
            {depts.map((c) => <Link key={c.id} to={`/courses?cat=${c.id}`}><span className="swatch" style={{ background: c.color }} /><span>{c.name}<span className="small mute">{c.note}</span></span></Link>)}
            <Link to="/courses" style={{ gridColumn: '1/-1', color: 'var(--brand)', fontWeight: 600 }}>See all courses</Link>
          </Pop>
          {MAIN.map(([to, name]) => <NavLink key={to} to={to}>{name}</NavLink>)}
        </nav>
        <SearchBox />
        <span className="push" />
        {user ? (
          <>
            <Pop className="note" trigger={(p) => <IconBtn label="Notifications" icon={Bell} count={unread} {...p} />}>
              {inbox.length === 0 && <p style={{ padding: 14 }}>No notifications yet.</p>}
              {inbox.slice(0, 5).map((n) => { const In = n.link.startsWith('/manage') ? 'a' : Link, at = In === 'a' ? { href: n.link } : { to: n.link }; return <In key={n.id} {...at} onClick={() => act.readInbox(n.id)} style={{ alignItems: 'flex-start' }}>{!n.read && <span className="dot" style={{ marginTop: 8, animation: 'none', flex: 'none' }} />}<span>{n.text}<span className="small mute">{day(n.at)}</span></span></In> })}
              <Link to="/notifications" style={{ color: 'var(--brand)', fontWeight: 600 }}>See all notifications</Link>
            </Pop>
            <Pop trigger={(p) => <button type="button" className="icon-btn" aria-label="Your account" {...p}><Avatar name={user.name} photo={user.photo} /></button>}>
              <p style={{ padding: '8px 12px 12px' }}><span className="strong">{user.name}</span><span className="small mute" style={{ display: 'block' }}>{user.email}</span></p>
              <Link to={homeFor(user.role)}><Home size={19} aria-hidden />Dashboard</Link>
              <Link to="/profile"><UserRound size={19} aria-hidden />Profile</Link>
              {certs.slice(0, 3).map(([id, e]) => <Link key={id} to={`/certificate/${id}`}><Award size={19} aria-hidden style={{ flex: 'none' }} /><span>Certificate {e.cert}<span className="small mute">{course(id).title}</span></span></Link>)}
              {certs.length > 3 && <Link to="/student/certificates"><Award size={19} aria-hidden />All {certs.length} certificates</Link>}
              <Link to="/help"><BookOpen size={19} aria-hidden />User manual</Link>
              <button type="button" onClick={leave}><LogOut size={19} aria-hidden />Log out</button>
            </Pop>
          </>
        ) : <><Btn to="/login" kind="line" size="sm">Log in</Btn><Btn to="/register" size="sm">Register</Btn></>}
        {(!user || user.role === 'student') && <CartBtn />}
        <IconBtn className="only-s" label={drawer ? 'Close menu' : 'Open menu'} icon={drawer ? X : Menu} aria-expanded={drawer} onClick={() => setDrawer(!drawer)} />
      </div>
      {drawer && (
        <div className="wrap menu" style={{ position: 'static', height: 'auto', display: 'grid', boxShadow: 'none', border: 0, paddingBottom: 18, maxHeight: '78vh', overflowY: 'auto' }}>
          <SearchBoxMobile />
          <Link to="/courses">All courses</Link>
          {MAIN.map(([to, name]) => <Link key={to} to={to}>{name}</Link>)}
          <Link to="/help">User manual</Link>
          {!user && <><Link to="/login">Log in</Link><Link to="/register">Register</Link></>}
        </div>
      )}
    </header>
  )
}
function CartBtn() {
  const { cart } = useStore(), go = useNavigate()
  return <IconBtn label={cart.length ? `Cart, ${cart.length} ${cart.length === 1 ? 'course' : 'courses'}` : 'Cart'} icon={ShoppingCart} count={cart.length} onClick={() => go('/cart')} />
}
const SearchBoxMobile = () => <div style={{ paddingBottom: 8 }}><style>{'.menu .find{display:block!important;max-width:none}'}</style><SearchBox /></div>

function LiveBar() {
  const { live, user } = useStore()
  const l = live.find((x) => !x.offline && liveStatus(x) === 'live')
  if (!l || (user && user.role !== 'student')) return null
  return <div className="livebar"><div className="wrap"><span className="dot" /><span>Live now: {l.title}</span><Link to={`/live/${l.id}`}>Join class</Link></div></div>
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap cols">
        <div className="stack"><Logo /><p className="tagline">Learn · Develop · Excel</p><p style={{ maxWidth: '36ch' }}>Courses, live classes, weekly tests and certificates for school, college and work.</p><p>{BRAND.email}<br />{BRAND.phone}</p></div>
        <div><h3>Learn</h3>{[['/courses', 'All courses'], ['/live', 'Live classes'], ['/offline', 'Offline classes'], ['/tests', 'Weekly tests'], ['/verify', 'Verify a certificate']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
        <div><h3>{BRAND.name}</h3>{[['/about', 'About'], ['/teachers', 'Teachers'], ['/contact?topic=Teaching', 'Teach with us'], ['/register', 'Register']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
        <div><h3>Support</h3>{[['/help', 'User manual'], ['/contact', 'Contact'], ['/terms', 'Terms and privacy']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
      </div>
      <div className="wrap end"><span>© {new Date().getFullYear()} {BRAND.name}</span><span>Demo version: the people, courses and ratings shown are samples.</span></div>
      <FooterScene name={BRAND.name} />
    </footer>
  )
}

export function Layout({ bare }) {
  const { pathname, hash } = useLocation(), { user } = useStore()
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname, hash])
  // A first log in with the emailed password: nothing else opens until they choose their own
  if (user?.mustChange && pathname !== '/set-password') return <Navigate to="/set-password" replace />
  return <><a className="skip" href="#main">Skip to content</a>{!bare && <LiveBar />}<Header /><div id="main" tabIndex={-1} style={{ outline: 0 }} className="fade" key={pathname}><Outlet /></div>{!bare && <Footer />}{!bare && <HelpChat />}</>
}

const SIDE = {
  student: [['/student', Home, 'Overview'], ['/student/courses', BookOpen, 'My courses'], ['/student/tests', ClipboardCheck, 'Weekly tests'], ['/student/timetable', CalendarDays, 'Timetable'], ['/student/doubts', MessageCircleQuestion, 'Doubts'], ['/student/certificates', Award, 'Certificates'], ['/student/saved', Heart, 'Saved'], ['/student/purchases', Receipt, 'Purchases'], ['/student/help', CircleHelp, 'User manual']],
  teacher: [['/teach', Home, 'Overview'], ['/teach/courses', BookOpen, 'My courses'], ['/teach/videos', Clapperboard, 'Videos'], ['/teach/tests', ClipboardCheck, 'Weekly tests'], ['/teach/live', CalendarDays, 'Live classes'], ['/teach/offline', MapPin, 'Offline classes'], ['/teach/doubts', MessageCircleQuestion, 'Doubts'], ['/teach/help', CircleHelp, 'User manual']],
  // Administrators manage everything from these pages inside the website
  admin: [['/admin', BarChart3, 'Overview'], ['/admin/departments', Building2, 'Departments'], ['/admin/courses', BookOpen, 'Courses'], ['/admin/videos', Clapperboard, 'Videos'], ['/admin/tests', ClipboardCheck, 'Weekly tests'], ['/admin/enrolments', GraduationCap, 'Enrolments'], ['/admin/payments', Receipt, 'Payments'], ['/admin/users', Users, 'Users and teachers'], ['/admin/doubts', MessageCircleQuestion, 'Doubts'], ['/admin/live', CalendarDays, 'Live classes'], ['/admin/offline', MapPin, 'Offline classes'], ['/admin/messages', Mail, 'Messages'], ['/admin/chat', Bot, 'Chat answers'], ['/admin/help', CircleHelp, 'User manual']],
}

/* Only the given role may open the pages inside. Signed-out visitors go to log in and come back. */
export function Need({ role, children }) {
  const { user } = useStore()
  const loc = useLocation()
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (role && user.role !== role) return (
    <div className="wrap page"><div className="empty"><h1>This page is for {role}s</h1><p>You are logged in as a {user.role}. Each account sees only its own work.</p><Btn to={homeFor(user.role)}>Go to your dashboard</Btn></div></div>
  )
  return children ?? <Outlet />
}

export function Shell({ role }) {
  const { user, s, attemptOf, mine, allOrders } = useStore()
  if (user?.role !== role) return <Need role={role} />
  const own = s.courses.filter((c) => c.teacher === user.id).map((c) => c.id)
  const counts = {
    '/student/tests': role === 'student' ? s.tests.filter((t) => isOpen(t) && mine(t.course) && !attemptOf(t.id)).length : 0,
    '/teach/doubts': s.doubts.filter((d) => !d.answer && own.includes(d.course)).length,
    '/admin/courses': role === 'admin' ? s.courses.filter((c) => c.status === 'review').length : 0,
    '/teach/videos': role === 'teacher' ? s.courses.filter((c) => own.includes(c.id)).flatMap((c) => c.modules.flatMap((m) => m.lessons)).filter((l) => l.videoStatus === 'rejected').length : 0,
    '/admin/videos': role === 'admin' ? s.courses.filter((c) => c.status !== 'draft').flatMap((c) => c.modules.flatMap((m) => m.lessons)).filter((l) => l.videoStatus === 'pending').length : 0,
    '/admin/payments': role === 'admin' ? allOrders.filter((o) => o.status === 'review').length : 0,
    '/admin/doubts': role === 'admin' ? s.doubts.filter((d) => !d.answer).length : 0,
    '/admin/messages': s.messages.filter((m) => !m.done).length,
  }
  return (
    <div className="office"><div className="wrap page shell">
      <nav className="side" aria-label={`${role} dashboard`}>
        <div className="me">{role === 'teacher' ? <Portrait id={user.id} size={44} /> : <Avatar name={user.name} photo={user.photo} />}<span><span className="strong">{user.name}</span><span className="small mute" style={{ display: 'block', textTransform: 'capitalize' }}>{role}</span></span></div>
        {SIDE[role].map(([to, Icon, name], i) => <NavLink key={to} to={to} end={i === 0}><Icon size={20} aria-hidden />{name}{counts[to] > 0 && <span className="count">{counts[to]}</span>}</NavLink>)}
        {role === 'admin' && s.adminUrl && <a className="side-out" href={s.adminUrl}><ShieldCheck size={20} aria-hidden />Django admin panel</a>}
      </nav>
      <main><Outlet /></main>
    </div></div>
  )
}
