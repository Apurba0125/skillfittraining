import { useState } from 'react'
import { useStore } from '../store'
import { Badge, Btn, Stat } from './ui'
import { Question } from './bits'

const marks = (n) => `${n} mark${n === 1 ? '' : 's'}`

// The quiz at the end of a module. `step` is where the student stands; staff (no step) see the questions with their answers.
export function ModuleQuiz({ cid, m, step, next }) {
  const { act } = useStore(), qz = m.quiz, total = qz.count * qz.marks
  const [ans, setAns] = useState([]), [res, setRes] = useState(null), [busy, setBusy] = useState(false)
  const head = <div className="stack s"><p className="mute">{m.title}</p><h1 style={{ fontSize: 28 }}>Module quiz</h1></div>
  const explained = (picked) => <div className="stack">{qz.questions.map((q, i) => <article key={i} className="card stack"><div className="row between" style={{ alignItems: 'start' }}><h3 className="grow">{i + 1}. {q.q}</h3>{picked && (picked[i] === q.a ? <Badge tone="ok">Correct</Badge> : <Badge tone="red">{picked[i] == null ? 'Skipped' : 'Wrong'}</Badge>)}</div><Question q={q} picked={picked?.[i]} show />{q.why && <p><span className="strong">Why: </span>{q.why}</p>}</article>)}</div>
  if (!step) return <div className="stack l">{head}<p className="card">Students need {marks(qz.pass)} of {total} to pass and open the next module.</p>{explained()}</div>
  if (step.passed) return <div className="stack l">{head}
    <div className="card stack" role="status" style={{ background: 'var(--ok-wash)', border: 0 }}><h2 className="h4">You passed with {step.last?.score} of {step.last?.top}</h2><p>{next ? 'The next module is open.' : 'This was the last module.'}</p>{next && <div><Btn onClick={next}>Go to the next module</Btn></div>}</div>
    <h2 className="h4">Answers explained</h2>{explained(step.last?.answers)}</div>
  const blank = qz.questions.filter((_, i) => ans[i] == null).length
  const submit = async () => { setBusy(true); const r = await act.submitQuiz(cid, m.id, qz.questions.map((_, i) => ans[i] ?? null)); setBusy(false); if (r.result) { setRes(r.result); window.scrollTo({ top: 0 }) } }
  if (res) return <div className="stack l">{head}<div className="card stack" role="alert" style={{ borderLeft: '4px solid var(--red)' }}><h2 className="h4">You scored {res.score} of {res.top}. You need {qz.pass} to pass.</h2><p>{res.right} of {res.count} answers were right. Look at the lessons again, then try once more. The next module opens when you pass.</p><div><Btn onClick={() => { setRes(null); setAns([]) }}>Try again</Btn></div></div></div>
  return <div className="stack l">{head}
    <div className="stats"><Stat value={qz.count} label={qz.count === 1 ? 'question' : 'questions'} /><Stat value={total} label="total marks" /><Stat value={qz.pass} label="marks to pass" />{step.last && <Stat value={`${step.last.score}/${step.last.top}`} label="your last try" />}</div>
    <p>Pass this quiz to open the next module. Each right answer earns {marks(qz.marks)}, and wrong answers lose nothing. You can try again until you pass.</p>
    {qz.questions.map((q, i) => <article key={i} className="card stack"><h3>{i + 1}. {q.q}</h3><Question q={q} picked={ans[i]} onPick={(v) => setAns((a) => { const b = [...a]; b[i] = v; return b })} /></article>)}
    <div className="row"><Btn disabled={busy || blank > 0} onClick={submit}>Submit quiz</Btn>{blank > 0 && <span className="small mute">{blank} {blank === 1 ? 'question has' : 'questions have'} no answer yet.</span>}</div></div>
}
