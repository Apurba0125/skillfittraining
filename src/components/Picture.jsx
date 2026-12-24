import { useState } from 'react'
import { ImageIcon } from 'lucide-react'
import { fileSize, MAX_COVER_MB, saveFile } from '../files'
import { Field } from './ui'

// A file that was chosen: its name and size, with a way to take it off
export const Attached = ({ icon: Icon, file, onRemove }) => <div className="attached"><Icon size={18} aria-hidden /><span className="grow"><span className="strong">{file.name}</span> <span className="mute small">{fileSize(file.size)}</span></span><button type="button" className="link red" onClick={onRemove}>Remove</button></div>

// Chooses and uploads one picture. `kind` is what the server stores it as: cover or photo.
export function Picture({ kind, label, image, set, hint, note, round }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const pick = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    const bad = file.size > MAX_COVER_MB * 1e6 ? `Choose a picture under ${MAX_COVER_MB} MB.` : !/^image\/(png|jpeg|webp)$/.test(file.type) ? 'Choose a PNG, JPG or WebP picture.' : ''
    setErr(bad); if (bad) return
    setBusy(true); const r = await saveFile(file, kind); setBusy(false)
    if (r.error) return setErr(r.error)
    set({ upload: r.upload, name: r.name, size: r.size, url: r.url })
  }
  return image ? <div className="field"><span className="label">{label}</span>{round && <img className="portrait" src={image.url} alt="The chosen photo" style={{ width: 96, height: 96 }} />}<Attached icon={ImageIcon} file={image} onRemove={() => set(null)} /><span className="small mute">{note}</span></div>
    : <Field label={`${label} (optional)`} error={err} hint={busy ? 'Uploading…' : hint}><input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={pick} /></Field>
}

// Everyone sees a teacher's photo. A student's is only for them, teachers and administrators.
export const ProfilePhoto = ({ image, set, teacher }) => <Picture kind="photo" label="Photo" round image={image} set={set}
  hint={`PNG, JPG or WebP, up to ${MAX_COVER_MB} MB. A square photo with the face in the middle fits best. ${teacher ? 'Everyone can see it.' : 'Only teachers and administrators can see it.'}`}
  note={`Shown instead of the ${teacher ? 'drawing' : 'initials'} after you save. To choose another photo, remove this one first.`} />
