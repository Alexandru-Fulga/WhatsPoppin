import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { tmdb } from '../api/tmdb'
import MediaGrid from '../components/media/MediaGrid'
import SearchForm from '../components/search/SearchForm'
import Button from '../components/ui/Button'
import Container from '../components/ui/Container'
import Eyebrow from '../components/ui/Eyebrow'
import { EmptyState, ErrorState } from '../components/ui/States'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFetch } from '../hooks/useFetch'
import { usePagedResults } from '../hooks/usePagedResults'

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'movie', label: 'Movies' },
  { value: 'tv', label: 'TV Shows' },
  { value: 'person', label: 'People' },
]

const SEARCH = {
  all: tmdb.searchMulti,
  movie: tmdb.searchMovie,
  tv: tmdb.searchTv,
  person: tmdb.searchPerson,
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams()
  const query = (searchParams.get('q') ?? '').trim()
  const requestedType = searchParams.get('type')
  const type = TABS.some(({ value }) => value === requestedType) ? requestedType : 'all'

  useDocumentTitle(query ? `Search: ${query}` : 'Search')

  const { data: trending, loading: trendingLoading } = useFetch(
    (signal) => tmdb.trending('all', 'week', 1, signal),
    []
  )

  const fetchPage = useCallback(
    (page, signal) => SEARCH[type](query, page, signal),
    [query, type]
  )
  const { items, page, totalPages, loading, loadingMore, error, moreError, retry, loadMore } =
    usePagedResults(fetchPage, ['search', query, type], { enabled: Boolean(query) })

  const updateType = (value) => {
    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete('type')
    else next.set('type', value)
    setSearchParams(next)
  }

  const trendingItems = (trending?.results ?? []).filter(
    (item) => item.media_type !== 'person' && item.poster_path
  )

  return (
    <Container className="pt-[calc(var(--nav-h)+56px)]">
      <header className="mb-9 flex max-w-[720px] flex-col gap-3.5">
        <Eyebrow>Search</Eyebrow>
        <h1 className="text-[clamp(2.2rem,4.6vw,3.3rem)]">
          {query ? (
            <>
              Results for <em className="text-flame italic">“{query}”</em>
            </>
          ) : (
            'Search Whats-Poppin'
          )}
        </h1>
        <p className="text-base leading-[1.7] text-soft">
          {query
            ? 'Filter by movies, TV shows or people.'
            : 'Find a movie, TV show or person by name.'}
        </p>
        <div className="mt-1.5 max-w-[560px]">
          <SearchForm initialQuery={query} autoFocus={!query} />
        </div>
      </header>

      {!query ? (
        <div className="mt-12">
          <MediaGrid
            items={trendingItems}
            loading={trendingLoading}
            skeletonCount={12}
          />
        </div>
      ) : (
        <>
          <div
            className="mb-7 inline-flex flex-wrap gap-1 rounded-full border border-border bg-surface p-1.5"
            role="group"
            aria-label="Result type"
          >
            {TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={type === tab.value}
                className={`rounded-full px-3 py-2 text-[0.87rem] font-semibold transition-colors duration-300 sm:px-4.5 ${
                  type === tab.value
                    ? 'bg-foreground text-background'
                    : 'text-soft hover:text-flame'
                }`}
                onClick={() => updateType(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error ? (
            <ErrorState
              message={error.message}
              onRetry={retry}
            />
          ) : loading ? (
            <MediaGrid loading skeletonCount={12} />
          ) : items.length === 0 ? (
            <EmptyState
              title={`No results for “${query}”`}
              message="Try a different spelling or select All to search across titles and people."
            />
          ) : (
            <>
              <MediaGrid
                items={items}
                mediaType={type === 'all' ? undefined : type}
                showType={type === 'all'}
                animate={false}
              />
              <div className="mt-12 flex flex-col items-center gap-3">
                {moreError && (
                  <p role="status" className="text-sm text-soft">Couldn’t load more results. Try again.</p>
                )}
                {page < totalPages ? (
                  <Button
                    variant="outline"
                    onClick={loadMore}
                    disabled={loadingMore}
                  >
                    {loadingMore ? 'Loading…' : moreError ? 'Try again' : 'Load more'}
                  </Button>
                ) : (
                  <p className="text-[0.9rem] text-muted">
                    That&rsquo;s all {items.length} results.
                  </p>
                )}
              </div>
            </>
          )}
        </>
      )}
    </Container>
  )
}
