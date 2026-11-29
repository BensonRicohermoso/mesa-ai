import PropTypes from 'prop-types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { listKitchenOrders, updateKitchenStatus } from '../../shared/api/kitchenApi.js'
import { LiveIndicator, StationShell } from '../../shared/layouts/StationShell.jsx'
import { useLiveOrders } from '../../shared/realtime/useLiveOrders.js'
import { formatClock, formatElapsed, secondsSince } from '../../shared/utils/time.js'
import './kitchen.css'

// Tickets older than this since payment are flagged as running late.
const LATE_AFTER_SECONDS = 15 * 60

const COLUMNS = [
  { status: 'confirmed', title: 'New', hint: 'Paid, not started', action: 'Start preparing', next: 'preparing', since: 'confirmedAt' },
  { status: 'preparing', title: 'Preparing', hint: 'On the line', action: 'Mark ready', next: 'ready', since: 'preparingAt' },
  { status: 'ready', title: 'Ready', hint: 'Waiting to be served', action: 'Mark served', next: 'completed', since: 'readyAt' },
]

// A short two-tone chime for new paid tickets, made with Web Audio so no file is needed.
function playChime() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext
    const context = new AudioContext()
    ;[880, 1320].forEach((frequency, index) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      const start = context.currentTime + index * 0.16
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3)
      oscillator.connect(gain).connect(context.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.32)
    })
    setTimeout(() => context.close(), 800)
  } catch {
    // Audio is a nicety; ignore browsers that block it.
  }
}

function Ticket({ order, column, now, isBusy, onAdvance }) {
  const waitedSeconds = secondsSince(order.confirmedAt, now)
  const inStageSeconds = secondsSince(order[column.since] || order.confirmedAt, now)
  const isLate = column.status !== 'ready' && waitedSeconds >= LATE_AFTER_SECONDS

  return (
    <article className={`kds-ticket ${isLate ? 'kds-ticket--late' : ''}`} aria-label={`${order.table.label} ${order.orderRef}`}>
      <header className="kds-ticket-head">
        <div>
          <h3 className="kds-ticket-table">{order.table.label || order.table.code}</h3>
          <span className="kds-ticket-ref">{order.orderRef} · paid {formatClock(order.confirmedAt)}</span>
        </div>
        <div className="kds-ticket-timer" title="Time since payment">
          {formatElapsed(waitedSeconds)}
          {isLate ? <span className="kds-late-flag">Late</span> : null}
        </div>
      </header>

      <ul className="kds-items">
        {order.items.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            <span className="kds-qty">{item.quantity}</span>
            <span className="kds-item-name">
              {item.name}
              {item.notes ? <em className="kds-item-note">{item.notes}</em> : null}
            </span>
          </li>
        ))}
      </ul>

      {order.customerNotes ? <p className="kds-order-note">Note: {order.customerNotes}</p> : null}

      <footer className="kds-ticket-foot">
        <span className="kds-stage-time">{column.title} for {formatElapsed(inStageSeconds)}</span>
        <button className="kds-advance" type="button" disabled={isBusy} onClick={() => onAdvance(order, column.next)}>
          {isBusy ? 'Saving…' : column.action}
        </button>
      </footer>
    </article>
  )
}

Ticket.propTypes = {
  order: PropTypes.object.isRequired,
  column: PropTypes.object.isRequired,
  now: PropTypes.number.isRequired,
  isBusy: PropTypes.bool.isRequired,
  onAdvance: PropTypes.func.isRequired,
}

export function KitchenDisplay() {
  const { orders, setOrders, isLoading, error, status, lastSyncedAt, refresh } = useLiveOrders(listKitchenOrders, 'kitchen-orders')
  const [busyRefs, setBusyRefs] = useState(() => new Set())
  const [actionError, setActionError] = useState('')
  const [isChimeOn, setIsChimeOn] = useState(true)
  const [now, setNow] = useState(() => Date.now())
  const seenRefs = useRef(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Chime when a paid order arrives that this screen has not seen before.
  useEffect(() => {
    if (isLoading) return
    const newRefs = orders.filter((order) => order.orderStatus === 'confirmed').map((order) => order.orderRef)
    if (seenRefs.current && isChimeOn && newRefs.some((ref) => !seenRefs.current.has(ref))) playChime()
    seenRefs.current = new Set([...(seenRefs.current || []), ...orders.map((order) => order.orderRef)])
  }, [orders, isLoading, isChimeOn])

  const advance = useCallback(
    async (order, nextStatus) => {
      setActionError('')
      setBusyRefs((current) => new Set(current).add(order.orderRef))
      const stampField = { preparing: 'preparingAt', ready: 'readyAt', completed: 'completedAt' }[nextStatus]
      const previous = orders
      // Optimistic move; realtime or the refetch below confirms it.
      setOrders((current) =>
        nextStatus === 'completed'
          ? current.filter((item) => item.orderRef !== order.orderRef)
          : current.map((item) =>
              item.orderRef === order.orderRef ? { ...item, orderStatus: nextStatus, [stampField]: new Date().toISOString() } : item,
            ),
      )
      try {
        await updateKitchenStatus(order.orderRef, nextStatus)
      } catch (requestError) {
        setOrders(previous)
        setActionError(`${order.orderRef}: ${requestError.message}`)
      } finally {
        setBusyRefs((current) => {
          const next = new Set(current)
          next.delete(order.orderRef)
          return next
        })
        refresh()
      }
    },
    [orders, setOrders, refresh],
  )

  return (
    <StationShell
      eyebrow="Kitchen Display · Pass Station"
      brandScript="kitchen"
      tone="dark"
      indicator={
        <>
          <LiveIndicator status={status} lastSyncedAt={lastSyncedAt} />
          <button
            className="st-pill"
            type="button"
            aria-pressed={isChimeOn}
            onClick={() => {
              if (!isChimeOn) playChime()
              setIsChimeOn((value) => !value)
            }}
          >
            Chime {isChimeOn ? 'on' : 'off'}
          </button>
        </>
      }
    >
      {error ? <p className="kds-banner" role="alert">{error} Retrying automatically.</p> : null}
      {actionError ? (
        <p className="kds-banner" role="alert">
          {actionError}{' '}
          <button className="st-quiet" type="button" onClick={() => setActionError('')}>Dismiss</button>
        </p>
      ) : null}

      <div className="kds-board">
        {COLUMNS.map((column) => {
          const columnOrders = orders
            .filter((order) => order.orderStatus === column.status)
            .sort((a, b) => new Date(a.confirmedAt) - new Date(b.confirmedAt))
          return (
            <section key={column.status} className="kds-column" aria-label={column.title}>
              <header className="kds-column-head">
                <h2>{column.title}</h2>
                <span className="kds-count">{columnOrders.length}</span>
                <span className="kds-column-hint">{column.hint}</span>
              </header>
              <div className="kds-column-body">
                {isLoading ? (
                  <p className="kds-empty">Loading…</p>
                ) : columnOrders.length === 0 ? (
                  <p className="kds-empty">Nothing here.</p>
                ) : (
                  columnOrders.map((order) => (
                    <Ticket
                      key={order.orderRef}
                      order={order}
                      column={column}
                      now={now}
                      isBusy={busyRefs.has(order.orderRef)}
                      onAdvance={advance}
                    />
                  ))
                )}
              </div>
            </section>
          )
        })}
      </div>
    </StationShell>
  )
}
