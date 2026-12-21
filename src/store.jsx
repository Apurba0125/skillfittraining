import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { seedState, seedLive, PLANS } from './data/seed'
import { allLessons } from './data/courses'

// All app data lives here and is kept in this browser (localStorage).
// To connect a real server, replace the bodies of these actions with API calls.

const KEY = 'skillfittraining-state-v1'
const OLD_KEYS = ['pathshala-state-v1', 'kaksha-state-v1'] // data saved under the platform's earlier names
const Ctx = createContext(null)
export const useStore = () => useContext(Ctx)

const load = () => {
  try {
    const old = OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean)
    if (old && !localStorage.getItem(KEY)) localStorage.setItem(KEY, old.replace(/@(pathshala|kaksha)\.test/g, '@skillfittraining.test').replace(/\b[PK]S-(?=\d{4})/g, 'SF-').replace(/\b[PK]C-(?=[0-9A-F]{6})/g, 'SC-'))
    OLD_KEYS.forEach((k) => localStorage.removeItem(k))
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...seedState(), ...JSON.parse(raw) }
  } catch { /* unreadable: start fresh */ }
  return seedState()
}
export const newId = (p = 'x') => p + Math.random().toString(36).slice(2, 9)
const now = () => new Date().toISOString()

export const inr = (n) => (n === 0 ? 'Free' : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }))
export const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })
export const day = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
export const time = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
export const hours = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60 ? (min % 60) + ' min' : ''}`.trim())
export const isUrl = (u) => /^https?:\/\/\S+$/i.test(u || '')
export const liveStatus = (l) => {
  const s = new Date(l.start).getTime(), t = Date.now()
  return t < s ? 'upcoming' : t < s + l.min * 60000 ? 'live' : 'ended'
}
export const homeFor = (role) => ({ student: '/student', teacher: '/teach', admin: '/admin' })[role] ?? '/'

export function StoreProvider({ children }) {
  const [s, setS] = useState(load)
  const [seeded] = useState(seedLive)
  const [toasts, setToasts] = useState([])

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage full or blocked */ } }, [s])

  const up = useCallback((fn) => setS((p) => ({ ...p, ...fn(p) })), [])
  const toast = useCallback((text) => {
    const id = newId('t')
    setToasts((t) => [...t.slice(-2), { id, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000)
  }, [])

  const user = s.users.find((u) => u.id === s.uid && u.status === 'active') ?? null
  const uid = user?.id
  const live = useMemo(
    () => [...seeded, ...s.live].filter((l) => !s.cancelled.includes(l.id)).sort((a, b) => a.start.localeCompare(b.start)),
    [seeded, s.live, s.cancelled],
  )

  const note = (to, text, link) => ({ id: newId('n'), to, text, link, at: now(), read: false })
  const course = (id) => s.courses.find((c) => c.id === id)
  const person = (id) => s.users.find((u) => u.id === id)
  const mine = (id) => (uid ? s.learn[uid]?.[id] : undefined)
  const plan = uid && s.plans[uid] && new Date(s.plans[uid].until) > new Date() ? s.plans[uid] : null
  const pct = (id, who = uid) => {
    const c = course(id), e = s.learn[who]?.[id]
    if (!c || !e) return 0
    const ls = allLessons(c)
    return ls.length ? Math.round((ls.filter((l) => e.done.includes(l.id)).length / ls.length) * 100) : 0
  }
  const quote = () => {
    const items = s.cart.map((i) => {
      if (i.type === 'plan') { const p = PLANS.find((x) => x.id === i.id); return p && { ...i, title: `${p.name} plan`, price: p.price } }
      const c = course(i.id); return c && { ...i, title: c.title, price: c.price, course: c }
    }).filter(Boolean)
    const sub = items.reduce((a, i) => a + i.price, 0)
    const coupon = s.coupons.find((c) => c.active && c.code === s.coupon)
    const off = coupon ? Math.round((sub * coupon.pct) / 100) : 0
    return { items, sub, off, coupon, total: sub - off }
  }

  const fresh = (c) => ({ at: now(), done: [], last: allLessons(c)[0]?.id, notes: {} })
  const enrolIn = (learn, who, ids) => {
    const own = { ...(learn[who] ?? {}) }
    ids.forEach((id) => { if (!own[id]) own[id] = fresh(course(id)) })
    return { ...learn, [who]: own }
  }

  const act = {
    toast,
    login(email) {
      const u = s.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase())
      if (!u) return { error: 'No account uses this email. Check the spelling or create an account.' }
      if (u.status !== 'active') return { error: 'This account is suspended. Contact support to restore it.' }
      up(() => ({ uid: u.id })); return { user: u }
    },
    signup({ name, email, role }) {
      if (s.users.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return { error: 'An account already uses this email. Log in instead.' }
      const u = { id: newId('u'), role, name: name.trim(), email: email.trim(), phone: '', title: '', bio: '', status: 'active', joined: now() }
      up((p) => ({ users: [...p.users, u], uid: u.id })); return { user: u }
    },
    logout: () => up(() => ({ uid: null, cart: [], coupon: '' })),
    saveProfile: (data) => up((p) => ({ users: p.users.map((u) => (u.id === uid ? { ...u, ...data } : u)) })),

    addToCart: (item) => up((p) => {
      const rest = item.type === 'plan' ? p.cart.filter((i) => i.type !== 'plan') : p.cart
      return rest.some((i) => i.id === item.id) ? {} : { cart: [...rest, item] }
    }),
    removeFromCart: (id) => up((p) => ({ cart: p.cart.filter((i) => i.id !== id) })),
    applyCoupon(code) {
      const c = s.coupons.find((x) => x.active && x.code === code.trim().toUpperCase())
      if (!c) return 'This code is not valid. Check it and try again.'
      up(() => ({ coupon: c.code })); return ''
    },
    clearCoupon: () => up(() => ({ coupon: '' })),
    enrolFree: (id) => up((p) => ({ learn: enrolIn(p.learn, uid, [id]), cart: p.cart.filter((i) => i.id !== id) })),
    checkout(method) {
      const q = quote()
      let left = q.total
      const items = q.items.map((i, n) => {
        const amount = n === q.items.length - 1 ? left : Math.round(i.price * (q.sub ? q.total / q.sub : 0))
        left -= amount
        return { type: i.type, id: i.id, title: i.title, amount }
      })
      const nums = s.orders.map((o) => Number(o.id.split('-')[1]))
      const o = { id: `SF-${Math.max(1000, ...nums) + 1}`, uid, at: now(), method, status: 'paid', coupon: q.coupon?.code ?? '', total: q.total, items }
      const bought = items.find((i) => i.type === 'plan')
      const until = bought && new Date(Date.now() + PLANS.find((x) => x.id === bought.id).days * 864e5).toISOString()
      up((p) => ({
        orders: [o, ...p.orders], cart: [], coupon: '',
        learn: enrolIn(p.learn, uid, items.filter((i) => i.type === 'course').map((i) => i.id)),
        plans: bought ? { ...p.plans, [uid]: { id: bought.id, until } } : p.plans,
        inbox: [note(uid, `Payment received for order ${o.id}.`, '/student/orders'), ...p.inbox],
      }))
      return o
    },

    toggleSaved: (id) => up((p) => {
      const list = p.saved[uid] ?? []
      return { saved: { ...p.saved, [uid]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } }
    }),
    toggleReminder: (id) => up((p) => {
      const list = p.reminders[uid] ?? []
      return { reminders: { ...p.reminders, [uid]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } }
    }),
    openLesson: (cid, lid) => up((p) => {
      const e = p.learn[uid]?.[cid]
      return !e || e.last === lid ? {} : { learn: { ...p.learn, [uid]: { ...p.learn[uid], [cid]: { ...e, last: lid } } } }
    }),
    setNote: (cid, lid, text) => up((p) => {
      const e = p.learn[uid]?.[cid]
      return e ? { learn: { ...p.learn, [uid]: { ...p.learn[uid], [cid]: { ...e, notes: { ...e.notes, [lid]: text } } } } } : {}
    }),
    setDone: (cid, lid, on) => up((p) => {
      const e = p.learn[uid]?.[cid], c = p.courses.find((x) => x.id === cid)
      if (!e) return {}
      const done = on ? [...new Set([...e.done, lid])] : e.done.filter((x) => x !== lid)
      const all = allLessons(c).every((l) => done.includes(l.id))
      const first = all && !e.cert
      const next = { ...e, done, ...(first ? { completedAt: now(), cert: 'SC-' + Math.random().toString(16).slice(2, 8).toUpperCase().padEnd(6, '0') } : {}) }
      return {
        learn: { ...p.learn, [uid]: { ...p.learn[uid], [cid]: next } },
        inbox: first ? [note(uid, `Your certificate for ${c.title} is ready.`, '/student/certificates'), ...p.inbox] : p.inbox,
      }
    }),
    saveAttempt(a) { const x = { ...a, id: newId('at'), uid, at: now() }; up((p) => ({ attempts: [x, ...p.attempts] })); return x },
    askDoubt: (cid, lesson, text) => up((p) => ({
      doubts: [{ id: newId('d'), uid, course: cid, lesson, text, at: now(), answer: '' }, ...p.doubts],
      inbox: [note(course(cid).teacher, `${user.name} asked a doubt in ${course(cid).title}.`, '/teach/doubts'), ...p.inbox],
    })),
    answerDoubt: (id, answer) => up((p) => {
      const d = p.doubts.find((x) => x.id === id)
      return {
        doubts: p.doubts.map((x) => (x.id === id ? { ...x, answer, answeredAt: now() } : x)),
        inbox: [note(d.uid, `${user.name} answered your doubt in ${course(d.course).title}.`, '/student/doubts'), ...p.inbox],
      }
    }),
    review: (cid, stars, text) => up((p) => ({ reviews: [{ id: newId('r'), uid, course: cid, stars, text, at: now() }, ...p.reviews.filter((r) => !(r.uid === uid && r.course === cid))] })),
    readInbox: (id) => up((p) => ({ inbox: p.inbox.map((n) => (n.to === uid && (!id || n.id === id) ? { ...n, read: true } : n)) })),

    saveCourse(c, send) {
      const isNew = !s.courses.some((x) => x.id === c.id)
      const status = send ? 'review' : c.status
      const next = { ...c, status, note: send ? '' : c.note, updated: now().slice(0, 7) }
      up((p) => ({
        courses: isNew ? [...p.courses, next] : p.courses.map((x) => (x.id === c.id ? next : x)),
        inbox: send ? [...p.users.filter((u) => u.role === 'admin').map((a) => note(a.id, `${user.name} sent ${c.title} for review.`, '/admin/courses')), ...p.inbox] : p.inbox,
      }))
    },
    removeDraft: (id) => up((p) => ({ courses: p.courses.filter((c) => c.id !== id) })),
    decideCourse: (id, status, why = '') => up((p) => {
      const c = p.courses.find((x) => x.id === id)
      const text = { published: `${c.title} is now published.`, draft: `${c.title} was returned for changes: ${why}`, unpublished: `${c.title} was taken off the catalogue: ${why}` }[status]
      return { courses: p.courses.map((x) => (x.id === id ? { ...x, status, note: why } : x)), inbox: [note(c.teacher, text, '/teach/courses'), ...p.inbox] }
    }),
    addLive: (l) => up((p) => ({
      live: [...p.live, { ...l, id: newId('lv'), teacher: uid }],
      inbox: [...Object.keys(p.learn).filter((k) => p.learn[k][l.course]).map((k) => note(k, `New live class: ${l.title}, ${day(l.start)} at ${time(l.start)}.`, '/student/timetable')), ...p.inbox],
    })),
    cancelLive: (l) => up((p) => ({
      cancelled: [...p.cancelled, l.id],
      inbox: [...Object.keys(p.learn).filter((k) => p.learn[k][l.course]).map((k) => note(k, `Live class cancelled: ${l.title}.`, '/student/timetable')), ...p.inbox],
    })),

    setUser: (id, data) => up((p) => ({ users: p.users.map((u) => (u.id === id ? { ...u, ...data } : u)) })),
    refund: (id) => up((p) => {
      const o = p.orders.find((x) => x.id === id)
      const own = { ...(p.learn[o.uid] ?? {}) }
      o.items.forEach((i) => { if (i.type === 'course') delete own[i.id] })
      const plans = { ...p.plans }
      if (o.items.some((i) => i.type === 'plan')) delete plans[o.uid]
      return {
        orders: p.orders.map((x) => (x.id === id ? { ...x, status: 'refunded' } : x)), learn: { ...p.learn, [o.uid]: own }, plans,
        inbox: [note(o.uid, `Order ${o.id} was refunded.`, '/student/orders'), ...p.inbox],
      }
    }),
    addCoupon(code, pctOff) {
      if (s.coupons.some((c) => c.code === code)) return 'This code already exists.'
      up((p) => ({ coupons: [{ code, pct: pctOff, active: true }, ...p.coupons] })); return ''
    },
    toggleCoupon: (code) => up((p) => ({ coupons: p.coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c)) })),
    sendMessage: (m) => up((p) => ({ messages: [{ ...m, id: newId('m'), at: now(), done: false }, ...p.messages] })),
    toggleMessage: (id) => up((p) => ({ messages: p.messages.map((m) => (m.id === id ? { ...m, done: !m.done } : m)) })),
    resetDemo: () => setS(seedState()),
  }

  const value = {
    s, user, live, plan, course, person, mine, pct, quote, act,
    published: s.courses.filter((c) => c.status === 'published'),
    saved: s.saved[uid] ?? [], reminders: s.reminders[uid] ?? [],
    inbox: s.inbox.filter((n) => n.to === uid),
  }
  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">{toasts.map((t) => <div key={t.id} className="toast">{t.text}</div>)}</div>
    </Ctx.Provider>
  )
}
