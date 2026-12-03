import { supabase } from '../lib/supabase'
import { download, moduleToMarkdown, pathwayToMarkdown, slug } from '../lib/markdown'

// Downloads a guide or a whole pathway in the same text format the importer reads.
export default function ExportButton({ kind, id, title }) {
  async function run() {
    if (kind === 'module') {
      const { data } = await supabase.from('modules').select('*').eq('id', id).single()
      if (!data) return alert('Couldn’t load that guide.')
      return download(`${slug(title)}.md`, moduleToMarkdown(data))
    }
    const { data: pw } = await supabase.from('pathways').select('*').eq('id', id).single()
    if (!pw) return alert('Couldn’t load that pathway.')
    const { data: ms } = pw.module_ids.length
      ? await supabase.from('modules').select('*').in('id', pw.module_ids)
      : { data: [] }
    const byId = Object.fromEntries((ms || []).map((m) => [m.id, m]))
    download(`${slug(title)}.md`, pathwayToMarkdown(pw, pw.module_ids.map((x) => byId[x]).filter(Boolean)))
  }
  return <button onClick={run} title="Download as a text file that can be imported again">Export</button>
}
