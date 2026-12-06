// A plain-text format for importing and exporting guides (modules) and pathways.
//
//   ---                       optional header; "type: pathway" makes the file a pathway
//   type: pathway
//   title: ...  category: ...  level: ...  summary: ...  description: ...
//   ---
//   ## Before you begin       pathway sections: bullets, bullets, then text
//   ## You’ll leave able to
//   ## Final project
//   # Module title            each "# " line starts a module
//   category: / summary: / minutes:     optional lines directly under the title
//   ## Step title             each "## " heading is a step
//   ## Quick check            the quiz: "Question: ..." then "- option" / "- [x] option"

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

const norm = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const fenceLine = (t) => /^\s*(```|~~~)/.test(t)
const bodyOf = (lines) => lines.map((l) => l.t).join('\n').trim()

// Splits lines into an intro (before the first "## ") and "## " sections, ignoring headings inside code blocks.
function sections(lines) {
  const intro = []
  const items = []
  let cur = null
  let fence = false
  for (const l of lines) {
    if (fenceLine(l.t)) fence = !fence
    if (!fence && /^## \S/.test(l.t)) {
      cur = { title: l.t.slice(3).trim(), line: l.n, lines: [] }
      items.push(cur)
      continue
    }
    ;(cur ? cur.lines : intro).push(l)
  }
  return { intro, items }
}

export function parseImport(raw) {
  const lines = String(raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
  const errors = []
  const warnings = []
  const err = (line, msg) => errors.push({ line, msg })
  const warn = (line, msg) => warnings.push({ line, msg })
  const done = (extra) => ({ kind: 'modules', pathway: null, modules: [], ...extra, errors: errors.sort((a, b) => a.line - b.line), warnings })

  // Optional header block
  let i = 0
  while (i < lines.length && !lines[i].trim()) i++
  let fm = null
  let fmLine = 1
  if (lines[i] && lines[i].trim() === '---') {
    fmLine = i + 1
    let j = i + 1
    while (j < lines.length && lines[j].trim() !== '---') j++
    if (j >= lines.length) {
      err(fmLine, 'The header block starts with --- but is never closed with another ---.')
      return done()
    }
    fm = {}
    for (let k = i + 1; k < j; k++) {
      if (!lines[k].trim()) continue
      const m = lines[k].match(/^([A-Za-z_ ]+?)\s*:\s*(.*)$/)
      if (!m) { warn(k + 1, 'This header line isn’t in "key: value" form, so it was ignored.'); continue }
      fm[m[1].toLowerCase().replace(/\s+/g, '_')] = m[2].trim().replace(/^(["'])(.*)\1$/, '$2')
    }
    i = j + 1
  }
  const isPathway = !!fm && norm(fm.type || '') === 'pathway'
  if (fm && !isPathway) err(fmLine, 'The header block needs "type: pathway". A file with only modules has no header.')

  // Split the rest into the pathway intro and one block per "# " module heading
  const pre = []
  const blocks = []
  let cur = null
  let fence = false
  for (let k = i; k < lines.length; k++) {
    const l = { t: lines[k], n: k + 1 }
    if (fenceLine(l.t)) fence = !fence
    if (!fence && /^# \S/.test(l.t)) {
      cur = { title: l.t.slice(2).trim(), line: l.n, lines: [] }
      blocks.push(cur)
      continue
    }
    ;(cur ? cur.lines : pre).push(l)
  }
  if (fence) err(lines.length, 'A code block (```) is opened but never closed.')

  // Pathway details
  let pathway = null
  if (isPathway) {
    pathway = {
      title: fm.title || '', category: fm.category || '', level: fm.level || 'Beginner',
      summary: fm.summary || '', description: fm.description || '',
      before_you_begin: [], outcomes: [], project_title: '', project_text: ''
    }
    if (!pathway.title) err(fmLine, 'The pathway needs a title: add "title: ..." to the header.')
    if (!pathway.category) err(fmLine, 'The pathway needs a category: add "category: ..." to the header.')
    const level = LEVELS.find((l) => l.toLowerCase() === pathway.level.toLowerCase())
    if (level) pathway.level = level
    else err(fmLine, `The level "${pathway.level}" isn’t one of: ${LEVELS.join(', ')}.`)

    const { intro, items } = sections(pre)
    const stray = intro.find((l) => l.t.trim())
    if (stray) warn(stray.n, 'Text before the first module, outside a section, was ignored.')
    for (const s of items) {
      const key = norm(s.title)
      if (key === 'before you begin' || key === "you'll leave able to" || key === 'you will leave able to') {
        const list = []
        for (const l of s.lines) {
          if (!l.t.trim()) continue
          const m = l.t.match(/^\s*[-*]\s+(.*)$/)
          if (m) list.push(m[1].trim())
          else warn(l.n, 'Only bullet lines ("- item") are used in this section.')
        }
        if (key === 'before you begin') pathway.before_you_begin = list
        else pathway.outcomes = list
      } else if (key === 'final project') {
        const ls = s.lines.slice()
        const first = ls.findIndex((l) => l.t.trim())
        const m = first >= 0 ? ls[first].t.match(/^title\s*:\s*(.*)$/i) : null
        if (m) { pathway.project_title = m[1].trim(); ls.splice(first, 1) }
        pathway.project_text = bodyOf(ls)
      } else {
        warn(s.line, `The section "${s.title}" isn’t used in a pathway header, so it was ignored.`)
      }
    }
  } else {
    const stray = pre.find((l) => l.t.trim())
    if (stray) err(stray.n, 'Text before the first module. Each module starts with a line like "# My module title".')
  }

  function parseQuiz(s) {
    let q = ''
    const o = []
    let a = -1
    for (const l of s.lines) {
      if (!l.t.trim()) continue
      const qm = l.t.match(/^question\s*:\s*(.*)$/i)
      if (qm && !q) { q = qm[1].trim(); continue }
      const om = l.t.match(/^\s*[-*]\s+(\[[ xX]\]\s*)?(.*)$/)
      if (om) {
        const text = om[2].trim()
        if (!text) { err(l.n, 'This answer option is empty.'); continue }
        if (om[1] && /[xX]/.test(om[1])) {
          if (a >= 0) err(l.n, 'More than one answer is marked correct. Mark exactly one with [x].')
          else a = o.length
        }
        o.push(text)
        continue
      }
      err(l.n, 'Unexpected line in the Quick check. Use "Question: ..." and then a list of options.')
    }
    if (!q) err(s.line, 'The Quick check needs a line starting "Question:".')
    if (o.length < 2) err(s.line, 'The Quick check needs at least two answer options.')
    if (o.length > 6) err(s.line, 'The Quick check can have at most six answer options.')
    if (o.length >= 2 && a < 0) err(s.line, 'The Quick check has no correct answer. Mark one option with [x].')
    return { q, o, a }
  }

  function parseModule(b, defaultCategory) {
    const { intro, items } = sections(b.lines)
    const meta = {}
    for (const l of intro) {
      if (!l.t.trim()) continue
      const m = l.t.match(/^(category|summary|minutes)\s*:\s*(.*)$/i)
      if (m) meta[m[1].toLowerCase()] = m[2].trim()
      else err(l.n, 'Text isn’t allowed between a module title and its first ## step. Put it under a ## step heading.')
    }
    const mod = {
      title: b.title, line: b.line, category: meta.category || defaultCategory,
      summary: meta.summary || '', steps: [], quiz: null, mins: 0, minsEstimated: false
    }
    if (!mod.category) {
      err(b.line, `"${b.title}" has no category. Add "category: ..." on the line under its title.`)
    }
    for (const s of items) {
      if (norm(s.title) === 'quick check') {
        if (mod.quiz) { err(s.line, 'This module has more than one Quick check.'); continue }
        mod.quiz = parseQuiz(s)
      } else {
        const text = bodyOf(s.lines)
        if (!text) err(s.line, `The step "${s.title}" has no text.`)
        mod.steps.push({ t: s.title, b: text })
      }
    }
    if (!mod.steps.length) err(b.line, `"${b.title}" needs at least one ## step.`)
    if (meta.minutes) {
      if (/^\d+$/.test(meta.minutes) && +meta.minutes > 0) mod.mins = +meta.minutes
      else err(b.line, 'minutes must be a whole number, for example "minutes: 12".')
    }
    if (!mod.mins) {
      const words = [...mod.steps.map((s) => s.b), mod.quiz ? mod.quiz.q + ' ' + mod.quiz.o.join(' ') : '']
        .join(' ').split(/\s+/).filter(Boolean).length
      mod.mins = Math.max(2, Math.round(words / 120))
      mod.minsEstimated = true
    }
    return mod
  }

  const modules = blocks.map((b) => parseModule(b, pathway?.category || ''))
  if (!blocks.length) err(1, 'No modules found. Each module starts with a line like "# My module title".')
  const seen = new Set()
  for (const m of modules) {
    const k = m.title.toLowerCase()
    if (seen.has(k)) err(m.line, `Two modules in this file share the title "${m.title}". Give each a different title.`)
    seen.add(k)
  }
  return done({ kind: isPathway ? 'pathway' : 'modules', pathway, modules })
}

