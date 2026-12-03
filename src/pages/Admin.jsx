import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { mediaPathsIn, removeMedia } from '../lib/media'
import ExportButton from '../components/ExportButton'

export default function Admin() {
  const [mods, setMods] = useState(null)
  const [fresh, setFresh] = useState(0) // requests not yet looked at
  const load = () => supabase.from('modules').select('id,title,role,published,steps').order('created_at')
    .then(({ data }) => setMods(data))
  useEffect(() => {
    load()
    supabase.from('requests').select('id', { count: 'exact', head: true }).eq('status', 'new')
      .then(({ count }) => setFresh(count || 0))
  }, [])

  async function togglePublish(m) {
    await supabase.from('modules').update({ published: !m.published }).eq('id', m.id)
    load()
  }
  async function remove(m) {
    if (!confirm(`Delete “${m.title}” and its uploaded images and videos? This can’t be undone.`)) return
    const { error } = await supabase.from('modules').delete().eq('id', m.id)
    if (error) return alert(error.message)
    await removeMedia(mediaPathsIn(m.steps))
    load()
  }

  if (!mods) return <p>Loading…</p>
  return (
    <>
      <div className="row">
        <h1>Manage content</h1>
        <span>
          <Link className="btn" to="/admin/pathways">Pathways</Link>{' '}
          <Link className="btn" to="/admin/import">Import</Link>{' '}
          <Link className="btn" to="/admin/requests">Requests{fresh ? ` (${fresh} new)` : ''}</Link>{' '}
          <Link className="btn primary" to="/admin/new">New guide</Link>
        </span>
      </div>
      <div className="panel">
        {mods.length === 0 && <p className="muted">No guides yet. Create your first one.</p>}
        {mods.map((m) => (
          <div className="list" key={m.id}>
            <div>
              <b>{m.title}</b><br />
              <span className="muted">{m.role}, {m.steps.length} steps, {m.published ? 'Published' : 'Draft'}</span>
            </div>
            <span>
              <Link className="btn" to={`/admin/${m.id}`}>Edit</Link>{' '}
              <ExportButton kind="module" id={m.id} title={m.title} />{' '}
              <button onClick={() => togglePublish(m)}>{m.published ? 'Unpublish' : 'Publish'}</button>{' '}
              <button className="danger" onClick={() => remove(m)}>Delete</button>
            </span>
          </div>
        ))}
      </div>
    </>
  )
}
