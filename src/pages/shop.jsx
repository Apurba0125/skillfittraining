import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock3, ShieldCheck, Trash2, XCircle } from 'lucide-react'
import { day, rupees, time, useStore } from '../store'
import { allLessons } from '../data/courses'
import { Badge, Btn, Empty, Head, IconBtn } from '../components/ui'
import { Cover } from '../components/Cover'

/* The cart: who is paying, what for, and the button that opens the bank's payment page */
export function CartPage() {
  const { cart, user, signup, act, mine, person, s } = useStore()
  const [busy, setBusy] = useState(false)
  const have = cart.filter((c) => user && mine(c.id))
  const items = cart.filter((c) => !have.includes(c))
  const total = items.reduce((n, c) => n + c.price, 0)
  const staff = user && user.role !== 'student'
  const pay = async () => {
    setBusy(true)
    const r = await act.checkout()
    if (r.redirect) { window.location.assign(r.redirect); return }
    setBusy(false); act.toast(r.error || 'The payment could not start. Try again.')
  }
  if (!cart.length) return <div className="wrap page"><Empty level="h1" title="Your cart is empty" text="Add a course from its page. You pay once and keep the course."><Btn to="/courses">Browse courses</Btn></Empty></div>
  return <div className="wrap page stack l"><Head level="h1" title="Your cart" text={`${cart.length} ${cart.length === 1 ? 'course' : 'courses'}`} />
    <div className="cart-grid">
      <div className="card">{cart.map((c) => <div key={c.id} className="cart-row">
        <div className="thumb"><Cover course={c} /></div>
        <div className="grow stack s"><h3 className="h4"><Link to={`/courses/${c.id}`}>{c.title}</Link></h3><p className="small mute">{person(c.teacher)?.name} · {allLessons(c).length} lessons · {c.level}</p>{have.includes(c) && <Badge tone="ok">Already in your account</Badge>}</div>
        <span className="strong">{rupees(c.price)}</span>
        <IconBtn label={`Remove ${c.title}`} icon={Trash2} onClick={() => act.removeFromCart(c.id)} />
      </div>)}</div>
      <aside className="card cart-sum">
        <h2 className="h4">Order summary</h2>
        {items.map((c) => <div key={c.id} className="row between small"><span>{c.title}</span><span>{rupees(c.price)}</span></div>)}
        <div className="total"><span>Total</span><span>{total ? rupees(total) : '₹0'}</span></div>
        {staff ? <p className="small">Only student accounts can buy courses. Log out to buy as a student.</p>
          : user ? <><p className="small">Paying as <b>{user.name}</b> ({user.email}). The courses open in your account as soon as the payment goes through.</p><Btn wide onClick={pay} disabled={busy || !items.length}>{busy ? 'Opening the payment page…' : total ? `Pay ${rupees(total)}` : 'Get these courses'}</Btn></>
          : signup.done ? <><p className="small">Paying as <b>{signup.name}</b> ({signup.email}, +91 {signup.mobile}). After paying we create your account and email your user ID and password.</p><Btn wide onClick={pay} disabled={busy}>{busy ? 'Opening the payment page…' : total ? `Pay ${rupees(total)}` : 'Get these courses'}</Btn></>
          : <><p className="small">Register first: verify your email and mobile number. It takes a minute.</p><Btn wide to="/register?next=/cart">Register to pay</Btn><p className="small center">Have an account? <Link to="/login?next=/cart">Log in</Link></p></>}
        <p className="small mute row tight" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}><ShieldCheck size={18} aria-hidden style={{ flex: 'none', marginTop: 2 }} />{s.payments === 'test' ? 'Test mode: no bank keys are set, so a test page stands in for the bank and no money moves.' : 'You pay on the secure HDFC Bank payment page: UPI, cards or net banking. We never see your card details.'}</p>
      </aside>
    </div>
  </div>
}

