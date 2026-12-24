import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { allLessons } from './data/courses'
import { call } from './api'

// All app data comes from the SkillFit server (Django, in /backend). Each action sends one change
// to the API, which answers with the updated data, so every page shows what is stored in MySQL.

const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

export const newId = (p = 'x') => p + Math.random().toString(36).slice(2, 9)
export const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const time = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
export const hours = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60 ? (min % 60) + ' min' : ''}`.trim())
export const isUrl = (u) => /^https?:\/\/\S+$/i.test(u || '')
export const liveStatus = (l) => {
  const s = new Date(l.start).getTime(), t = Date.now()
  return t < s ? 'upcoming' : t < s + l.min * 60000 ? 'live' : 'ended'
}
export const rupees = (n) => (n > 0 ? '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : 'Free')
export const homeFor = (role) => ({ student: '/student', teacher: '/teach', admin: '/admin' })[role] ?? '/'

function Waiting({ failed, retry }) {
  return <div className="wrap page"><div className="empty" role={failed ? 'alert' : 'status'}>{failed
    ? <><h1>Cannot reach the SkillFit server</h1><p>Start it with <code>npm run api</code> (and MySQL), then try again.</p><button type="button" className="btn" onClick={retry}>Try again</button></>
    : <p className="mute">Loading…</p>}</div></div>
}

export function StoreProvider({ children }) {
  const [s, setS] = useState(null), [failed, setFailed] = useState(false)
  const [toasts, setToasts] = useState([])
  const noteTimers = useRef({})

  const refresh = useCallback(async () => {
    const r = await call('state', null, 'GET')
    if (r.error) { setFailed(true); return }
    setFailed(false); setS(r)
  }, [])
  useEffect(() => { refresh() }, [refresh])
  // Pick up changes made elsewhere (another tab, a teacher, the admin panel) when the page is shown again
  useEffect(() => { const f = () => document.visibilityState === 'visible' && refresh(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f) }, [refresh])

  const toast = useCallback((text) => {
    const id = newId('t')
    setToasts((t) => [...t.slice(-2), { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  if (!s) return <Waiting failed={failed} retry={refresh} />

  const user = s.users.find((u) => u.id === s.uid && u.status === 'active') ?? null
  const uid = user?.id
  const live = s.live
  const course = (id) => s.courses.find((c) => c.id === id)
  const person = (id) => s.users.find((u) => u.id === id)
  const mine = (id) => (uid ? s.learn[uid]?.[id] : undefined)
  const test = (id) => s.tests.find((t) => t.id === id)
  const attemptOf = (id, who = uid) => s.attempts.find((a) => a.test === id && a.uid === who)
  const dept = (id) => s.departments.find((d) => d.id === id)
  const pct = (id, who = uid) => {
    const c = course(id), e = s.learn[who]?.[id]
    if (!c || !e) return 0
    const quizzes = c.modules.filter((m) => m.quiz?.count), all = allLessons(c), total = all.length + quizzes.length
    return total ? Math.round(((all.filter((l) => e.done.includes(l.id)).length + quizzes.filter((m) => e.modules?.[m.id]?.passed).length) / total) * 100) : 0
  }

  // Sends a change. Returns the server's answer; on a problem, { error, field } and a toast unless asked not to.
  const send = async (path, body, { quiet } = {}) => {
    const r = await call(path, body)
    if (r.state) setS(r.state)
    if (r.error && !quiet) toast(r.error)
    return r
  }

  const act = {
    toast,
    refresh,
    login: (login, password) => send('auth/login', { login, password }, { quiet: true }),
    demoLogin: (role) => send('auth/demo', { role }),
    logout: () => send('auth/logout'),
    saveProfile: (data) => send('me', data, { quiet: true }),
    setPassword: (password, current) => send('auth/password', { password, current }, { quiet: true }),

    // Registering: verify the email and mobile number with codes, then the name. The account is made after the first payment.
    sendCode: (channel, to) => send('auth/otp/send', { channel, to }, { quiet: true }),
    checkCode: (channel, code) => send('auth/otp/verify', { channel, code }, { quiet: true }),
    register: (name) => send('auth/register', { name }, { quiet: true }),
    restartRegistration: () => send('auth/register/reset', {}, { quiet: true }),

    addToCart: (id) => send(`cart/${id}/add`),
    removeFromCart: (id) => send(`cart/${id}/remove`),
    checkout: () => send('checkout', {}, { quiet: true }),
    orderStatus: async (number) => { const r = await call(`orders/${encodeURIComponent(number)}`, null, 'GET'); if (r.state) setS(r.state); return r },

    enrol: (id) => send(`courses/${id}/enrol`),
    toggleSaved: (id) => send(`courses/${id}/save`),
    toggleReminder: (id) => send(`live/${id}/remind`),
    openLesson: (cid, lid) => { if (mine(cid) && mine(cid).last !== lid) send(`courses/${cid}/progress`, { lesson: lid, action: 'open' }, { quiet: true }) },
    // The player reports the parts it played. The answer is small until the lesson becomes complete.
    watch: async (cid, lid, ranges, duration, at) => {
      const r = await send(`courses/${cid}/progress`, { lesson: lid, action: 'watch', ranges, duration, at }, { quiet: true })
      if (r.watched != null && !r.state) setS((p) => { const c = p.learn[uid]?.[cid]; return c ? { ...p, learn: { ...p.learn, [uid]: { ...p.learn[uid], [cid]: { ...c, watched: { ...c.watched, [lid]: { pct: r.watched, at } } } } } } : p })
      return r
    },
    submitQuiz: (cid, mid, answers) => send(`courses/${cid}/quiz/${mid}`, { answers }),
    saveVideo: (lid, v) => send(`lessons/${lid}/video`, v, { quiet: true }),
    checkVideo: (lid, v) => send(`admin/lessons/${lid}/video`, v, { quiet: true }),
    setDone: (cid, lid, on) => send(`courses/${cid}/progress`, { lesson: lid, action: on ? 'done' : 'undo' }),
    // Notes save as the student types: shown at once, sent after a short pause
    setNote: (cid, lid, text) => {
      setS((p) => ({ ...p, learn: { ...p.learn, [uid]: { ...p.learn[uid], [cid]: { ...p.learn[uid][cid], notes: { ...p.learn[uid][cid].notes, [lid]: text } } } } }))
      clearTimeout(noteTimers.current[lid])
      noteTimers.current[lid] = setTimeout(() => call(`courses/${cid}/progress`, { lesson: lid, action: 'note', text }).then((r) => r.error && toast(r.error)), 700)
    },
    startTest: (id) => send(`tests/${id}/start`),
    saveAttempt: async ({ test: id, answers }) => { const r = await send(`tests/${id}/submit`, { answers }); return r.attempt ? { id: r.attempt } : r },
    askDoubt: (cid, lesson, text) => send(`courses/${cid}/doubts`, { lesson, text }),
    review: (cid, stars, text) => send(`courses/${cid}/review`, { stars, text }),
    readInbox: (id) => send('inbox/read', id ? { id } : {}, { quiet: true }),
    sendMessage: (m) => send('contact', m, { quiet: true }),

    saveCourse: (c, send_) => send(c.isNew ? 'courses' : `courses/${c.id}`, { ...c, send: send_ }, { quiet: true }),
    removeDraft: (id) => send(`courses/${id}/delete`),
    saveTest: (t) => send(t.isNew ? 'tests' : `tests/${t.id}`, t, { quiet: true }),
    removeTest: (id) => send(`tests/${id}/delete`),
    answerDoubt: (id, answer) => send(`doubts/${id}/answer`, { answer }),
    addLive: (l) => send('live', l, { quiet: true }),
    cancelLive: (l) => send(`live/${l.id}/cancel`),

    // The website's admin pages. Forms ask quietly and show the problem next to the field.
    addDept: (d) => send('admin/departments', d, { quiet: true }),
    saveDept: (id, d) => send(`admin/departments/${id}`, d, { quiet: true }),
    removeDept: (id) => send(`admin/departments/${id}/delete`),
    setCourseStatus: (id, status, note = '') => send(`admin/courses/${id}/status`, { status, note }),
    setPrice: (id, price) => send(`admin/courses/${id}/price`, { price }, { quiet: true }),
    publishTest: (id, published) => send(`admin/tests/${id}/publish`, { published }),
    removeAttempt: (id) => send(`admin/attempts/${id}/delete`),
    adminEnrol: (student, course) => send('admin/enrolments', { student, course }, { quiet: true }),
    removeEnrolment: (id) => send(`admin/enrolments/${id}/delete`),
    checkOrder: (n) => send(`admin/orders/${encodeURIComponent(n)}/check`),
    resendOrder: (n) => send(`admin/orders/${encodeURIComponent(n)}/resend`),
    openOrder: (n) => send(`admin/orders/${encodeURIComponent(n)}/open`),
    addUser: (u) => send('admin/users', u, { quiet: true }),
    saveUser: (id, u) => send(`admin/users/${id}`, u, { quiet: true }),
    setActive: (id, active) => send(`admin/users/${id}/active`, { active }),
    resetPassword: (id) => send(`admin/users/${id}/reset-password`),
    saveChat: (id, x) => send(id ? `admin/chat/${id}` : 'admin/chat', x, { quiet: true }),
    removeChat: (id) => send(`admin/chat/${id}/delete`),
    messageDone: (id, done) => send(`admin/messages/${id}/done`, { done }),
  }

  const value = {
    s, user, live, course, person, mine, pct, test, attemptOf, dept, act,
    depts: s.departments,
    published: s.courses.filter((c) => c.status === 'published'),
    saved: s.saved[uid] ?? [], reminders: s.reminders[uid] ?? [],
    inbox: s.inbox.filter((n) => n.to === uid),
    cart: s.cart.map(course).filter(Boolean),
    signup: s.signup,
    orders: s.orders,
    enrolments: s.enrolments ?? [], allOrders: s.allOrders ?? [],
  }
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}</div>
    </Ctx.Provider>
  )
}
