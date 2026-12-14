import { supabase } from './supabase'

// Project brief files live in the same public "media" bucket, under briefs/.
const MARK = '/storage/v1/object/public/media/'

export const BRIEF_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.txt'
export const BRIEF_MAX_MB = 20

export const briefPath = (url) => {
  const i = typeof url === 'string' ? url.indexOf(MARK) : -1
  return i < 0 ? null : decodeURIComponent(url.slice(i + MARK.length).split('?')[0])
}

export async function uploadBrief(file) {
  if (file.size > BRIEF_MAX_MB * 1024 * 1024) throw new Error(`That file is over ${BRIEF_MAX_MB} MB.`)
  const safe = file.name.replace(/[^\w.-]+/g, '-')
  const path = `briefs/${crypto.randomUUID()}-${safe}`
  const { error } = await supabase.storage.from('media').upload(path, file, { contentType: file.type || undefined })
  if (error) throw error
  const { data } = supabase.storage.from('media').getPublicUrl(path)
  return { url: data.publicUrl, name: file.name }
}

export async function removeBrief(url) {
  const p = briefPath(url)
  if (!p) return
  const { error } = await supabase.storage.from('media').remove([p])
  if (error) console.error('Could not remove the brief:', error.message)
}
