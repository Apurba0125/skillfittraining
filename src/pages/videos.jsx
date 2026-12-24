import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, Upload, Video } from 'lucide-react'
import { useStore } from '../store'
import { Badge, Btn, Chips, Empty, Field, Head, Meter, Modal } from '../components/ui'
import { Attached } from '../components/Picture'
import { mmss, Player } from '../components/Player'
import { MAX_MB, measureVideo, saveFile } from '../files'

export const VIDEO = { '': ['', 'No video'], pending: ['gold', 'Waiting for approval'], approved: ['ok', 'Approved'], rejected: ['red', 'Returned'] }
export const VideoBadge = ({ l }) => { const [tone, name] = VIDEO[l.videoStatus ?? '']; return <Badge tone={tone}>{name}</Badge> }

// Upload the video of one lesson
function VideoForm({ l, admin, onClose }) {
  const { act } = useStore(), [file, setFile] = useState(null), [seconds, setSeconds] = useState(null)
  const [up, setUp] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    const bad = f.size > MAX_MB * 1e6 ? `Choose a file under ${MAX_MB} MB.` : !f.type.startsWith('video/') ? 'Choose a video file, such as MP4 or WebM.' : ''
    setErr(bad); if (bad) return
    setUp(0)
    const [r, s] = await Promise.all([saveFile(f, 'video', setUp), measureVideo(f)])
    setUp(null)
    if (r.error) return setErr(r.error)
    setSeconds(s); setFile({ upload: r.upload, name: r.name, size: r.size, url: r.url })
  }
  const save = async (e) => {
    e.preventDefault()
    if (!file) return setErr('Choose a video file.')
    setBusy(true); const r = await act.saveVideo(l.id, { video: '', videoFile: file, seconds }); setBusy(false)
    if (r.error) return setErr(r.error)
    act.toast(admin ? 'Video saved and approved' : 'Video sent for approval'); onClose()
  }
  return <form className="stack" onSubmit={save} noValidate>
    {file ? <div className="field"><span className="label">Video</span><Attached icon={Video} file={file} onRemove={() => setFile(null)} /></div> : <>
      <Field label="Upload a video" error={err} hint={up === null ? `MP4 (best) or WebM, up to ${MAX_MB} MB` : `Uploading ${up}%. Keep this page open.`}><input type="file" accept="video/*" disabled={up !== null} onChange={pick} /></Field>
      {up !== null && <Meter value={up} label="Upload" />}</>}
    <p className="hint-box small">{admin ? 'Videos you add are approved at once.' : 'An administrator checks each new video. Students see it after it is approved.'}{l.videoStatus ? ' This replaces the current video.' : ''}</p>
    <div className="row"><Btn type="submit" disabled={busy || up !== null}>{admin ? 'Save video' : 'Send for approval'}</Btn><Btn kind="line" onClick={onClose}>Cancel</Btn></div></form>
}

/* ---------------- Teacher: the video of every lesson ---------------- */
export function TeachVideos() {
  const { s, user } = useStore(), [edit, setEdit] = useState(null), [show, setShow] = useState(null)
  const courses = s.courses.filter((c) => c.teacher === user.id)
  return <div className="stack l"><Head level="h1" title="Videos" text="Upload the video of each lesson here. Students see it once an administrator has approved it." />
    {courses.length ? courses.map((c) => <section key={c.id} className="card stack"><div className="row between"><h2 className="h4">{c.title || 'Untitled course'}</h2><Link className="small" to={`/teach/courses/${c.id}`}>Edit course and quizzes</Link></div>
      {c.status === 'draft' && <p className="small mute">This course is a draft. Its videos are checked after you send the course for review.</p>}
      {c.modules.map((m, i) => <div key={m.id}><h3 className="small mute">Module {i + 1}: {m.title}</h3><div className="divide">{m.lessons.map((l) => <div key={l.id} className="row between vid-row"><div className="grow"><span className="strong">{l.title}</span> {l.videoSeconds > 0 && <span className="small mute">{mmss(l.videoSeconds)}</span>}{l.videoStatus === 'rejected' && l.videoNote && <p className="small"><span className="strong">Administrator: </span>{l.videoNote}</p>}</div>
        <div className="row tight"><VideoBadge l={l} />{l.videoStatus && <Btn size="sm" kind="soft" icon={Play} onClick={() => setShow(l)}>Watch</Btn>}<Btn size="sm" kind={l.videoStatus ? 'line' : ''} icon={Upload} onClick={() => setEdit(l)}>{l.videoStatus ? 'Replace' : 'Add video'}</Btn></div></div>)}</div></div>)}</section>)
      : <Empty title="Create a course first" text="Videos belong to the lessons of a course."><Btn to="/teach/courses/new">New course</Btn></Empty>}
    <Modal open={!!edit} onClose={() => setEdit(null)} title={`Video for “${edit?.title ?? ''}”`}>{edit && <VideoForm l={edit} onClose={() => setEdit(null)} />}</Modal>
    <Modal open={!!show} onClose={() => setShow(null)} title={show?.title ?? ''}>{show && <Player lesson={show} />}</Modal></div>
}

