import { useSyncExternalStore } from 'react'

export const THEME_KEY = 'accountable-theme'
export type Theme = 'light' | 'dark'

const listeners = new Set<() => void>()

// The attribute is the source of truth: the inline script in index.html sets it before the app loads.
export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(theme: Theme) {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // Storage can be blocked; the theme still applies for this visit.
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, getTheme)
  return [theme, () => setTheme(theme === 'dark' ? 'light' : 'dark')]
}
