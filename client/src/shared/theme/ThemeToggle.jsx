import PropTypes from 'prop-types'
import { useSyncExternalStore } from 'react'
import { getThemePreference, setThemePreference, subscribeTheme } from './theme.js'
import './themeToggle.css'

const LABELS = { system: 'Auto', light: 'Light', dark: 'Dark' }

// Three-way switch: Auto follows the device setting.
export function ThemeToggle({ className = '' }) {
  const preference = useSyncExternalStore(subscribeTheme, getThemePreference, () => 'system')

  return (
    <div className={`theme-toggle ${className}`.trim()} role="radiogroup" aria-label="Colour theme">
      {Object.entries(LABELS).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={preference === value}
          className={`theme-toggle-option${preference === value ? ' is-active' : ''}`}
          onClick={() => setThemePreference(value)}
          title={value === 'system' ? 'Follow this device’s light or dark setting' : `${label} mode`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

ThemeToggle.propTypes = {
  className: PropTypes.string,
}
