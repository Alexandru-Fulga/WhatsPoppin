import { useSyncExternalStore } from 'react'
import { DEFAULT_REGION, REGIONS } from '../api/tmdb'

const STORAGE_KEY = 'whatspoppin-watch-region'
const listeners = new Set()
let preference

function getRegion() {
  if (preference) return preference
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (REGIONS.some(({ code }) => code === stored)) return stored
  } catch {
    return DEFAULT_REGION
  }
  return DEFAULT_REGION
}

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setRegion(region) {
  preference = region
  try {
    window.localStorage.setItem(STORAGE_KEY, region)
  } catch {
    // The preference still applies while the app is open.
  }
  listeners.forEach((listener) => listener())
}

export function useWatchRegion() {
  return [useSyncExternalStore(subscribe, getRegion), setRegion]
}
