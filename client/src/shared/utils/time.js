// Format a duration in whole seconds as m:ss or h:mm:ss.
export function formatElapsed(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`
}

export function secondsSince(isoTime, nowMs = Date.now()) {
  if (!isoTime) return 0
  return (nowMs - new Date(isoTime).getTime()) / 1000
}

export function formatClock(isoTime) {
  if (!isoTime) return '—'
  return new Date(isoTime).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })
}
