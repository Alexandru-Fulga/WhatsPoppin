import { REGIONS } from '../../api/tmdb'
import { useWatchRegion } from '../../hooks/useWatchRegion'

export default function WatchRegionSelect() {
  const [region, setRegion] = useWatchRegion()

  return (
    <label className="relative min-w-0">
      <span className="sr-only">Streaming country</span>
      <select
        className="max-w-full cursor-pointer rounded-lg border border-border bg-surface-muted px-2.5 py-2 text-sm font-medium text-foreground focus:border-flame focus:ring-3 focus:ring-flame/20 focus:outline-none"
        value={region}
        onChange={(event) => setRegion(event.target.value)}
      >
        {REGIONS.map(({ code, label }) => (
          <option key={code} value={code}>{label}</option>
        ))}
      </select>
    </label>
  )
}
