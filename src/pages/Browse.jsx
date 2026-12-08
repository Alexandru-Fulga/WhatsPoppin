import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { buildDiscoverParams, FEATURED_PROVIDERS, tmdb } from '../api/tmdb'
import BrowseFilters from '../components/media/BrowseFilters'
import MediaGrid from '../components/media/MediaGrid'
import Button from '../components/ui/Button'
import Container from '../components/ui/Container'
import Eyebrow from '../components/ui/Eyebrow'
import { EmptyState, ErrorState } from '../components/ui/States'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFetch } from '../hooks/useFetch'
import { usePagedResults } from '../hooks/usePagedResults'
import { useWatchRegion } from '../hooks/useWatchRegion'

const COPY = {
  movie: {
    eyebrow: 'Browse the catalogue',
    title: 'Movies',
    blurb:
      'From blockbusters to hidden gems — filter by genre, sort by what matters and find your next watch.',
  },
  tv: {
    eyebrow: 'Binge away',
    title: 'TV Shows',
    blurb:
      'Series that are airing now, all-time greats and everything in between. Your next binge starts here.',
  },
}

export default function Browse({ mediaType }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const genre = searchParams.get('genre') ?? ''
  const sort = searchParams.get('sort') ?? 'popular'
  const provider = searchParams.get('provider') ?? ''
  const year = searchParams.get('year') ?? ''
  const copy = COPY[mediaType]
  const [region] = useWatchRegion()
  const providerRegion = provider ? region : undefined

  useDocumentTitle(copy.title)

  const { data: genreData } = useFetch(
    (signal) => tmdb.genres(mediaType, signal),
    [mediaType]
  )
  const genres = genreData?.genres ?? []

  const { data: providerList } = useFetch(
    (signal) => tmdb.watchProviders(mediaType, providerRegion, signal),
    [mediaType, providerRegion],
    { enabled: Boolean(provider) }
  )
  const featuredProvider = FEATURED_PROVIDERS.find(({ id }) => String(id) === provider)
  const activeProvider =
    providerList?.results?.find(({ provider_id }) => String(provider_id) === provider) ??
    (featuredProvider ? { provider_name: featuredProvider.name } : null)

  const filters = useMemo(
    () => buildDiscoverParams(mediaType, { genre, sort, provider, year, region: providerRegion }),
    [mediaType, genre, sort, provider, year, providerRegion]
  )
  const fetchPage = useCallback(
    (page, signal) => tmdb.discover(mediaType, { ...filters, page }, signal),
    [mediaType, filters]
  )
  const { items, page, totalPages, loading, loadingMore, error, moreError, retry, loadMore } =
    usePagedResults(fetchPage, [mediaType, filters])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  const clearFilters = () => setSearchParams(new URLSearchParams())

  return (
    <Container className="pt-[calc(var(--nav-h)+56px)]">
      <header className="mb-9 flex max-w-[720px] flex-col gap-3.5">
        <Eyebrow>{copy.eyebrow}</Eyebrow>
        <h1 className="text-[clamp(2.2rem,4.6vw,3.3rem)]">{copy.title}</h1>
        <p className="text-base leading-[1.7] text-soft">{copy.blurb}</p>
      </header>

      <BrowseFilters
        mediaType={mediaType}
        genres={genres}
        genre={genre}
        sort={sort}
        year={year}
        provider={provider}
        activeProvider={activeProvider}
        onChange={updateParam}
        onClear={clearFilters}
      />

      {error ? (
        <ErrorState
          message={error.message}
          onRetry={retry}
        />
      ) : loading ? (
        <MediaGrid loading skeletonCount={12} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Nothing here yet"
          message={
            provider
              ? `No titles found on ${
                  activeProvider?.provider_name ?? 'this service'
                } with these filters. Try another country or clear a filter.`
              : year
                ? `No titles found from ${year} with these filters.`
                : 'Try a different genre, year or sort order.'
          }
        />
      ) : (
        <>
          <MediaGrid items={items} mediaType={mediaType} animate={false} />
          <div className="mt-12 flex flex-col items-center gap-3">
            {moreError && (
              <p role="status" className="text-sm text-soft">Couldn’t load more titles. Try again.</p>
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
                That&rsquo;s all {items.length} titles — you&rsquo;ve reached
                the end.
              </p>
            )}
          </div>
        </>
      )}
    </Container>
  )
}
