// Useful resources are stored as [{ title, url }]. Admins edit them as text,
// one per line: either a bare link, or "Title | https://link".

const safeUrl = (s) => {
  const v = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`
  try {
    const u = new URL(v)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

export function parseResources(text) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const i = l.lastIndexOf('|')
    const title = i >= 0 ? l.slice(0, i).trim() : ''
    const url = safeUrl(i >= 0 ? l.slice(i + 1).trim() : l)
    return url ? { title, url } : null
  }).filter(Boolean)
}

export const resourcesToText = (list) =>
  (list || []).map((r) => (r.title ? `${r.title} | ${r.url}` : r.url)).join('\n')

export const resourceLabel = (r) => r.title || r.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')
