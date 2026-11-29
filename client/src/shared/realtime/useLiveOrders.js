import { useCallback, useEffect, useRef, useState } from 'react'
import { loadStoredSession } from '../../features/auth/authClient.js'
import { getRealtimeClient } from './supabaseRealtime.js'

const LIVE_SAFETY_POLL_MS = 60_000
const FALLBACK_POLL_MS = 10_000
const EVENT_DEBOUNCE_MS = 300

/**
 * Keep a list of orders fresh. Supabase Realtime change events on public.orders
 * trigger a refetch through the authenticated Express API (events are only a
 * signal; row data always comes from the API). Without realtime, or while the
 * channel is down, the list is polled instead.
 *
 * status: 'connecting' | 'live' | 'polling'
 */
export function useLiveOrders(loader, channelName) {
  const [orders, setOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState(() => (getRealtimeClient() ? 'connecting' : 'polling'))
  const [lastSyncedAt, setLastSyncedAt] = useState(null)
  const loaderRef = useRef(loader)
  const debounceRef = useRef(null)
  const tokenRef = useRef(null)

  useEffect(() => {
    loaderRef.current = loader
  }, [loader])

  const refresh = useCallback(async () => {
    try {
      const result = await loaderRef.current()
      setOrders(result?.orders ?? [])
      setError('')
      setLastSyncedAt(new Date())
    } catch (loadError) {
      setError(loadError.message || 'Orders could not be loaded.')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const scheduleRefresh = useCallback(() => {
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(refresh, EVENT_DEBOUNCE_MS)
  }, [refresh])

  // Realtime subscription.
  useEffect(() => {
    const client = getRealtimeClient()
    if (!client) return undefined

    const token = loadStoredSession()?.accessToken
    if (token) {
      client.realtime.setAuth(token)
      tokenRef.current = token
    }

    const channel = client
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, scheduleRefresh)
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') {
          setStatus('live')
          scheduleRefresh()
        } else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT' || channelStatus === 'CLOSED') {
          setStatus('polling')
        }
      })

    return () => {
      clearTimeout(debounceRef.current)
      client.removeChannel(channel)
    }
  }, [channelName, scheduleRefresh])

  // Initial load plus polling; also hands refreshed access tokens to realtime.
  useEffect(() => {
    refresh()
    const intervalMs = status === 'live' ? LIVE_SAFETY_POLL_MS : FALLBACK_POLL_MS
    const timer = setInterval(() => {
      const client = getRealtimeClient()
      const token = loadStoredSession()?.accessToken
      if (client && token && token !== tokenRef.current) {
        client.realtime.setAuth(token)
        tokenRef.current = token
      }
      refresh()
    }, intervalMs)
    return () => clearInterval(timer)
  }, [refresh, status])

  // Refetch when the tab comes back into view.
  useEffect(() => {
    function handleVisibility() {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [refresh])

  return { orders, setOrders, isLoading, error, status, lastSyncedAt, refresh }
}
