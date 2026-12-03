import { useSyncExternalStore } from 'react'
import { isReady } from '../data/catalog'
import type { SetId } from '../data/cases'

export type Route = { page: 'home' | 'settings' | 'timer' | 'library' | 'guide' | 'privacy' } | { page: 'practice' | 'algorithms'; set: SetId }

/** Hash routes work on GitHub Pages without server rules: #/practice/3x3/OLL */
function parse(hash: string): Route {
  const [page, , set] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'settings' || page === 'timer' || page === 'library' || page === 'guide' || page === 'privacy') return { page }
  if ((page === 'practice' || page === 'algorithms') && isReady(set)) return { page, set }
  return { page: 'home' }
}
const subscribe = (l: () => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}
export const useRoute = (): Route => parse(useSyncExternalStore(subscribe, () => window.location.hash))
export const href = (page: 'practice' | 'algorithms', set: string) => `#/${page}/3x3/${set}`
