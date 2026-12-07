// Thin fetch wrapper for the PHP API. The API lives at /api next to the built app.
export const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '')

let token = localStorage.getItem('jd_token') || ''
export const getToken = () => token
export function setToken(t) {
  token = t || ''
  if (t) localStorage.setItem('jd_token', t)
  else localStorage.removeItem('jd_token')
}

export class ApiError extends Error {
  constructor(msg, status) { super(msg); this.status = status }
}

export async function api(path, { method = 'GET', body, raw } = {}) {
  const headers = {}
  if (token) { headers.Authorization = 'Bearer ' + token; headers['X-Auth-Token'] = token }
  if (body !== undefined) headers['Content-Type'] = raw ? 'application/octet-stream' : 'application/json'
  const res = await fetch(API_BASE + path, { method, headers, body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined })
  let data = null
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login')) { setToken(''); window.dispatchEvent(new Event('jd-logout')) }
    throw new ApiError(data?.error || `Error ${res.status}`, res.status)
  }
  return data
}

export const get = (p) => api(p)
export const post = (p, body = {}) => api(p, { method: 'POST', body })
export const put = (p, body = {}) => api(p, { method: 'PUT', body })
export const del = (p) => api(p, { method: 'DELETE' })

export function qs(obj) {
  const s = new URLSearchParams()
  Object.entries(obj).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') s.set(k, v) })
  const str = s.toString()
  return str ? '?' + str : ''
}

/** URL for a downloadable file / CSV (token in query because it's a plain link). */
export const downloadUrl = (path, params = {}) => API_BASE + path + qs({ ...params, token })
export const fileUrl = (ref) => (!ref ? '' : /^https?:/.test(ref) ? ref : API_BASE + '/' + ref.replace(/^\//, ''))

/** Chunked upload (works with small PHP upload limits). onProgress(0..1). Returns 'files/<token>'. */
export async function uploadFile(file, onProgress) {
  const init = await post('/uploads', { name: file.name, size: file.size, mime: file.type })
  const size = init.chunk_size || 4 * 1024 * 1024
  let offset = 0, last
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + size)
    last = await api(`/uploads/${init.token}/chunk?offset=${offset}`, { method: 'POST', body: chunk, raw: true })
    offset = last.offset
    onProgress?.(offset / file.size)
  }
  return last.url
}
