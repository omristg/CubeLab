import { useSyncExternalStore } from 'react'
import { isReady } from '../data/catalog'
import { caseById, type SetId } from '../data/cases'

export type Route = { page: 'home' | 'settings' | 'timer' | 'library' | 'guide' | 'privacy' } | { page: 'practice' | 'algorithms'; set: SetId; caseId?: string }

/** #/practice/3x3/OLL is the whole selection; #/practice/3x3/OLL/OLL-21 is one case. */
function parse(hash: string): Route {
  const [page, , set, id] = hash.replace(/^#\/?/, '').split('/')
  if (page === 'settings' || page === 'timer' || page === 'library' || page === 'guide' || page === 'privacy') return { page }
  if ((page === 'practice' || page === 'algorithms') && isReady(set)) return { page, set, caseId: id && caseById(id)?.set === set ? id : undefined }
  return { page: 'home' }
}
const subscribe = (l: () => void) => {
  window.addEventListener('hashchange', l)
  return () => window.removeEventListener('hashchange', l)
}
export const useRoute = (): Route => parse(useSyncExternalStore(subscribe, () => window.location.hash))
export const href = (page: 'practice' | 'algorithms', set: string, caseId?: string) => `#/${page}/3x3/${set}${caseId ? `/${caseId}` : ''}`
