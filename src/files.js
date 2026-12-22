import { call } from './api'

// Lesson videos and notes files are uploaded to the server, which keeps them with the lesson.
export const MAX_MB = 500
export const MAX_NOTES_MB = 50
export const MAX_COVER_MB = 5

// Uploads a file; returns { upload, name, size, type, url } or { error }
export async function saveFile(file, kind) {
  const body = new FormData()
  body.append('kind', kind)
  body.append('file', file)
  return call('uploads', body)
}

// The address to play or download an uploaded file
export const useFileUrl = (ref) => (ref?.url ? { url: ref.url } : {})

export const fileSize = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`)
