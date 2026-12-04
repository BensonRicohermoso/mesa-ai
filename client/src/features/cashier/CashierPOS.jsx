import PropTypes from 'prop-types'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { cancelOrder, confirmPayment, listPendingPayments, lookupOrder } from '../../shared/api/cashierApi.js'
import { LiveIndicator, StationShell } from '../../shared/layouts/StationShell.jsx'
import { useLiveOrders } from '../../shared/realtime/useLiveOrders.js'
import { formatPeso } from '../../shared/utils/money.js'
import { formatClock, formatElapsed } from '../../shared/utils/time.js'
import { changeDue, extractOrderRef, quickTenderAmounts } from './paymentMath.js'
import { ManualOrder } from './ManualOrder.jsx'
import { QrScanner } from './QrScanner.jsx'
import './cashier.css'

const STATUS_NOTICES = {
  confirmed: 'Already paid. This order is with the kitchen.',
  preparing: 'Already paid. The kitchen is preparing it.',
  ready: 'Already paid. It is ready for pickup.',
  completed: 'Already paid and completed.',
  expired: 'This order expired before payment. Ask the customer to order again.',
  cancelled: 'This order was cancelled.',
}

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function PendingQueue({ orders, isLoading, error, activeRef, onSelect, now }) {
  if (isLoading) return <p className="pos-muted">Loading orders…</p>
  if (error) return <p className="form-error" role="alert">{error}</p>
  if (orders.length === 0) return <p className="pos-muted">No orders are waiting for payment.</p>

  return (
    <ul className="pos-queue">
      {orders.map((order) => {
        const expiresIn = order.expiresAt ? (new Date(order.expiresAt).getTime() - now) / 1000 : null
        return (
          <li key={order.orderRef}>
            <button
              type="button"
              className={`pos-queue-row ${activeRef === order.orderRef ? 'pos-queue-row--active' : ''}`}
              onClick={() => onSelect(order.orderRef)}
            >
              <span className="pos-queue-table">{order.table.label || order.table.code}</span>
              <span className="pos-queue-ref">{order.orderRef.slice(-4)}</span>
              <span className="pos-queue-total">{formatPeso(order.total)}</span>
              <span className="pos-queue-meta">
                {formatClock(order.createdAt)}
                {expiresIn !== null && expiresIn > 0 ? ` · expires in ${formatElapsed(expiresIn)}` : ''}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

PendingQueue.propTypes = {
  orders: PropTypes.array.isRequired,
  isLoading: PropTypes.bool.isRequired,
  error: PropTypes.string,
  activeRef: PropTypes.string,
  onSelect: PropTypes.func.isRequired,
  now: PropTypes.number.isRequired,
}

function OrderTicket({ order }) {
  return (
    <div className="pos-ticket">
      <div className="pos-ticket-head">
        <div>
          <span className="st-eyebrow">{order.orderRef}</span>
          <h2 className="pos-ticket-table">{order.table.label || order.table.code}</h2>
        </div>
        <span className="pos-ticket-time">Ordered {formatClock(order.createdAt)}</span>
      </div>
      <ul className="pos-lines">
        {order.items.map((item, index) => (
          <li key={`${item.name}-${index}`} className="pos-line">
            <span className="pos-line-qty">{item.quantity}&times;</span>
            <span className="pos-line-name">
              {item.name}
              {item.notes ? <em className="pos-line-note">{item.notes}</em> : null}
            </span>
            <span className="pos-line-total">{formatPeso(item.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {order.customerNotes ? <p className="pos-ticket-notes">&ldquo;{order.customerNotes}&rdquo;</p> : null}
      <div className="pos-ticket-total">
        <span>Total due</span>
        <strong>{formatPeso(order.total)}</strong>
      </div>
    </div>
  )
}

OrderTicket.propTypes = { order: PropTypes.object.isRequired }

function PaymentForm({ order, scannedAt, onPaid }) {
  const [method, setMethod] = useState('cash')
  const [tendered, setTendered] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const quickAmounts = useMemo(() => quickTenderAmounts(order.total), [order.total])
  const change = tendered === '' ? null : changeDue(order.total, tendered)
  const canSubmit =
    !isSubmitting &&
    (method === 'cash' ? change !== null && change >= 0 : /^[A-Za-z0-9-]{4,40}$/.test(reference.trim()))

  async function handleSubmit(event) {
    event.preventDefault()
    if (!canSubmit) return
    setError('')
    setIsSubmitting(true)
    try {
      const result = await confirmPayment({
        orderRef: order.orderRef,
        method,
        amountTendered: method === 'cash' ? Number(tendered) : undefined,
        referenceNumber: method === 'gcash' ? reference.trim() : undefined,
        scannedAt,
      })
      onPaid(result)
    } catch (requestError) {
      setError(requestError.message)
      setIsSubmitting(false)
    }
  }

  return (
    <form className="pos-pay" onSubmit={handleSubmit}>
      <div className="pos-method" role="radiogroup" aria-label="Payment method">
        {[
          ['cash', 'Cash'],
          ['gcash', 'GCash'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={method === value}
            className={`pos-method-option ${method === value ? 'pos-method-option--active' : ''}`}
            onClick={() => {
              setMethod(value)
              setError('')
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {method === 'cash' ? (
        <>
          <label className="pos-field" htmlFor="pos-tendered">
            <span>Cash received</span>
            <input
              id="pos-tendered"
              inputMode="decimal"
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={tendered}
              onChange={(event) => setTendered(event.target.value)}
              autoFocus
            />
          </label>
          <div className="pos-quick">
            {quickAmounts.map((amount, index) => (
              <button key={amount} type="button" className="pos-quick-btn" onClick={() => setTendered(String(amount))}>
                {index === 0 ? 'Exact' : formatPeso(amount).replace('.00', '')}
              </button>
            ))}
          </div>
          <div className={`pos-change ${change !== null && change < 0 ? 'pos-change--short' : ''}`}>
            <span>{change !== null && change < 0 ? 'Short by' : 'Change'}</span>
            <strong>{change === null ? '—' : formatPeso(Math.abs(change))}</strong>
          </div>
        </>
      ) : (
        <label className="pos-field" htmlFor="pos-reference">
          <span>GCash reference number</span>
          <input
            id="pos-reference"
            autoComplete="off"
            placeholder="e.g. 1009 234 567890"
            value={reference}
            onChange={(event) => setReference(event.target.value.replace(/\s+/g, ''))}
            autoFocus
          />
        </label>
      )}

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <button className="primary-button pos-confirm" type="submit" disabled={!canSubmit}>
        {isSubmitting ? 'Confirming…' : `Confirm ${formatPeso(order.total)} payment`}
      </button>
    </form>
  )
}

PaymentForm.propTypes = {
  order: PropTypes.object.isRequired,
  scannedAt: PropTypes.string,
  onPaid: PropTypes.func.isRequired,
}

const CANCEL_REASONS = ['Customer changed their mind', 'Customer left', 'Wrong order', 'Duplicate order']

// Two-step cancel so a stray tap never drops a customer's order.
function CancelOrderControl({ order, onCancelled }) {
  const [isConfirming, setIsConfirming] = useState(false)
  const [reason, setReason] = useState(CANCEL_REASONS[0])
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isConfirming) {
    return (
      <button className="st-quiet pos-cancel-open" type="button" onClick={() => setIsConfirming(true)}>
        Cancel this order
      </button>
    )
  }

  async function handleCancel() {
    setError('')
    setIsSubmitting(true)
    try {
      const result = await cancelOrder(order.orderRef, reason)
      onCancelled(result)
    } catch (requestError) {
      setError(requestError.message)
      setIsSubmitting(false)
    }
  }

  return (
    <div className="pos-cancel" role="group" aria-labelledby="pos-cancel-title">
      <p id="pos-cancel-title" className="pos-cancel-title">
        Cancel {order.orderRef.slice(-4)} for {order.table.label || order.table.code}? It will not go to the kitchen.
      </p>
      <label className="pos-field" htmlFor="pos-cancel-reason">
        <span>Reason</span>
        <select id="pos-cancel-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
          {CANCEL_REASONS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <div className="pos-cancel-actions">
        <button className="pos-cancel-confirm" type="button" onClick={handleCancel} disabled={isSubmitting}>
          {isSubmitting ? 'Cancelling…' : 'Yes, cancel order'}
        </button>
        <button className="st-pill st-pill--dark" type="button" onClick={() => setIsConfirming(false)} disabled={isSubmitting} autoFocus>
          Keep order
        </button>
      </div>
    </div>
  )
}

CancelOrderControl.propTypes = {
  order: PropTypes.object.isRequired,
  onCancelled: PropTypes.func.isRequired,
}

function Receipt({ result, order, onNext }) {
  return (
    <div className="pos-receipt" role="status">
      <span className="st-eyebrow">Payment confirmed</span>
      <h2>Sent to the kitchen.</h2>
      <dl className="pos-receipt-grid">
        <div><dt>Order</dt><dd>{order.orderRef}</dd></div>
        <div><dt>Table</dt><dd>{order.table.label || order.table.code}</dd></div>
        <div><dt>Paid</dt><dd>{formatPeso(result.amount ?? order.total)} · {result.method === 'gcash' ? 'GCash' : 'Cash'}</dd></div>
        {result.method === 'cash' ? (
          <div className="pos-receipt-change"><dt>Change</dt><dd>{formatPeso(result.changeGiven)}</dd></div>
        ) : null}
        {Number.isInteger(result.handlingSeconds) ? (
          <div><dt>Handled in</dt><dd>{formatElapsed(result.handlingSeconds)}</dd></div>
        ) : null}
      </dl>
      <button className="primary-button" type="button" onClick={onNext} autoFocus>
        Next order &rarr;
      </button>
    </div>
  )
}

Receipt.propTypes = {
  result: PropTypes.object.isRequired,
  order: PropTypes.object.isRequired,
  onNext: PropTypes.func.isRequired,
}

export function CashierPOS() {
  const { orders, isLoading, error, status, lastSyncedAt, refresh } = useLiveOrders(listPendingPayments, 'cashier-orders')
  const [scanValue, setScanValue] = useState('')
  const [isCameraOpen, setIsCameraOpen] = useState(false)
  const [active, setActive] = useState(null) // { order, scannedAt }
  const [lookupError, setLookupError] = useState('')
  const [isLookingUp, setIsLookingUp] = useState(false)
  const [paidResult, setPaidResult] = useState(null)
  const [isManualOpen, setIsManualOpen] = useState(false)
  const scanInputRef = useRef(null)
  const now = useNow()

  const openOrder = useCallback(async (rawValue) => {
    const orderRef = extractOrderRef(rawValue)
    if (!orderRef) {
      setLookupError('That code is not an order QR. Order references look like ORD-20261129-0001.')
      return
    }
    setLookupError('')
    setIsManualOpen(false)
    setIsLookingUp(true)
    setPaidResult(null)
    try {
      const result = await lookupOrder(orderRef)
      setActive({ order: result.order, scannedAt: result.scannedAt })
      setScanValue('')
    } catch (requestError) {
      setActive(null)
      setLookupError(requestError.status === 404 ? `No order found for ${orderRef}.` : requestError.message)
    } finally {
      setIsLookingUp(false)
    }
  }, [])

  function handleScanSubmit(event) {
    event.preventDefault()
    if (scanValue.trim()) openOrder(scanValue)
  }

  function openManualOrder() {
    setIsManualOpen(true)
    setIsCameraOpen(false)
    setActive(null)
    setPaidResult(null)
    setLookupError('')
  }

  // A manual order arrives unpaid, in the same shape as a scanned one, so it
  // opens straight in the payment form.
  function handleManualCreated(result) {
    setIsManualOpen(false)
    setActive({ order: result.order, scannedAt: result.scannedAt })
    setPaidResult(null)
    refresh()
  }

  function handleNext() {
    setIsManualOpen(false)
    setActive(null)
    setPaidResult(null)
    setLookupError('')
    scanInputRef.current?.focus()
  }

  // If another terminal pays or the order expires while it is open, reflect that.
  useEffect(() => {
    if (!active || paidResult || active.order.orderStatus !== 'pending') return
    const stillPending = orders.some((order) => order.orderRef === active.order.orderRef)
    if (!stillPending && lastSyncedAt) {
      lookupOrder(active.order.orderRef)
        .then((result) => setActive((current) => (current?.order.orderRef === result.order.orderRef ? { ...current, order: result.order } : current)))
        .catch(() => {})
    }
  }, [orders, active, paidResult, lastSyncedAt])

  const order = active?.order
  const isPayable = order && order.orderStatus === 'pending' && order.paymentStatus === 'unpaid'
  const secondsToExpiry = order?.expiresAt ? (new Date(order.expiresAt).getTime() - now) / 1000 : null

  return (
    <StationShell
      eyebrow="Cashier POS · Counter Station"
      brandScript="counter"
      indicator={<LiveIndicator status={status} lastSyncedAt={lastSyncedAt} />}
    >
      <div className="pos-layout">
        <section className="pos-side" aria-label="Find an order">
          <form className="pos-scan" onSubmit={handleScanSubmit}>
            <label className="pos-field" htmlFor="pos-scan-input">
              <span>Scan or type order reference</span>
              <input
                id="pos-scan-input"
                ref={scanInputRef}
                autoComplete="off"
                autoFocus
                placeholder="ORD-20261129-0001"
                value={scanValue}
                onChange={(event) => setScanValue(event.target.value)}
              />
            </label>
            <div className="pos-scan-actions">
              <button className="primary-button" type="submit" disabled={isLookingUp || !scanValue.trim()}>
                {isLookingUp ? 'Looking up…' : 'Open order'}
              </button>
              <button className="st-pill st-pill--dark" type="button" onClick={() => setIsCameraOpen((open) => !open)}>
                {isCameraOpen ? 'Hide camera' : 'Scan with camera'}
              </button>
            </div>
          </form>

          <button className="st-pill st-pill--dark pos-manual-open" type="button" onClick={openManualOrder} disabled={isManualOpen}>
            + New manual order
          </button>

          {isCameraOpen ? (
            <QrScanner
              onDetected={(value) => {
                setIsCameraOpen(false)
                openOrder(value)
              }}
              onClose={() => setIsCameraOpen(false)}
            />
          ) : null}

          {lookupError ? <p className="form-error" role="alert">{lookupError}</p> : null}

          <div className="pos-queue-head">
            <span className="st-eyebrow">Awaiting payment · {orders.length}</span>
            <button className="st-quiet" type="button" onClick={refresh}>Refresh</button>
          </div>
          <PendingQueue
            orders={orders}
            isLoading={isLoading}
            error={error}
            activeRef={order?.orderRef}
            onSelect={openOrder}
            now={now}
          />
        </section>

        <section className="pos-main" aria-label="Order and payment">
          {isManualOpen ? (
            <ManualOrder onCreated={handleManualCreated} onClose={handleNext} />
          ) : !order ? (
            <div className="pos-empty">
              <span className="st-eyebrow">Ready</span>
              <h2>Scan the customer&rsquo;s order QR.</h2>
              <p>
                A handheld scanner works in the field on the left. You can also use the camera or pick an order from the queue.
                If the customer did not order from the table QR, use <strong>New manual order</strong>.
              </p>
            </div>
          ) : paidResult ? (
            <Receipt result={paidResult} order={order} onNext={handleNext} />
          ) : (
            <div className="pos-detail">
              <OrderTicket order={order} />
              {isPayable ? (
                <>
                  {secondsToExpiry !== null && secondsToExpiry > 0 ? (
                    <p className="pos-expiry">Holds for {formatElapsed(secondsToExpiry)} before it expires.</p>
                  ) : null}
                  <PaymentForm
                    key={order.orderRef}
                    order={order}
                    scannedAt={active.scannedAt}
                    onPaid={(result) => {
                      setPaidResult(result)
                      refresh()
                    }}
                  />
                  <CancelOrderControl
                    key={`cancel-${order.orderRef}`}
                    order={order}
                    onCancelled={(result) => {
                      setActive((current) => (current ? { ...current, order: { ...current.order, orderStatus: 'cancelled', cancelReason: result.cancelReason } } : current))
                      refresh()
                    }}
                  />
                </>
              ) : (
                <div className="pos-notice" role="status">
                  <p>{STATUS_NOTICES[order.orderStatus] || 'This order cannot be paid right now.'}</p>
                  {order.orderStatus === 'cancelled' && order.cancelReason ? <p className="pos-muted">Reason: {order.cancelReason}</p> : null}
                  <button className="st-pill st-pill--dark" type="button" onClick={handleNext}>Clear</button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </StationShell>
  )
}
