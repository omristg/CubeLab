import { expect, it } from 'vitest'
import { cleanLibrary, webUrl, youtubeEmbed } from '../src/engine/library'
import { cleanState } from '../src/store'
import { readBackup } from '../src/backup'

it('accepts only web addresses', () => {
  expect(webUrl('cube.academy/oll-algs#awkward')).toBe('https://cube.academy/oll-algs#awkward')
  expect(webUrl(' http://a.com ')).toBe('http://a.com/')
  expect(webUrl('example.com:8080/x')).toBe('https://example.com:8080/x')
  for (const bad of ['', 'javascript:alert(1)', 'data:text/html,x', 'file:///c:/x', 'hello', 'https://']) expect(webUrl(bad)).toBeUndefined()
})
it('reads YouTube links', () => {
  const id = 'QVXKNAjl_0k'
  const e = `https://www.youtube-nocookie.com/embed/${id}`
  for (const u of [`https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}`, `https://m.youtube.com/shorts/${id}`, `https://www.youtube.com/live/${id}?x=1`]) expect(youtubeEmbed(u)).toBe(e)
  expect(youtubeEmbed(`https://youtu.be/${id}?t=1m5s`)).toBe(`${e}?start=65`)
  expect(youtubeEmbed(`https://www.youtube.com/watch?v=${id}&t=90`)).toBe(`${e}?start=90`)
  for (const u of ['https://www.youtube.com/@x', `https://evil.com/watch?v=${id}`, 'https://youtu.be/bad"><']) expect(youtubeEmbed(u)).toBeUndefined()
})
it('drops unsafe library items', () => {
  const ok = { id: 'a', title: 'A', kind: 'link', url: 'https://a.com' }
  expect(cleanLibrary([ok, { ...ok, url: 'javascript:alert(1)' }, { title: 'x' }, null, { id: 'p', title: 'P', kind: 'pdf' }]).map((i) => i.id)).toEqual(['a', 'p'])
  expect(cleanLibrary('x')).toEqual([])
})
it('cleans damaged state', () => {
  const s = cleanState({
    sessions: { OLL: { selected: ['OLL-1', 'PLL-T', 'zzz'], items: [{ caseId: 'OLL-1', setup: 'Q' }, { caseId: 'OLL-1', setup: "R U'" }, null], cursor: 99, mastery: { 'OLL-1': { value: 900 } } }, PLL: 5 },
    algs: { 'OLL-27': 'R U Q', 'OLL-45': "F R U R' U' F'", nope: 'R' },
    solving: { solves: [{ id: 'x', ms: 'y' }, { id: 'z', ms: 5, penalty: '?' }], scrambles: ['<x>'], cursor: 7 },
  })
  expect(s.sessions.OLL).toMatchObject({ selected: ['OLL-1'], cursor: 0, mastery: { 'OLL-1': { value: 100, locked: false } } })
  expect(s.sessions.OLL.items.length).toBe(1)
  expect(s.sessions.PLL.selected).toEqual([])
  expect(Object.keys(s.algs)).toEqual(['OLL-45'])
  expect(s.solving).toMatchObject({ scrambles: [], cursor: 0, solves: [{ id: 'z', penalty: 'none' }] })
  expect(cleanState(null).prefs.inspection).toBe(false)
})
it('backups round trip and reject other files', async () => {
  const state = cleanState({ sessions: {}, library: [{ id: 'p', title: 'P', kind: 'pdf' }, { id: 'q', title: 'Q', kind: 'pdf' }] })
  const b = readBackup(JSON.stringify({ app: 'cubelab-backup', version: 1, date: '2026-12-03', state, files: { p: `data:application/pdf;base64,${btoa('%PDF-1')}` } }))
  expect(b.state).toEqual(state)
  expect(await b.files.get('p')!.text()).toBe('%PDF-1')
  expect(b.missingFiles).toBe(1)
  for (const bad of ['x', '{}', 'null', '{"app":"cubelab-backup","version":1}']) expect(() => readBackup(bad)).toThrow('not a CubeLab backup')
  expect(() => readBackup(JSON.stringify({ app: 'cubelab-backup', version: 2, state }))).toThrow('newer')
})
