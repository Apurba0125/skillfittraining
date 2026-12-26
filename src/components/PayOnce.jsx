import { Award, Wallet } from 'lucide-react'
import { useStore } from '../store'
import { Btn } from './ui'
import { Cover, fillCovers } from './Cover'
import { Scene } from './HeroArt'
import { Plane } from './Plane'
import { useSeen } from './useSeen'

/* "Pay once, keep the course". `art` is the picture beside it: the courses fanned out, or one of the home slider's
   drawings ('live', 'tests', 'certs'). The picture starts to move when it comes into view. */
export function PayOnce({ art }) {
  const { published } = useStore(), [ref, seen] = useSeen(0.35)
  const covers = fillCovers([...published].sort((a, b) => b.learners - a.learners).slice(0, 4), 4)
  return (
    <div ref={ref} className={`plus ${seen ? 'seen' : ''}`}>
      <Plane />
      <div className="stack"><h2>Pay once, <em>keep the course</em></h2><p className="lead">One payment opens every lesson, the teacher’s notes, live classes and weekly tests, with a certificate when you finish.</p><div className="row"><Btn kind="white" to="/courses">Browse courses</Btn></div></div>
      {art ? <div className={`show-art ${art}`}><Scene id={art} /></div>
        : <div className="fan" aria-hidden>{covers.map((c) => <Cover key={c.id} course={c} />)}
          <div className="float one"><Wallet size={28} className="fico" /><span><b>One payment</b>Every lesson opens</span></div>
          <div className="float two"><Award size={28} className="fico gold" /><span><b>Certificate</b>When you finish</span></div></div>}
    </div>
  )
}

/* The same section at the end of a page for visitors and students. Teachers and administrators do not buy courses. */
export function PayOnceEnd({ art }) {
  const { user } = useStore()
  return user && user.role !== 'student' ? null : <section className="wrap page-end"><PayOnce art={art} /></section>
}
