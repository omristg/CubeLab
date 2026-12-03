/** Merging one user's data between devices. Pure: no browser or network code. */
import type { SetId } from '../data/cases'
import type { AppState } from '../store'
import { setSelected } from './session'

/**
 * One synced value. `j` is its JSON, absent once deleted. The later `t` wins.
 * `s`: the account has it. `f`: from a newer app version; kept but not understood here.
 */
export interface Rec { t: number; j?: string; s?: 1; f?: 1 }
/** Keyed by "shard/id". A shard is one stored document. */
export type Records = Record<string, Rec>

const SETS: SetId[] = ['OLL', 'PLL']
/** The access rules accept 2025 up to next year, and 2000-01 for everything else. */
const month = (at: number) => {
  const d = new Date(at)
  const y = d.getUTCFullYear()
  return y >= 2025 && y <= 2099 ? d.toISOString().slice(0, 7) : '2000-01'
}
const shardOf = (key: string) => key.slice(0, key.indexOf('/'))
const idOf = (key: string) => key.slice(key.indexOf('/') + 1)

/** Everything that syncs. PDF files, build history and scrambles stay on the device. */
export function flatten(state: AppState): Record<string, string> {
  const out: Record<string, string> = {}
  const put = (shard: string, id: string, v: unknown) => { out[`${shard}/${id}`] = JSON.stringify(v) }
  for (const [k, v] of Object.entries(state.prefs)) put('prefs', k, v)
  for (const set of SETS) {
    const s = state.sessions[set]
    for (const [id, m] of Object.entries(s.mastery)) put('progress', id, { value: m.value, locked: m.locked })
    if (s.selected.length) put('choices', `selected:${set}`, s.selected)
  }
  for (const p of state.presets) put('choices', `preset:${p.id}`, { name: p.name, set: p.set, ids: p.ids })
  for (const [id, alg] of Object.entries(state.algs)) put('algs', id, alg)
  for (const i of state.library) {
    if (i.kind !== 'pdf') put('library', i.id, { kind: i.kind, title: i.title, url: i.url, topic: i.topic, caseIds: i.caseIds, notes: i.notes, at: i.at })
  }
  for (const s of state.solving.solves) put(`solves-${month(s.at)}`, s.id, { ms: s.ms, scramble: s.scramble, at: s.at, penalty: s.penalty })
  return out
}
/** Whether there is anything beyond preferences worth keeping. */
export const hasData = (flat: Record<string, unknown>) => Object.keys(flat).some((k) => shardOf(k) !== 'prefs')

function parse(j: string): any {
  try {
    return JSON.parse(j)
  } catch {
    return undefined
  }
}

/** State holding exactly the recorded values, still to be passed through cleanState. */
export function applyRecords(base: AppState, recs: Records): AppState {
  const next: any = {
    ...base,
    prefs: { ...base.prefs },
    sessions: { OLL: { ...base.sessions.OLL, mastery: {} }, PLL: { ...base.sessions.PLL, mastery: {} } },
    presets: [], algs: {}, library: [], solving: { ...base.solving, solves: [] },
  }
  const selected: Record<string, unknown> = {}
  for (const [key, r] of Object.entries(recs)) {
    const v = r.j === undefined ? undefined : parse(r.j)
    if (v === undefined || v === null) continue
    const id = idOf(key)
    const shard = shardOf(key)
    if (shard === 'prefs') next.prefs[id] = v
    else if (shard === 'progress') {
      const set = id.slice(0, id.indexOf('-')) as SetId
      if (SETS.includes(set)) next.sessions[set].mastery[id] = v
    } else if (shard === 'algs') next.algs[id] = v
    else if (shard === 'library') next.library.push({ ...v, id })
    else if (shard === 'choices' && id.startsWith('preset:')) next.presets.push({ ...v, id: id.slice(7) })
    else if (shard === 'choices' && id.startsWith('selected:')) selected[id.slice(9)] = v
    else if (shard.startsWith('solves-')) next.solving.solves.push({ ...v, id })
  }
  for (const set of SETS) {
    const ids = selected[set]
    const list = Array.isArray(ids) ? ids.filter((i): i is string => typeof i === 'string') : []
    if (JSON.stringify(list) !== JSON.stringify(base.sessions[set].selected)) {
      next.sessions[set] = { ...setSelected(base.sessions[set], list), mastery: next.sessions[set].mastery }
    }
  }
  next.library.push(...base.library.filter((i) => i.kind === 'pdf'))
  next.library.sort((a: any, b: any) => (Number(b.at) || 0) - (Number(a.at) || 0))
  next.presets.sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)))
  next.solving.solves.sort((a: any, b: any) => (Number(a.at) || 0) - (Number(b.at) || 0))
  return next
}

