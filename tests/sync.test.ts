import { describe, expect, it } from 'vitest'
import { applyRecords, decodeShard, encodeShard, flatten, hasData, join, mergeRemote, settle, shardRecords, track, unsentShards, type Records } from '../src/engine/sync'
import { cleanState, type AppState } from '../src/store'

/** The account storage: one text per shard. */
class Cloud {
  shards: Record<string, string> = {}
  list(): Records {
    return Object.assign({}, ...Object.entries(this.shards).map(([s, d]) => decodeShard(s, d)))
  }
}
/** The same steps as src/sync.ts, without a browser. */
class Device {
  state: AppState = cleanState(null)
  recs: Records = {}
  constructor(public now = 1000) {}
  edit(fn: (s: AppState) => AppState) {
    this.state = cleanState(fn(this.state))
    this.recs = track(flatten(this.state), this.recs, ++this.now)
    return this
  }
  adopt(recs: Records, base = this.state) {
    this.state = cleanState(applyRecords(base, recs))
    this.recs = settle(recs, flatten(this.state))
  }
  sync(cloud: Cloud, between?: () => void) {
    this.adopt(mergeRemote(this.recs, cloud.list()))
    for (const shard of unsentShards(this.recs)) {
      const sent = mergeRemote(shardRecords(this.recs, shard), decodeShard(shard, cloud.shards[shard]))
      cloud.shards[shard] = encodeShard(sent)
      between?.()
      this.adopt(mergeRemote(this.recs, sent))
    }
    return this
  }
}
const rate = (id: string, value: number) => (s: AppState): AppState => {
  const set = id.slice(0, 3) as 'OLL'
  return { ...s, sessions: { ...s.sessions, [set]: { ...s.sessions[set], mastery: { ...s.sessions[set].mastery, [id]: { value, locked: false } } } } }
}
const solve = (id: string, at: number) => (s: AppState): AppState => ({ ...s, solving: { ...s.solving, solves: [...s.solving.solves, { id, ms: 9000, scramble: 'R U', at, penalty: 'none' as const }] } })
const value = (d: Device, id: string) => d.state.sessions.OLL.mastery[id]?.value
const DEC = Date.UTC(2026, 11, 3)

