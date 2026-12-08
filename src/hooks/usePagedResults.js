import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { dedupeById } from '../utils/format'

const savedResults = new Map()
const CACHE_LIMIT = 30
const INITIAL = {
  items: [],
  page: 0,
  totalPages: 1,
  loading: true,
  loadingMore: false,
  error: null,
  moreError: false,
}

export function usePagedResults(fetchPage, scope, { enabled = true } = {}) {
  const { key } = useLocation()
  const cacheKey = JSON.stringify([key, scope])
  const [result, setResult] = useState(null)
  const request = useRef(null)
  const current =
    result?.key === cacheKey ? result : savedResults.get(cacheKey) ?? INITIAL

  const loadPage = useCallback(
    (page = 1, items = []) => {
      if (request.current) return
      const controller = new AbortController()
      request.current = controller

      fetchPage(page, controller.signal)
        .then((data) => {
          if (controller.signal.aborted) return
          const next = {
            ...INITIAL,
            key: cacheKey,
            items: dedupeById([...items, ...(data.results ?? [])]),
            page,
            totalPages: Math.min(data.total_pages ?? 1, 500),
            loading: false,
          }
          savedResults.delete(cacheKey)
          savedResults.set(cacheKey, next)
          if (savedResults.size > CACHE_LIMIT) {
            savedResults.delete(savedResults.keys().next().value)
          }
          setResult(next)
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          setResult({
            ...INITIAL,
            ...savedResults.get(cacheKey),
            key: cacheKey,
            loading: false,
            error: page === 1 ? error : null,
            moreError: page > 1,
          })
        })
        .finally(() => {
          if (request.current === controller) request.current = null
        })
    },
    [cacheKey, fetchPage, setResult]
  )

  useEffect(() => {
    if (enabled && !savedResults.has(cacheKey)) loadPage()
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [cacheKey, enabled, loadPage])

  return {
    ...current,
    retry: () => {
      if (request.current) return
      setResult({ ...INITIAL, key: cacheKey })
      loadPage()
    },
    loadMore: () => {
      if (!request.current && !current.loading && current.page < current.totalPages) {
        setResult({ ...current, loadingMore: true, moreError: false })
        loadPage(current.page + 1, current.items)
      }
    },
  }
}
