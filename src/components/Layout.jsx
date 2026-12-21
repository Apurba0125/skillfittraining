import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Award, BarChart3, Bell, BookOpen, CalendarDays, ChevronDown, ClipboardCheck, CreditCard, Heart, Home, IndianRupee, LogOut, Mail, Menu, MessageCircleQuestion, Search, ShoppingBag, Tag, UserRound, Users, X } from 'lucide-react'
import { homeFor, liveStatus, useStore, day } from '../store'
import { CATEGORIES } from '../data/courses'
import { BRAND } from '../data/seed'
import { Avatar, Btn, IconBtn } from './ui'
import { Portrait } from './decor'
import FooterScene from './FooterScene'

export const Logo = () => (
  <Link to="/" className="logo"><svg viewBox="0 0 30 32" aria-hidden><rect x="1" y="1" width="28" height="30" rx="5" fill="#2f43cf" /><path d="M6 1H5a4 4 0 0 0-4 4v22a4 4 0 0 0 4 4h1Z" fill="#1c2a8f" /><rect x="10" y="7" width="14" height="11" rx="2" fill="#fff" /><path d="M12.500 11h9" stroke="#dc3552" strokeWidth="1.800" strokeLinecap="round" /><path d="M12.500 14.500h6" stroke="#c9cff3" strokeWidth="1.600" strokeLinecap="round" /></svg>{BRAND.name}</Link>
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

const MAIN = [['/live', 'Live classes'], ['/tests', 'Tests'], ['/plans', 'Plans'], ['/teachers', 'Teachers']]

function Header() {
  const { user, s, inbox, act } = useStore()
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation(), go = useNavigate()
  useEffect(() => setDrawer(false), [loc])
  const unread = inbox.filter((n) => !n.read).length
  const buyer = !user || user.role === 'student'
  const leave = () => { act.logout(); go('/') }
  return (
    <header className="top">
      <div className="wrap">
        <Logo />
        <nav className="nav" aria-label="Main">
          <Pop className="left big" trigger={(p) => <button type="button" {...p}>Courses <ChevronDown size={17} aria-hidden /></button>}>
            {CATEGORIES.map((c) => <Link key={c.id} to={`/courses?cat=${c.id}`}><span className="swatch" style={{ background: c.color }} /><span>{c.name}<span className="small mute">{c.note}</span></span></Link>)}
            <Link to="/courses" style={{ gridColumn: '1/-1', color: 'var(--blue)', fontWeight: 600 }}>See all courses</Link>
          </Pop>
          {MAIN.map(([to, name]) => <NavLink key={to} to={to}>{name}</NavLink>)}
        </nav>
        <SearchBox />
        <span className="push" />
        {buyer && <Link to="/cart" className="icon-btn" aria-label={`Cart, ${s.cart.length} items`}><ShoppingBag size={21} aria-hidden />{s.cart.length > 0 && <span className="count">{s.cart.length}</span>}</Link>}
        {user ? (
          <>
            <Pop className="note" trigger={(p) => <IconBtn label="Notifications" icon={Bell} count={unread} {...p} />}>
              {inbox.length === 0 && <p style={{ padding: 14 }}>No notifications yet.</p>}
              {inbox.slice(0, 5).map((n) => <Link key={n.id} to={n.link} onClick={() => act.readInbox(n.id)} style={{ alignItems: 'flex-start' }}>{!n.read && <span className="dot" style={{ marginTop: 8, animation: 'none', flex: 'none' }} />}<span>{n.text}<span className="small mute">{day(n.at)}</span></span></Link>)}
              <Link to="/notifications" style={{ color: 'var(--blue)', fontWeight: 600 }}>See all notifications</Link>
            </Pop>
            <Pop trigger={(p) => <button type="button" className="icon-btn" aria-label="Your account" {...p}><Avatar name={user.name} /></button>}>
              <p style={{ padding: '8px 12px 12px' }}><span className="strong">{user.name}</span><span className="small mute" style={{ display: 'block' }}>{user.email}</span></p>
              <Link to={homeFor(user.role)}><Home size={19} aria-hidden />Dashboard</Link>
              <Link to="/profile"><UserRound size={19} aria-hidden />Profile</Link>
              <Link to="/help"><BookOpen size={19} aria-hidden />User manual</Link>
              <button type="button" onClick={leave}><LogOut size={19} aria-hidden />Log out</button>
            </Pop>
          </>
        ) : <><Btn to="/login" kind="line" size="sm">Log in</Btn><Btn to="/signup" size="sm">Sign up</Btn></>}
        <IconBtn className="only-s" label={drawer ? 'Close menu' : 'Open menu'} icon={drawer ? X : Menu} aria-expanded={drawer} onClick={() => setDrawer(!drawer)} />
      </div>
      {drawer && (
        <div className="wrap menu" style={{ position: 'static', height: 'auto', display: 'grid', boxShadow: 'none', border: 0, paddingBottom: 18, maxHeight: '78vh', overflowY: 'auto' }}>
          <SearchBoxMobile />
          <Link to="/courses">All courses</Link>
          {MAIN.map(([to, name]) => <Link key={to} to={to}>{name}</Link>)}
          <Link to="/help">User manual</Link>
          {!user && <><Link to="/login">Log in</Link><Link to="/signup">Sign up</Link></>}
        </div>
      )}
    </header>
  )
}
const SearchBoxMobile = () => <div style={{ paddingBottom: 8 }}><style>{'.menu .find{display:block!important;max-width:none}'}</style><SearchBox /></div>

function LiveBar() {
  const { live, user } = useStore()
  const l = live.find((x) => liveStatus(x) === 'live')
  if (!l || (user && user.role !== 'student')) return null
  return <div className="livebar"><div className="wrap"><span className="dot" /><span>Live now: {l.title}</span><Link to={`/live/${l.id}`}>Join class</Link></div></div>
}

function Footer() {
  return (
    <footer className="foot">
      <div className="wrap cols">
        <div className="stack"><Logo /><p style={{ maxWidth: '36ch' }}>Courses, live classes, practice tests and certificates for school, college and work.</p><p>{BRAND.email}<br />{BRAND.phone}</p></div>
        <div><h3>Learn</h3>{[['/courses', 'All courses'], ['/live', 'Live classes'], ['/tests', 'Practice tests'], ['/plans', 'Plans']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
        <div><h3>{BRAND.name}</h3>{[['/about', 'About'], ['/teachers', 'Teachers'], ['/signup?role=teacher', 'Teach with us'], ['/contact', 'Contact']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
        <div><h3>Support</h3>{[['/help', 'User manual'], ['/verify', 'Verify a certificate'], ['/ui-kit', 'UI components'], ['/terms', 'Terms and privacy']].map(([a, b]) => <div key={a}><Link to={a}>{b}</Link></div>)}</div>
      </div>
      <div className="wrap end"><span>© {new Date().getFullYear()} {BRAND.name}</span><span>Demo version: the people, courses, ratings and prices shown are samples.</span></div>
      <FooterScene name={BRAND.name} />
    </footer>
  )
}

export function Layout({ bare }) {
  const { pathname, hash } = useLocation()
  useEffect(() => { if (!hash) window.scrollTo({ top: 0, behavior: 'instant' }) }, [pathname, hash])
  return <><a className="skip" href="#main">Skip to content</a>{!bare && <LiveBar />}<Header /><div id="main" tabIndex={-1} style={{ outline: 0 }} className="fade" key={pathname}><Outlet /></div>{!bare && <Footer />}</>
}

const SIDE = {
  student: [['/student', Home, 'Overview'], ['/student/courses', BookOpen, 'My courses'], ['/student/timetable', CalendarDays, 'Timetable'], ['/student/results', ClipboardCheck, 'Test results'], ['/student/doubts', MessageCircleQuestion, 'Doubts'], ['/student/certificates', Award, 'Certificates'], ['/student/saved', Heart, 'Saved'], ['/student/orders', CreditCard, 'Orders']],
  teacher: [['/teach', Home, 'Overview'], ['/teach/courses', BookOpen, 'My courses'], ['/teach/live', CalendarDays, 'Live classes'], ['/teach/doubts', MessageCircleQuestion, 'Doubts'], ['/teach/earnings', IndianRupee, 'Earnings']],
  admin: [['/admin', BarChart3, 'Overview'], ['/admin/users', Users, 'Users'], ['/admin/courses', BookOpen, 'Courses'], ['/admin/orders', CreditCard, 'Orders'], ['/admin/coupons', Tag, 'Coupons'], ['/admin/messages', Mail, 'Messages']],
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
  const { user, s } = useStore()
  if (user?.role !== role) return <Need role={role} />
  const own = s.courses.filter((c) => c.teacher === user.id).map((c) => c.id)
  const counts = {
    '/teach/doubts': s.doubts.filter((d) => !d.answer && own.includes(d.course)).length,
    '/admin/courses': s.courses.filter((c) => c.status === 'review').length,
    '/admin/messages': s.messages.filter((m) => !m.done).length,
  }
  return (
    <div className="office"><div className="wrap page shell">
      <nav className="side" aria-label={`${role} dashboard`}>
        <div className="me">{role === 'teacher' ? <Portrait id={user.id} size={44} /> : <Avatar name={user.name} />}<span><span className="strong">{user.name}</span><span className="small mute" style={{ display: 'block', textTransform: 'capitalize' }}>{role}</span></span></div>
        {SIDE[role].map(([to, Icon, name], i) => <NavLink key={to} to={to} end={i === 0}><Icon size={20} aria-hidden />{name}{counts[to] > 0 && <span className="count">{counts[to]}</span>}</NavLink>)}
      </nav>
      <main><Outlet /></main>
    </div></div>
  )
}