/* ---------------- Administrator: approve or return videos ---------------- */
function Check({ x, onClose }) {
  const { act } = useStore(), [note, setNote] = useState(''), [back, setBack] = useState(false), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [seconds, setSeconds] = useState(null)
  const { l } = x
  const decide = async (approve) => {
    if (!approve && !note.trim()) return setErr('Tell the teacher what to change.')
    setBusy(true); const r = await act.checkVideo(l.id, { approve, note: note.trim(), seconds }); setBusy(false)
    if (r.error) return setErr(r.error)
    act.toast(approve ? 'Video approved' : 'Video returned to the teacher'); onClose()
  }
  return <><Player lesson={l} onDuration={(d) => d > 0 && setSeconds((p) => p ?? d)} />
    {back ? <><Field label="What should the teacher change?" error={err}><textarea autoFocus maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field><div className="row"><Btn kind="red" disabled={busy} onClick={() => decide(false)}>Return to the teacher</Btn><Btn kind="line" onClick={() => setBack(false)}>Back</Btn></div></>
      : <>{err && <p className="err" role="alert">{err}</p>}<div className="row">{l.videoStatus !== 'approved' && <Btn disabled={busy} onClick={() => decide(true)}>Approve</Btn>}<Btn kind="line" disabled={busy} onClick={() => setBack(true)}>{l.videoStatus === 'approved' ? 'Take back and return' : 'Return with a note'}</Btn></div></>}</>
}
export function AdminVideos() {
  const { s, person } = useStore(), [k, setK] = useState('pending'), [open, setOpen] = useState(null), [edit, setEdit] = useState(null)
  const all = s.courses.filter((c) => c.status !== 'draft').flatMap((c) => c.modules.flatMap((m, i) => m.lessons.map((l) => ({ c, m, i, l }))))
  const of = (id) => all.filter((x) => (x.l.videoStatus ?? '') === (id === 'none' ? '' : id)), list = of(k)
  return <div className="stack l"><Head level="h1" title="Videos" text="Watch each new video, then approve it or return it with a note. Students see only approved videos." />
    <Chips value={k} onChange={setK} list={[['pending', 'Waiting for approval'], ['approved', 'Approved'], ['rejected', 'Returned'], ['none', 'No video']].map(([id, name]) => ({ id, name: `${name} (${of(id).length})` }))} />
    {list.length ? <div className="card divide">{list.slice(0, 200).map((x) => <div key={x.l.id} className="row between vid-row"><div className="grow"><span className="strong">{x.l.title}</span> {x.l.videoSeconds > 0 && <span className="small mute">{mmss(x.l.videoSeconds)}</span>}<p className="small mute">{x.c.title}, module {x.i + 1}: {x.m.title}. {person(x.c.teacher)?.name}</p>{x.l.videoNote && <p className="small">Your note: {x.l.videoNote}</p>}</div>
      <div className="row tight">{x.l.videoStatus && <Btn size="sm" icon={Play} kind={k === 'pending' ? '' : 'soft'} onClick={() => setOpen(x)}>{k === 'pending' ? 'Watch and decide' : 'Watch'}</Btn>}{k !== 'pending' && <Btn size="sm" kind="line" icon={Upload} onClick={() => setEdit(x.l)}>{x.l.videoStatus ? 'Replace' : 'Add video'}</Btn>}</div></div>)}</div>
      : <Empty title={k === 'pending' ? 'No videos are waiting' : 'Nothing here'} text={k === 'pending' ? 'You are told when a teacher uploads one.' : 'Choose another list.'} />}
    <Modal open={!!open} onClose={() => setOpen(null)} title={open?.l.title ?? ''}>{open && <Check x={open} onClose={() => setOpen(null)} />}</Modal>
    <Modal open={!!edit} onClose={() => setEdit(null)} title={`Video for “${edit?.title ?? ''}”`}>{edit && <VideoForm l={edit} admin onClose={() => setEdit(null)} />}</Modal></div>
}
