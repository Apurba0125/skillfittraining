import { call } from './api'

// Lesson videos and notes files are uploaded to the server, which keeps them with the lesson.
export const MAX_MB = 500
export const MAX_NOTES_MB = 50
export const MAX_COVER_MB = 5

// Uploads a file; returns { upload, name, size, type, url } or { error }. `onProgress` is told the percentage sent.
export async function saveFile(file, kind, onProgress) {
  const body = new FormData()
  body.append('kind', kind)
  body.append('file', file)
  return call('uploads', body, 'POST', onProgress)
}

// The length of a chosen video in seconds, or null when this browser cannot read it
export const measureVideo = (file) => new Promise((ok) => {
  const v = document.createElement('video'), src = URL.createObjectURL(file)
  const end = (n) => { clearTimeout(timer); v.removeAttribute('src'); URL.revokeObjectURL(src); ok(Number.isFinite(n) && n > 0 ? n : null) }
  const timer = setTimeout(() => end(null), 15000)
  v.preload = 'metadata'; v.muted = true
  v.onerror = () => end(null)
  // Recordings made in a browser do not say how long they are until you go to the end
  v.onloadedmetadata = () => { if (Number.isFinite(v.duration)) return end(v.duration); v.ondurationchange = () => Number.isFinite(v.duration) && end(v.duration); v.currentTime = 1e8 }
  v.src = src
})

// The address to play or download an uploaded file
export const useFileUrl = (ref) => (ref?.url ? { url: ref.url } : {})

export const fileSize = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
