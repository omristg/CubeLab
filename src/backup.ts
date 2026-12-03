import { getFile, pruneFiles, putFiles } from './files'
import { cleanState, getState, replaceState, type AppState } from './store'

const APP = 'cubelab-backup'

export interface Backup { state: AppState; files: Map<string, Blob>; date: string; missingFiles: number }

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })

function fromDataUrl(url: string): Blob {
  const bytes = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: 'application/pdf' })
}

export async function exportBackup(includeFiles: boolean): Promise<Blob> {
  const state = getState()
  const parts: string[] = [`{"app":"${APP}","version":1,"date":${JSON.stringify(new Date().toISOString())},"state":${JSON.stringify(state)},"files":{`]
  let first = true
  if (includeFiles) {
    for (const item of state.library.filter((i) => i.kind === 'pdf')) {
      const blob = await getFile(item.id)
      if (!blob) continue
      parts.push(`${first ? '' : ','}${JSON.stringify(item.id)}:"`, await toDataUrl(blob), '"')
      first = false
    }
  }
  parts.push('}}')
  return new Blob(parts, { type: 'application/json' })
}

export function readBackup(text: string): Backup {
  let raw
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('This file is not a CubeLab backup.')
  }
  if (raw?.app !== APP || !raw.state?.sessions) throw new Error('This file is not a CubeLab backup.')
  if (raw.version !== 1) throw new Error('This backup was made by a newer version of CubeLab.')
  const state = cleanState(raw.state)
  const files = new Map<string, Blob>()
  const pdfs = state.library.filter((i) => i.kind === 'pdf')
  for (const i of pdfs) {
    const data = raw.files?.[i.id]
    if (typeof data === 'string' && data.startsWith('data:')) files.set(i.id, fromDataUrl(data))
  }
  return { state, files, date: String(raw.date ?? ''), missingFiles: pdfs.length - files.size }
}

/** Replaces everything on this device. Files go first, so a failure leaves the old data untouched. */
export async function restoreBackup(b: Backup): Promise<void> {
  await putFiles(b.files)
  replaceState(b.state)
  await pruneFiles(b.state.library.map((i) => i.id)).catch(() => undefined)
}