/* Where the bank sends the student back. The server has already asked the bank what happened. */
export function CheckoutDonePage() {
  const { act, user } = useStore(), [sp] = useSearchParams(), number = sp.get('order')
  const [o, setO] = useState(null), [error, setError] = useState(number ? '' : 'We could not find this payment.')
  useEffect(() => {
    if (!number) return undefined
    let stop = false, tries = 0, timer
    const ask = async () => {
      const r = await act.orderStatus(number)
      if (stop) return
      if (r.error) { setError(r.error); return }
      setO(r.order)
      if (['created', 'pending'].includes(r.order.status) && ++tries < 20) timer = setTimeout(ask, 3000)
    }
    ask()
    return () => { stop = true; clearTimeout(timer) }
  }, [number]) // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <div className="wrap page"><Empty level="h1" title="Payment not found" text={`${error} If money left your account, contact us with the time of the payment.`}><Btn to="/contact?topic=Payment">Contact us</Btn></Empty></div>
  if (!o) return <div className="wrap page"><p className="mute center" role="status">Checking your payment with the bank…</p></div>
  const list = <ul className="stack s" style={{ textAlign: 'left', margin: '0 auto', maxWidth: 420 }}>{o.titles.map((t) => <li key={t}>{t}</li>)}</ul>
  const ref = <p className="small mute">Order {o.number}{o.txn ? ` · Transaction ${o.txn}` : ''}</p>
  if (o.status === 'paid') return <div className="wrap page"><div className="pay-result stack l">
    <span className="ico ok"><CheckCircle2 size={34} aria-hidden /></span>
    <div className="stack s"><h1>Payment received</h1><p className="lead">{rupees(o.amount)} paid. These courses are yours:</p></div>{list}
    {o.newAccount ? <div className="card stack s" style={{ textAlign: 'left' }}><h2 className="h4">Check your email</h2><p>We sent your <b>user ID</b>, registered mobile number and password to <b>{o.email}</b>{o.emailSent ? '' : ' (it may take a few minutes)'}. Log in with them; you will then choose your own password.</p></div>
      : <p>{o.emailSent ? `A receipt was sent to ${o.email}.` : ''}</p>}
    <div className="row" style={{ justifyContent: 'center' }}>{user ? <Btn to={`/learn/${o.courses[0]}`}>Start learning</Btn> : <Btn to="/login">Log in</Btn>}<Btn kind="line" to="/courses">Browse more courses</Btn></div>{ref}
  </div></div>
  if (o.status === 'failed') return <div className="wrap page"><div className="pay-result stack l">
    <span className="ico bad"><XCircle size={34} aria-hidden /></span>
    <div className="stack s"><h1>The payment did not go through</h1><p className="lead">No courses were opened. If money left your account, the bank returns it automatically, usually within 5 to 7 working days.</p></div>{list}
    <div className="row" style={{ justifyContent: 'center' }}><Btn to="/cart">Try again</Btn><Btn kind="line" to="/contact?topic=Payment">Contact us</Btn></div>{ref}
  </div></div>
  return <div className="wrap page"><div className="pay-result stack l">
    <span className="ico wait"><Clock3 size={34} aria-hidden /></span>
    <div className="stack s"><h1>{o.status === 'review' ? 'We are checking your payment' : 'Waiting for the bank'}</h1><p className="lead">{o.status === 'review' ? 'The bank’s reply needs a quick check by our team. Your courses open as soon as it is confirmed, and you will get an email.' : 'Your bank has not confirmed the payment yet. This page checks again by itself; you can also come back later. You will get an email when it is confirmed.'}</p></div>{list}{ref}
  </div></div>
}

/* A student's payments */
export function Purchases() {
  const { orders } = useStore()
  const label = { paid: ['Paid', 'ok'], failed: ['Failed', 'red'], pending: ['Waiting for the bank', 'gold'], created: ['Not finished', ''], review: ['Being checked', 'gold'] }
  return <div className="stack l"><Head level="h1" title="Purchases" text="Every payment you made, with its order number for your records." />
    {orders.length ? <div className="card divide">{orders.map((o) => <div key={o.number} className="row between" style={{ alignItems: 'flex-start' }}>
      <div className="stack s"><span className="strong">{o.titles.join(', ')}</span><span className="small mute">{day(o.at)}, {time(o.at)} · Order {o.number}{o.method ? ` · ${o.method}` : ''}</span></div>
      <div className="row tight"><span className="strong">{rupees(o.amount)}</span><Badge tone={label[o.status]?.[1]}>{label[o.status]?.[0] ?? o.status}</Badge></div>
    </div>)}</div> : <Empty title="No purchases yet" text="Courses you buy appear here."><Btn to="/courses">Browse courses</Btn></Empty>}
  </div>
}
