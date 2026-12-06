import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { mediaPathsIn, removeMedia } from '../lib/media'
import { download, parseImport, TEMPLATE } from '../lib/markdown'
import '../import.css'

const lc = (s) => s.trim().toLowerCase()
const where = (e) => (e.line ? `Line ${e.line}: ` : '')

export default function ImportContent() {
  const [text, setText] = useState('')
  const [res, setRes] = useState(null) // result of checking the file
  const [exM, setExM] = useState({}) // existing guides, by lowercase title
  const [exP, setExP] = useState({}) // existing pathways, by lowercase title
  const [pick, setPick] = useState({}) // what to do with each title that already exists
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(null)
  const [note, setNote] = useState('')

  async function onFile(e) {
    const f = e.target.files[0]
    if (!f) return
    setText(await f.text())
    setRes(null)
    e.target.value = ''
  }

  async function check() {
    setNote('')
    if (!text.trim()) return setNote('Paste your text or choose a file first.')
    const r = parseImport(text)
    const [m, p] = await Promise.all([
      supabase.from('modules').select('id,title,steps'),
      supabase.from('pathways').select('id,title')
    ])
    const mm = {}
    const pp = {}
    ;(m.data || []).forEach((x) => { if (!mm[lc(x.title)]) mm[lc(x.title)] = x })
    ;(p.data || []).forEach((x) => { if (!pp[lc(x.title)]) pp[lc(x.title)] = x })
    if (p.error && r.pathway) {
      r.errors.push({ line: 0, msg: 'Pathways aren’t set up yet. Run supabase/pathways.sql in Supabase first.' })
    }
    const picks = {}
    r.modules.forEach((mod, i) => { if (mm[lc(mod.title)]) picks['m' + i] = 'skip' })
    if (r.pathway && pp[lc(r.pathway.title)]) picks.p = 'skip'
    setExM(mm); setExP(pp); setPick(picks); setRes(r); setReport(null)
  }

  async function save() {
    setBusy(true)
    const log = []
    const ids = []
    try {
      for (let i = 0; i < res.modules.length; i++) {
        const mod = res.modules[i]
        const fields = { title: mod.title, role: mod.category, summary: mod.summary, mins: mod.mins, steps: mod.steps, quiz: mod.quiz }
        const old = exM[lc(mod.title)]
        const choice = old ? pick['m' + i] : 'new'
        if (choice === 'skip') {
          ids.push(old.id)
          log.push(`Kept the existing module “${mod.title}”`)
        } else if (choice === 'replace') {
          const { error } = await supabase.from('modules').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', old.id)
          if (error) throw error
          const keep = mediaPathsIn(mod.steps)
          await removeMedia([...mediaPathsIn(old.steps)].filter((x) => !keep.has(x)))
          ids.push(old.id)
          log.push(`Replaced the module “${mod.title}”`)
        } else {
          const title = choice === 'copy' ? `${mod.title} (copy)` : mod.title
          const { data, error } = await supabase.from('modules').insert({ ...fields, title, published: false }).select('id').single()
          if (error) throw error
          ids.push(data.id)
          log.push(`Created the draft module “${title}”`)
        }
      }
      if (res.pathway) {
        const pw = res.pathway
        const fields = {
          title: pw.title, category: pw.category, summary: pw.summary, description: pw.description, level: pw.level,
          before_you_begin: pw.before_you_begin, outcomes: pw.outcomes,
          project_title: pw.project_title, project_text: pw.project_text, module_ids: ids
        }
        const old = exP[lc(pw.title)]
        const choice = old ? pick.p : 'new'
        if (choice === 'skip') {
          log.push(`Skipped the pathway “${pw.title}” because it already exists`)
        } else if (choice === 'replace') {
          const { error } = await supabase.from('pathways').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', old.id)
          if (error) throw error
          log.push(`Replaced the pathway “${pw.title}”`)
        } else {
          const title = choice === 'copy' ? `${pw.title} (copy)` : pw.title
          const { error } = await supabase.from('pathways').insert({ ...fields, title, published: false })
          if (error) throw error
          log.push(`Created the draft pathway “${title}”`)
        }
      }
      setReport({ ok: true, log })
    } catch (e) {
      setReport({ ok: false, log, error: e.message || String(e) })
    }
    setBusy(false)
  }

  if (report) {
    return (
      <>
        <h1>{report.ok ? 'Import finished' : 'Import stopped'}</h1>
        {!report.ok && <p role="alert">Something went wrong: {report.error}. What was created before it stopped is listed below.</p>}
        <div className="panel">
          {report.log.length === 0 ? <p className="muted">Nothing was created.</p> : <ul className="issues">{report.log.map((l, i) => <li key={i}>{l}</li>)}</ul>}
        </div>
        <p className="muted">Anything new is a draft. Open it to check it, add videos, and publish.</p>
        <div className="row">
          <button onClick={() => { setReport(null); setRes(null); setText('') }}>Import another file</button>
          <span>
            <Link className="btn" to="/admin/pathways">Pathways</Link>{' '}
            <Link className="btn primary" to="/admin">Guides</Link>
          </span>
        </div>
      </>
    )
  }

  const n = res ? res.modules.length : 0
  const steps = res ? res.modules.reduce((a, m) => a + m.steps.length, 0) : 0
  const quizzes = res ? res.modules.filter((m) => m.quiz).length : 0
  const choices = (kind) => [['skip', 'Skip it and keep what’s there'], ['replace', kind === 'module' ? 'Replace it (removes its videos)' : 'Replace it'], ['copy', 'Create a copy']]

  return (
    <>
      <Link to="/admin">Back to content</Link>
      <h1>Import</h1>
      <p className="muted">Load one module, several modules, or a whole pathway from a text file. Everything is created as a draft, so you can check it and edit it on the site before publishing.</p>

      <details className="panel">
        <summary><b>How to write the file</b></summary>
        <ul>
          <li>Each module starts with a line like <code># Module title</code>. Lines right under it can set <code>category:</code>, <code>summary:</code> and <code>minutes:</code>. Minutes are estimated if you leave them out.</li>
          <li>Each <code>## Heading</code> is a step. The text under it is the step, written in Markdown. Inside a step, use <code>###</code> for sub-headings, never <code>#</code> or <code>##</code>.</li>
          <li><code>## Quick check</code> holds the quiz: a <code>Question:</code> line, then options as <code>- option</code>, with <code>[x]</code> marking the right one.</li>
          <li>To make a pathway, start the file with a header: <code>---</code>, then <code>type: pathway</code>, <code>title:</code>, <code>category:</code>, <code>level:</code>, <code>summary:</code>, <code>description:</code>, then <code>---</code>. Optional sections before the first module: <code>## Before you begin</code>, <code>## You’ll leave able to</code> (bullets) and <code>## Final project</code>. Modules take the pathway’s category unless they set their own.</li>
          <li>Videos can’t go in a text file. Add them in the module editor after importing.</li>
        </ul>
        <button onClick={() => download('akamata-template.md', TEMPLATE)}>Download a template</button>
      </details>

      <div className="panel">
        <label htmlFor="imp-text">Paste your text, or choose a file</label>
        <textarea id="imp-text" className="code" value={text} onChange={(e) => { setText(e.target.value); setRes(null) }} />
        <div className="row">
          <label className="btn">Choose a file<input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden onChange={onFile} /></label>
          <button className="primary" onClick={check}>Check the file</button>
        </div>
        {note && <p role="alert">{note}</p>}
      </div>

      {res && (
        <div className="panel">
          <h2>Preview</h2>
          <p className="muted">{res.pathway ? '1 pathway, ' : ''}{n} {n === 1 ? 'module' : 'modules'}, {steps} {steps === 1 ? 'step' : 'steps'}, {quizzes} {quizzes === 1 ? 'quiz' : 'quizzes'}</p>

          {res.errors.length > 0 && (
            <>
              <b>Fix these first</b>
              <ul className="issues bad">{res.errors.map((e, i) => <li key={i}>{where(e)}{e.msg}</li>)}</ul>
            </>
          )}
          {res.warnings.length > 0 && (
            <>
              <b>Worth a look</b>
              <ul className="issues warn">{res.warnings.map((e, i) => <li key={i}>{where(e)}{e.msg}</li>)}</ul>
            </>
          )}

          {res.errors.length === 0 && (
            <>
              {res.pathway && (
                <div className="pv">
                  <div>
                    <b>{res.pathway.title}</b> <span className="tag">Pathway</span> <span className="tag">{exP[lc(res.pathway.title)] ? 'Already exists' : 'New'}</span>
                    <div className="muted">{res.pathway.category}, {res.pathway.level}, {n} {n === 1 ? 'stage' : 'stages'}</div>
                  </div>
                  {exP[lc(res.pathway.title)] && (
                    <select value={pick.p} onChange={(e) => setPick((p) => ({ ...p, p: e.target.value }))} aria-label="What to do with the existing pathway">
                      {choices('pathway').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  )}
                </div>
              )}
              {res.modules.map((m, i) => (
                <div className="pv" key={i}>
                  <div>
                    <b>{m.title}</b> <span className="tag">{exM[lc(m.title)] ? 'Already exists' : 'New'}</span>
                    <div className="muted">
                      {m.category}, {m.steps.length} {m.steps.length === 1 ? 'step' : 'steps'}{m.quiz ? ', quiz' : ''}, {m.minsEstimated ? 'about ' : ''}{m.mins} min{m.minsEstimated ? ' (estimated)' : ''}
                    </div>
                  </div>
                  {exM[lc(m.title)] && (
                    <select value={pick['m' + i]} onChange={(e) => setPick((p) => ({ ...p, ['m' + i]: e.target.value }))} aria-label={`What to do with the existing module ${m.title}`}>
                      {choices('module').map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  )}
                </div>
              ))}
              <div className="row">
                <span className="muted">Everything new is created as a draft.</span>
                <button className="primary" disabled={busy} onClick={save}>{busy ? 'Importing…' : 'Create drafts'}</button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
