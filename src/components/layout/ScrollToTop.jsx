import { useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

const positions = new Map()
const BROWSE_PATHS = new Set(['/movies', '/tv', '/search'])

export default function ScrollToTop() {
  const { key, pathname } = useLocation()
  const navigationType = useNavigationType()
  const previousPath = useRef(null)

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.history.scrollRestoration = previous
    }
  }, [])

  useLayoutEffect(() => {
    const tracked = BROWSE_PATHS.has(pathname)
    if (navigationType === 'POP' && tracked && positions.has(key)) {
      window.scrollTo({ top: positions.get(key), behavior: 'instant' })
    } else if (previousPath.current !== pathname) {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
    previousPath.current = pathname
    if (!tracked) return undefined

    const savePosition = () => positions.set(key, window.scrollY)
    savePosition()
    if (positions.size > 60) positions.delete(positions.keys().next().value)
    window.addEventListener('scroll', savePosition, { passive: true })
    return () => window.removeEventListener('scroll', savePosition)
  }, [key, pathname, navigationType])

  return null
}
