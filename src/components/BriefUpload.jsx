import { useRef, useState } from 'react'
import { FileText, Upload } from 'lucide-react'
import '../brief.css'
import { BRIEF_ACCEPT, BRIEF_MAX_MB, briefPath, removeBrief, uploadBrief } from '../lib/brief'

// Upload, replace or remove a project brief. `value` is { url, name } or null.
// A file uploaded in this session and then replaced or removed is deleted straight away;
// the file that was already saved is left for the parent to delete once it saves.
export default function BriefUpload({ value, onChange }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fresh = useRef(new Set())
  const input = useRef(null)

  async function discard(url) {
    if (url && fresh.current.has(url)) { fresh.current.delete(url); await removeBrief(url) }
  }

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true); setError('')
    try {
      const up = await uploadBrief(file)
      fresh.current.add(up.url)
      await discard(value?.url)
      onChange(up)
    } catch (err) {
      setError(err.message || 'The upload did not work.')
    }
    setBusy(false)
  }

  async function clear() {
    await discard(value?.url)
    onChange(null)
  }

  return (
    <div className="brief-up">
      {value?.url ? (
        <div className="brief-file">
          <FileText size={16} />
          <a href={value.url} target="_blank" rel="noreferrer">{value.name || briefPath(value.url) || 'Project brief'}</a>
          <button type="button" className="danger" disabled={busy} onClick={clear}>Remove</button>
        </div>
      ) : (
        <p className="muted" style={{ margin: '0 0 8px' }}>No brief uploaded yet.</p>
      )}
      <input ref={input} type="file" accept={BRIEF_ACCEPT} hidden onChange={pick} />
      <button type="button" disabled={busy} onClick={() => input.current.click()}>
        <Upload size={14} /> {busy ? 'Uploading…' : value?.url ? 'Replace brief' : 'Upload brief'}
      </button>
      <span className="muted" style={{ marginLeft: 10 }}>PDF, Word, PowerPoint or text, up to {BRIEF_MAX_MB} MB</span>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  )
}
