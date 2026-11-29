import { getRealtimeClient } from '../../shared/realtime/supabaseRealtime.js'

/**
 * Listen for status broadcasts on one order's tracking topic. The topic comes
 * from GET /api/orders/:orderRef (realtimeTopic) and is sent by a Postgres
 * trigger. Events are only a signal: the caller refetches the order.
 *
 * Returns an unsubscribe function, or null when realtime is not configured.
 */
export function subscribeToOrderTracking(topic, { onChange, onStatus }) {
  const client = getRealtimeClient()
  if (!client || !topic) return null

  const channel = client
    .channel(topic, { config: { private: false } })
    .on('broadcast', { event: 'order_status_changed' }, () => onChange())
    .subscribe((channelStatus) => {
      if (channelStatus === 'SUBSCRIBED') onStatus('live')
      else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT' || channelStatus === 'CLOSED') {
        onStatus('polling')
      }
    })

  return () => {
    client.removeChannel(channel)
  }
}