describe('sync', () => {
  it('brings everything to a second device', () => {
    const cloud = new Cloud()
    const a = new Device().edit((s) => ({
      ...solve('s1', DEC)(rate('OLL-21', 80)(s)),
      algs: { 'OLL-45': "F R U R' U' F'" },
      presets: [{ id: 'p', name: 'Mine', set: 'PLL', ids: ['PLL-T'] }],
      library: [{ id: 'l', kind: 'link', title: 'L', url: 'https://a.com/', topic: 'OLL', caseIds: ['OLL-21'], notes: 'n', at: 5 }],
      prefs: { ...s.prefs, inspection: true },
    })).edit((s) => ({ ...s, sessions: { ...s.sessions, OLL: { ...s.sessions.OLL, selected: ['OLL-21', 'OLL-45'] } } })).sync(cloud)
    const b = new Device()
    b.sync(cloud)
    expect(flatten(b.state)).toEqual(flatten(a.state))
    expect(b.state.sessions.OLL.selected).toEqual(['OLL-21', 'OLL-45'])
    expect(unsentShards(a.recs)).toEqual([])
    expect(Object.keys(cloud.shards).sort()).toEqual(['algs', 'choices', 'library', 'prefs', 'progress', 'solves-2026-12'])
  })
  it('keeps offline edits of both devices', () => {
    const cloud = new Cloud()
    const a = new Device(1000).edit(rate('OLL-21', 80)).edit(solve('s1', DEC)).sync(cloud)
    const b = new Device(2000)
    b.sync(cloud)
    a.edit(rate('OLL-22', 10)).edit(solve('s2', DEC + 1))
    b.edit(rate('OLL-23', 20)).edit(solve('s3', DEC + 2)).sync(cloud)
    a.sync(cloud)
    b.sync(cloud)
    for (const d of [a, b]) {
      expect([value(d, 'OLL-21'), value(d, 'OLL-22'), value(d, 'OLL-23')]).toEqual([80, 10, 20])
      expect(d.state.solving.solves.map((s) => s.id)).toEqual(['s1', 's2', 's3'])
    }
  })
  it('lets the later edit of the same value win, whichever syncs first', () => {
    const cloud = new Cloud()
    const a = new Device(1000).edit(rate('OLL-21', 80)).sync(cloud)
    const b = new Device(5000)
    b.sync(cloud)
    b.edit(rate('OLL-21', 30)).sync(cloud)
    a.edit(rate('OLL-21', 60)).sync(cloud)
    b.sync(cloud)
    expect([value(a, 'OLL-21'), value(b, 'OLL-21')]).toEqual([30, 30])
  })
  it('can always change a value stamped by a clock that runs ahead', () => {
    const cloud = new Cloud()
    new Device(9_000_000).edit(rate('OLL-21', 80)).sync(cloud)
    const b = new Device(1000)
    b.sync(cloud)
    b.edit(rate('OLL-21', 30)).sync(cloud)
    b.sync(cloud)
    expect(value(b, 'OLL-21')).toBe(30)
  })
  it('spreads deletions and does not bring them back', () => {
    const cloud = new Cloud()
    const a = new Device(1000).edit(solve('s1', DEC)).edit(solve('s2', DEC)).sync(cloud)
    const b = new Device(2000)
    b.sync(cloud)
    b.edit((s) => ({ ...s, solving: { ...s.solving, solves: s.solving.solves.filter((x) => x.id !== 's1') } })).sync(cloud)
    a.sync(cloud)
    b.sync(cloud)
    expect([a, b].map((d) => d.state.solving.solves.map((s) => s.id))).toEqual([['s2'], ['s2']])
  })
  it('keeps an edit made while sending', () => {
    const cloud = new Cloud()
    const a = new Device().edit(rate('OLL-21', 80))
    let calls = 0
    a.sync(cloud, () => { if (++calls === 2) { a.edit(rate('OLL-21', 90)) } })
    expect(value(a, 'OLL-21')).toBe(90)
    expect(unsentShards(a.recs)).toContain('progress')
    a.sync(cloud)
    expect(cloud.list()['progress/OLL-21'].j).toContain('90')
  })
  it('never deletes what a newer version stored', () => {
    const cloud = new Cloud()
    cloud.shards = { progress: JSON.stringify({ 'F2L-1': [50, '{"value":70,"locked":false}'], 'OLL-21': [50, '{"value":70,"locked":false}'] }), future: '{"x":[5,"1"]}' }
    const a = new Device()
    a.sync(cloud)
    a.edit(rate('OLL-21', 20)).sync(cloud)
    expect(cloud.list()['progress/F2L-1']).toEqual({ t: 50, j: '{"value":70,"locked":false}' })
    expect(cloud.list()['progress/OLL-21'].j).toContain('20')
    expect(cloud.list()['future/x'].j).toBe('1')
  })
  it('settles: a second sync changes nothing', () => {
    const cloud = new Cloud()
    const a = new Device().edit(rate('OLL-21', 80)).sync(cloud)
    const before = JSON.stringify(cloud.shards)
    const recs = JSON.stringify(a.recs)
    a.sync(cloud)
    expect(JSON.stringify(cloud.shards)).toBe(before)
    expect(JSON.stringify(a.recs)).toBe(recs)
  })
  it('drops unsafe or damaged account data', () => {
    const cloud = new Cloud()
    cloud.shards = {
      library: JSON.stringify({ x: [5, JSON.stringify({ kind: 'link', title: 'X', url: 'javascript:alert(1)' })] }),
      progress: JSON.stringify({ 'OLL-21': [5, '{"value":900}'], 'OLL-22': ['x'], 'OLL-23': [5, 'not json'] }),
      algs: 'broken', choices: '[]',
      prefs: JSON.stringify({ inspection: [5, '"yes"'], __proto__x: [5, 'true'] }),
    }
    const a = new Device()
    a.sync(cloud)
    expect(a.state.library).toEqual([])
    expect(a.state.sessions.OLL.mastery).toEqual({ 'OLL-21': { value: 100, locked: false } })
    expect(a.state.prefs.inspection).toBe(false)
  })
  it('keeps PDF files on the device', () => {
    const pdf = { id: 'f', kind: 'pdf' as const, title: 'F', url: '', topic: 'General', caseIds: [], notes: '', at: 1 }
    const cloud = new Cloud()
    const a = new Device().edit((s) => ({ ...s, library: [pdf] })).edit(rate('OLL-21', 5)).sync(cloud)
    expect(a.state.library).toEqual([pdf])
    expect(cloud.shards.library).toBeUndefined()
  })
})

describe('first sign-in', () => {
  const setup = () => {
    const cloud = new Cloud()
    new Device().edit(rate('OLL-21', 80)).edit(rate('OLL-22', 70)).sync(cloud)
    const d = new Device(5000)
    d.state = cleanState(rate('OLL-23', 10)(rate('OLL-21', 5)(d.state)))
    return { cloud, d }
  }
  const all = (d: Device) => ['OLL-21', 'OLL-22', 'OLL-23'].map((id) => value(d, id))
  it('combines, with the account first', () => {
    const { cloud, d } = setup()
    d.adopt(join('merge', flatten(d.state), cloud.list(), d.now))
    d.sync(cloud)
    expect(all(d)).toEqual([80, 70, 10])
    expect(cloud.list()['progress/OLL-23'].j).toContain('10')
  })
  it('uses the account', () => {
    const { cloud, d } = setup()
    d.adopt(join('account', flatten(d.state), cloud.list(), d.now), cleanState(null))
    d.sync(cloud)
    expect(all(d)).toEqual([80, 70, undefined])
    expect(cloud.list()['progress/OLL-23']).toBeUndefined()
  })
  it('uses the device', () => {
    const { cloud, d } = setup()
    d.adopt(join('device', flatten(d.state), cloud.list(), d.now))
    d.sync(cloud)
    const other = new Device()
    other.sync(cloud)
    for (const x of [d, other]) expect(all(x)).toEqual([5, undefined, 10])
  })
  it('knows when there is nothing to lose', () => {
    expect(hasData(flatten(cleanState(null)))).toBe(false)
    expect(hasData(flatten(cleanState(rate('OLL-21', 5)(cleanState(null)))))).toBe(true)
  })
})
