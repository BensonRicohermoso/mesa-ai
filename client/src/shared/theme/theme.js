// Theme preference: 'system' (follow the device), 'light' or 'dark'.
// The resolved theme lives on <html data-theme="light|dark">; CSS in
// index.css swaps palette tokens from that attribute.
export const THEME_KEY = 'mesa-ai.theme'
export const THEME_OPTIONS = ['system', 'light', 'dark']

const listeners = new Set()
const media = typeof window !== 'undefined' && window.matchMedia
  ? window.matchMedia('(prefers-color-scheme: dark)')
  : null

export function getThemePreference() {
  try {
    const stored = window.localStorage.getItem(THEME_KEY)
    return THEME_OPTIONS.includes(stored) ? stored : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(preference = getThemePreference()) {
  if (preference === 'light' || preference === 'dark') return preference
  return media?.matches ? 'dark' : 'light'
}

export function applyTheme(preference = getThemePreference()) {
  const resolved = resolveTheme(preference)
  document.documentElement.dataset.theme = resolved
  document.documentElement.dataset.themePreference = preference
  return resolved
}

export function setThemePreference(preference) {
  if (!THEME_OPTIONS.includes(preference)) return
  try {
    window.localStorage.setItem(THEME_KEY, preference)
  } catch {
    // Private mode or blocked storage: the choice still applies to this tab.
  }
  applyTheme(preference)
  listeners.forEach((listener) => listener())
}

export function subscribeTheme(listener) {
  listeners.add(listener)
  const onSystemChange = () => {
    if (getThemePreference() === 'system') applyTheme('system')
    listener()
  }
  const onStorage = (event) => {
    if (event.key === THEME_KEY) {
      applyTheme()
      listener()
    }
  }
  media?.addEventListener?.('change', onSystemChange)
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    media?.removeEventListener?.('change', onSystemChange)
    window.removeEventListener('storage', onStorage)
  }
}