// ---------- export ----------

// Headings inside a step would be read as new steps or modules, so push them down to level three.
function safeBody(b) {
  let fence = false
  return String(b || '').trim().split('\n').map((l) => {
    if (fenceLine(l)) fence = !fence
    return !fence ? l.replace(/^#{1,2}(\s)/, '###$1') : l
  }).join('\n')
}

export function moduleToMarkdown(m, { withCategory = true } = {}) {
  const out = [`# ${oneLine(m.title)}`]
  if (withCategory && m.role) out.push(`category: ${oneLine(m.role)}`)
  if (m.summary) out.push(`summary: ${oneLine(m.summary)}`)
  out.push(`minutes: ${m.mins}`, '')
  for (const s of m.steps) {
    out.push(`## ${oneLine(s.t)}`, '', safeBody(s.b) || '*Video step: add the video again in the editor.*', '')
  }
  if (m.quiz) {
    out.push('## Quick check', '', `Question: ${oneLine(m.quiz.q)}`)
    m.quiz.o.forEach((o, i) => out.push(`- ${i === m.quiz.a ? '[x] ' : ''}${oneLine(o)}`))
    out.push('')
  }
  return out.join('\n')
}

export function pathwayToMarkdown(pw, mods) {
  const out = ['---', 'type: pathway', `title: ${oneLine(pw.title)}`, `category: ${oneLine(pw.category)}`, `level: ${pw.level}`]
  if (pw.summary) out.push(`summary: ${oneLine(pw.summary)}`)
  if (pw.description) out.push(`description: ${oneLine(pw.description)}`)
  out.push('---', '')
  if (pw.before_you_begin?.length) out.push('## Before you begin', ...pw.before_you_begin.map((t) => `- ${oneLine(t)}`), '')
  if (pw.outcomes?.length) out.push('## You’ll leave able to', ...pw.outcomes.map((t) => `- ${oneLine(t)}`), '')
  if (pw.project_title || pw.project_text) {
    out.push('## Final project')
    if (pw.project_title) out.push(`title: ${oneLine(pw.project_title)}`)
    out.push(safeBody(pw.project_text), '')
  }
  mods.forEach((m) => out.push(moduleToMarkdown(m, { withCategory: m.role !== pw.category })))
  return out.join('\n').trimEnd() + '\n'
}

export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'untitled'

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const TEMPLATE = `---
type: pathway
title: Running Meta Ads
category: Marketing
level: Beginner
summary: From “where do I start?” to your first campaign.
description: Learn the basics of paid ads on Facebook and Instagram, one small stage at a time.
---

## Before you begin
- A laptop and an internet connection
- A Meta account

## You’ll leave able to
- Match a campaign objective to a business goal
- Build and launch a small campaign

## Final project
title: Launch a small campaign
Plan and launch a small campaign for a local business.

# Start with a clear purpose
summary: Decide what the campaign is for before you spend anything.
minutes: 12

## Why start with a goal
Write the step text here in Markdown.

Leave a blank line for a new paragraph.

- Use dashes for bullet points
- Use **bold** for emphasis

## Quick check
Question: What should come first?
- Choosing a budget
- [x] Choosing a goal
- Writing the ad copy

# Get your foundations in place
category: Marketing

## Set up your accounts
Add as many modules and steps as you need.
`
