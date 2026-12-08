import { useEffect, useId, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { imageUrl, tmdb } from '../../api/tmdb'
import { useDebounce } from '../../hooks/useDebounce'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import {
  getInitials,
  getMediaType,
  getTitle,
  getYear,
} from '../../utils/format'
import RatingPill from '../ui/RatingPill'
import SearchInput from './SearchInput'

export default function SearchBar({
  onNavigate,
  autoFocus = false,
  variant = 'light',
}) {
  const [query, setQuery] = useState('')
  const [response, setResponse] = useState(null)
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(-1)
  const term = query.trim()
  const debounced = useDebounce(term, 320)
  const pending = term !== debounced || response?.term !== term
  const results = pending ? [] : response.items
  const showDropdown = open && term.length >= 2
  const listId = useId()
  const activeOption = showDropdown && highlighted >= 0 ? `${listId}-${highlighted}` : undefined
  const rootRef = useRef(null)
  const dropdownRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (debounced.length < 2) return undefined
    const controller = new AbortController()

    tmdb
      .searchMulti(debounced, 1, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setResponse({ term: debounced, items: (data.results ?? []).slice(0, 7) })
        setHighlighted(-1)
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setResponse({ term: debounced, items: [], failed: true })
        setHighlighted(-1)
      })

    return () => controller.abort()
  }, [debounced])

  const changeQuery = (value) => {
    setQuery(value)
    setHighlighted(-1)
    setOpen(value.trim().length >= 2)
  }

  useEffect(() => {
    const handleClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
        setHighlighted(-1)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    if (!open || !dropdownRef.current || prefersReducedMotion()) return undefined
    const ctx = gsap.context(() => {
      gsap.from(dropdownRef.current, {
        opacity: 0,
        y: 10,
        scale: 0.98,
        duration: 0.32,
        ease: 'power2.out',
      })
      gsap.from('.search-dropdown__item', {
        opacity: 0,
        x: -10,
        stagger: 0.04,
        duration: 0.3,
        ease: 'power2.out',
      })
    }, rootRef)
    return () => ctx.revert()
  }, [open, results.length])

  const goTo = (item) => {
    setOpen(false)
    setQuery('')
    onNavigate?.()

    if (item) {
      const type = item.media_type === 'person' ? 'person' : getMediaType(item)
      navigate(`/${type}/${item.id}`)
      return
    }

    if (term) navigate(`/search?q=${encodeURIComponent(term)}`)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    if (term) goTo(showDropdown ? results[highlighted] : null)
  }

  const handleKeyDown = (event) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' && term.length >= 2) {
      event.preventDefault()
      setOpen(true)
      setHighlighted((index) => Math.min(index + 1, results.length))
    } else if (event.key === 'ArrowUp' && showDropdown) {
      event.preventDefault()
      setHighlighted((index) => Math.max(index - 1, -1))
    } else if (event.key === 'Escape' && showDropdown) {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      setHighlighted(-1)
    }
  }

  useEffect(() => {
    if (activeOption) {
      document.getElementById(activeOption)?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    }
  }, [activeOption])

  return (
    <form
      className="relative w-full"
      ref={rootRef}
      role="search"
      aria-label="Quick search"
      onSubmit={handleSubmit}
      onBlur={(event) => {
        if (event.currentTarget.contains(event.relatedTarget)) return
        setOpen(false)
        setHighlighted(-1)
      }}
    >
      <SearchInput
        value={query}
        onChange={changeQuery}
        onFocus={() => term.length >= 2 && setOpen(true)}
        onKeyDown={handleKeyDown}
        variant={variant}
        autoFocus={autoFocus}
        combobox={{
          role: 'combobox',
          'aria-autocomplete': 'list',
          'aria-expanded': showDropdown,
          'aria-controls': showDropdown ? listId : undefined,
          'aria-activedescendant': activeOption,
        }}
      />

      {showDropdown && (
        <div
          className="search-dropdown absolute inset-x-0 top-[calc(100%+10px)] z-100 max-h-[min(60dvh,34rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-float min-[981px]:right-0 min-[981px]:left-auto min-[981px]:w-[max(100%,360px)]"
          ref={dropdownRef}
        >
          {pending && (
            <p role="status" className="px-3 py-3.5 text-[0.88rem] text-muted">Searching…</p>
          )}

          {!pending && results.length === 0 && (
            <p role="status" className="px-3 py-3.5 text-[0.88rem] text-muted">
              {response.failed ? 'Suggestions couldn’t load. Press Enter to search.' : `No matches for “${term}”.`}
            </p>
          )}

          <div id={listId} role="listbox" aria-label="Search suggestions">
            {results.map((item, index) => {
              const isPerson = item.media_type === 'person'
              const type = isPerson ? 'person' : getMediaType(item)
              const title = getTitle(item)
              const thumb = imageUrl(
                isPerson ? item.profile_path : item.poster_path,
                'w92'
              )
              const subtitle = isPerson
                ? item.known_for_department || 'Person'
                : `${getYear(item) || '—'} · ${
                    type === 'tv' ? 'TV Series' : 'Movie'
                  }`

              return (
                <button
                  type="button"
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === highlighted}
                  tabIndex={-1}
                  key={`${type}-${item.id}`}
                  className={`search-dropdown__item flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors duration-200 ${
                    index === highlighted ? 'bg-surface-muted' : 'hover:bg-surface-muted'
                  }`}
                  onMouseEnter={() => setHighlighted(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => goTo(item)}
                >
                  <span className="grid h-14 w-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-border">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-[0.8rem] font-bold text-flame">
                        {getInitials(title)}
                      </span>
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <strong className="block truncate text-[0.9rem] font-semibold text-foreground">
                      {title}
                    </strong>
                    <span className="text-[0.78rem] text-muted">
                      {subtitle}
                    </span>
                  </span>
                  {!isPerson && <RatingPill score={item.vote_average} />}
                </button>
              )
            })}

            <button
              type="button"
              id={`${listId}-${results.length}`}
              role="option"
              aria-selected={highlighted === results.length}
              tabIndex={-1}
              className={`mt-1 w-full rounded-b-xl border-t border-border px-3 py-3 text-center text-[0.85rem] font-semibold text-foreground transition-colors duration-200 hover:bg-surface-muted ${highlighted === results.length ? 'bg-surface-muted' : ''}`}
              onMouseEnter={() => setHighlighted(results.length)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => goTo(null)}
            >
              See all results for “{term}”
            </button>
          </div>
        </div>
      )}
    </form>
  )
}
