export type LibraryKind = 'link' | 'youtube' | 'pdf'
export interface LibraryItem {
  id: string
  kind: LibraryKind
  title: string
  /** Web address; empty for uploaded files, which are stored under the item id. */
  url: string
  /** 'General', or a set id such as OLL. */
  topic: string
  caseIds: string[]
  notes: string
  at: number
}

/** A safe http(s) address, or undefined. A missing scheme is filled in. */
export function webUrl(text: string): string | undefined {
  const t = text.trim()
  if (!t) return undefined
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) && !/^[^/]+\.[^/]+:\d/.test(t) ? t : `https://${t}`)
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname.includes('.') ? u.href : undefined
  } catch {
    return undefined
  }
}

/** Embed address for a YouTube video link. */
export function youtubeEmbed(url: string): string | undefined {
  try {
    const u = new URL(url)
    const host = u.hostname.replace(/^(www|m|music)\./, '')
    let id: string | null | undefined
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0]
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.pathname === '/watch' ? u.searchParams.get('v') : /^\/(?:shorts|embed|live)\/([^/]+)/.exec(u.pathname)?.[1]
    }
    if (!id || !/^[\w-]{11}$/.test(id)) return undefined
    const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(u.searchParams.get('t') ?? u.searchParams.get('start') ?? '')
    const start = m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0
    return `https://www.youtube-nocookie.com/embed/${id}${start ? `?start=${start}` : ''}`
  } catch {
    return undefined
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v : '')

/** Items read from storage or a backup; anything malformed or unsafe is dropped. */
export function cleanLibrary(raw: unknown): LibraryItem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r): LibraryItem[] => {
    const id = str(r?.id)
    const title = str(r?.title)
    if (!id || !title) return []
    const base = {
      id, title, topic: str(r.topic) || 'General', notes: str(r.notes), at: Number(r.at) || 0,
      caseIds: Array.isArray(r.caseIds) ? r.caseIds.filter((c: unknown) => typeof c === 'string') : [],
    }
    if (r.kind === 'pdf') return [{ ...base, kind: 'pdf', url: '' }]
    const url = webUrl(str(r.url))
    return url ? [{ ...base, kind: youtubeEmbed(url) ? 'youtube' : 'link', url }] : []
  })
}
