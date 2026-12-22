// Talks to the SkillFit server. In development Vite forwards /api to Django on port 8000 (see vite.config.js).
const BASE = (import.meta.env.VITE_API_URL ?? '') + '/api/'

const cookie = (name) => document.cookie.split('; ').find((c) => c.startsWith(name + '='))?.split('=')[1] ?? ''

// Returns the JSON answer, or { error } when the server refused or could not be reached
export async function call(path, body, method = 'POST') {
  const form = body instanceof FormData
  try {
    const r = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: method === 'GET' ? {} : { 'X-CSRFToken': decodeURIComponent(cookie('csrftoken')), ...(form ? {} : { 'Content-Type': 'application/json' }) },
      body: method === 'GET' ? undefined : form ? body : JSON.stringify(body ?? {}),
    })
    const data = await r.json().catch(() => ({}))
    if (!r.ok) return { ...data, error: data.error ?? data.detail ?? `The server answered ${r.status}.` }
    return data
  } catch {
    return { error: 'Cannot reach the server. Check your connection and try again.' }
  }
}
