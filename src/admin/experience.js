// Which operator experience is open: the current one (v1) or Operator Dashboard v2, where new features are
// tried out on the same system and data. Kept between visits; /admin?exp=v2 opens v2 from a link.
import { useSyncExternalStore } from 'react'

// The published site only has v2 of the operator dashboard
export const SITE = import.meta.env.MODE === 'site'
const KEY = 'bbx-exp'
const subs = new Set()
export const getExp = () => (SITE || localStorage.getItem(KEY) === 'v2' ? 'v2' : 'v1')
export function setExp(x) {
  if (x === 'v2') localStorage.setItem(KEY, 'v2'); else localStorage.removeItem(KEY)
  subs.forEach((f) => f())
}
export function useExp() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, getExp)
}
const q = new URLSearchParams(window.location.search).get('exp')
if (q === 'v2' || q === 'v1') setExp(q)