/** Records after local edits: changed values are stamped, missing ones become deletions. */
export function track(flat: Record<string, string>, recs: Records, now: number): Records {
  let out = recs
  const set = (key: string, r: Rec) => {
    if (out === recs) out = { ...recs }
    out[key] = r
  }
  for (const [key, j] of Object.entries(flat)) {
    const r = recs[key]
    if (r?.j !== j) set(key, { t: Math.max(now, (r?.t ?? 0) + 1), j })
  }
  for (const [key, r] of Object.entries(recs)) {
    if (r.j !== undefined && !r.f && !(key in flat)) set(key, { t: Math.max(now, r.t + 1) })
  }
  return out
}

const beats = (a: Rec, b: Rec) => a.t > b.t || (a.t === b.t && (a.j ?? '') > (b.j ?? ''))

/** Takes in what the account holds. Local values that win stay marked as not yet sent. */
export function mergeRemote(local: Records, remote: Records): Records {
  const out = { ...local }
  for (const [key, r] of Object.entries(remote)) {
    const l = out[key]
    if (!l || beats(r, l)) out[key] = { t: r.t, ...(r.j !== undefined && { j: r.j }), s: 1 }
    else if (l.t === r.t && l.j === r.j) out[key] = { ...l, s: 1 }
    else out[key] = { t: l.t, ...(l.j !== undefined && { j: l.j }), ...(l.f && { f: 1 as const }) }
  }
  return out
}

/** After applying records to the state: accept what the app normalized, protect what it could not read. */
export function settle(recs: Records, flat: Record<string, string>): Records {
  const out: Records = {}
  for (const [key, r] of Object.entries(recs)) {
    if (r.j === undefined) out[key] = r
    else if (!(key in flat)) out[key] = { ...r, f: 1 }
    else {
      const { f: _, ...rest } = r
      out[key] = { ...rest, j: flat[key] }
    }
  }
  return out
}

export const unsentShards = (recs: Records) => [...new Set(Object.keys(recs).filter((k) => !recs[k].s).map(shardOf))]
export const shardRecords = (recs: Records, shard: string): Records =>
  Object.fromEntries(Object.entries(recs).filter(([k]) => shardOf(k) === shard))

/** Stored form of one shard. */
export const encodeShard = (recs: Records) =>
  JSON.stringify(Object.fromEntries(Object.entries(recs).map(([k, r]) => [idOf(k), r.j === undefined ? [r.t] : [r.t, r.j]])))

export function decodeShard(shard: string, data: unknown): Records {
  const raw = typeof data === 'string' ? parse(data) : undefined
  const out: Records = {}
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out
  for (const [id, v] of Object.entries(raw)) {
    if (!Array.isArray(v) || !Number.isFinite(v[0])) continue
    out[`${shard}/${id}`] = { t: v[0], ...(typeof v[1] === 'string' && { j: v[1] }) }
  }
  return out
}

/** How to join this device's data with an account on first sign-in. */
export type Join = 'merge' | 'account' | 'device'

export function join(how: Join, flat: Record<string, string>, remote: Records, now: number): Records {
  if (how === 'account') return mergeRemote({}, remote)
  if (how === 'merge') {
    // The oldest possible time: the account wins wherever it already has an entry.
    return mergeRemote(Object.fromEntries(Object.entries(flat).map(([k, j]) => [k, { t: 1, j }])), remote)
  }
  const out: Records = {}
  for (const [k, r] of Object.entries(remote)) out[k] = r.j === undefined ? { ...r, s: 1 } : { t: Math.max(now, r.t + 1) }
  for (const [k, j] of Object.entries(flat)) out[k] = { t: Math.max(now, (remote[k]?.t ?? 0) + 1), j }
  return out
}
