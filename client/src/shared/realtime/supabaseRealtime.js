import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY

let client = null

// Realtime is optional: without the public Supabase URL and key the screens
// fall back to polling the Express API.
export function isRealtimeConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

// One shared client for realtime only. Sessions stay owned by the Express auth
// flow, so the client never stores or refreshes tokens itself.
export function getRealtimeClient() {
  if (!isRealtimeConfigured()) return null
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return client
}
