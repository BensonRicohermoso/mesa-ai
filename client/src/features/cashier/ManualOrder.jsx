import PropTypes from 'prop-types'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createManualOrder, getManualOrderOptions } from '../../shared/api/cashierApi.js'
import { formatPeso } from '../../shared/utils/money.js'
import { createIdempotencyKey } from '../customer/customerStorage.js'
import {
  MAX_ITEM_QUANTITY,
  MAX_LINE_NOTE_LENGTH,
  MAX_ORDER_LINES,
  MAX_ORDER_NOTE_LENGTH,
  addItem,
  filterMenu,
  indexMenu,
  priceCart,
  setNotes,
  setQuantity,
  toOrderItems,
} from './manualOrderCart.js'

// Counter order entry for a customer who did not order from the table QR.
// The cashier picks a table, builds the order from the live menu, and creates
// it unpaid; the POS then opens it in the normal payment form.
export function ManualOrder({ onCreated, onClose }) {
  const [options, setOptions] = useState(null) // { tables, categories }
  const [loadError, setLoadError] = useState('')
  const [tableCode, setTableCode] = useState('')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState([])
  const [orderNotes, setOrderNotes] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  // One key per draft: a retried submit returns the same order instead of a duplicate.
  // Any change to the draft gets a new key, since it is a different order.
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  useEffect(() => {
    let cancelled = false
    getManualOrderOptions()
      .then((result) => {
        if (cancelled) return
        setOptions(result)
        if (result.tables.length === 1) setTableCode(result.tables[0].code)
      })
      .catch((error) => {
        if (!cancelled) setLoadError(error.message || 'The menu could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  const menuById = useMemo(() => indexMenu(options?.categories), [options])
  const visibleCategories = useMemo(() => filterMenu(options?.categories, query), [options, query])
  const priced = useMemo(() => priceCart(cart, menuById), [cart, menuById])
  const selectedTable = options?.tables.find((table) => table.code === tableCode)

  function editDraft(update) {
    idempotencyKeyRef.current = createIdempotencyKey()
    setSubmitError('')
    update()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!tableCode) {
      setSubmitError('Choose the table this order is for.')
      return
    }
    if (cart.length === 0 || isSubmitting) return
    setSubmitError('')
    setIsSubmitting(true)
    try {
      const result = await createManualOrder({
        tableCode,
        idempotencyKey: idempotencyKeyRef.current,
        customerNotes: orderNotes.trim() || undefined,
        items: toOrderItems(cart),
      })
      onCreated(result)
    } catch (error) {
      const itemName = error.details?.itemName
      setSubmitError(itemName ? `${error.message} Remove ${itemName} and try again.` : error.message)
      setIsSubmitting(false)
    }
  }

  if (loadError) {
    return (
      <div className="pos-notice" role="alert">
        <p>{loadError}</p>
        <button className="st-pill st-pill--dark" type="button" onClick={onClose}>Back</button>
      </div>
    )
  }

  if (!options) return <p className="pos-muted">Loading menu…</p>

  if (options.tables.length === 0) {
    return (
      <div className="pos-notice" role="status">
        <p>There are no active tables. Ask the owner to add or reactivate a table first.</p>
        <button className="st-pill st-pill--dark" type="button" onClick={onClose}>Back</button>
      </div>
    )
  }

  const lineLimitReached = cart.length >= MAX_ORDER_LINES

  return (
    <form className="mo" onSubmit={handleSubmit} aria-label="Manual order">
      <div className="mo-head">
        <div>
          <span className="st-eyebrow">Manual order</span>
          <h2 className="mo-title">Take the order at the counter.</h2>
        </div>
        <button className="st-quiet" type="button" onClick={onClose} disabled={isSubmitting}>
          Discard
        </button>
      </div>

      <div className="mo-body">
        <section className="mo-menu" aria-label="Menu">
          <label className="pos-field" htmlFor="mo-search">
            <span>Find an item</span>
            <input
              id="mo-search"
              type="search"
              autoComplete="off"
              placeholder="Search the menu"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>

          {visibleCategories.length === 0 ? (
            <p className="pos-muted">No menu items match &ldquo;{query}&rdquo;.</p>
          ) : (
            visibleCategories.map((category) => (
              <div key={category.id} className="mo-category">
                <h3 className="st-eyebrow">{category.name}</h3>
                <ul className="mo-items">
                  {category.items.map((item) => {
                    const inCart = cart.find((line) => line.menuItemId === item.id)
                    const atMax = inCart ? inCart.quantity >= MAX_ITEM_QUANTITY : lineLimitReached
                    const soldOut = !item.isAvailable
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className={`mo-item ${inCart ? 'mo-item--added' : ''}`}
                          disabled={soldOut || atMax || isSubmitting}
                          onClick={() => editDraft(() => setCart((current) => addItem(current, item.id)))}
                          aria-label={soldOut ? `${item.name}, sold out` : `Add ${item.name}, ${formatPeso(item.price)}`}
                        >
                          <span className="mo-item-name">{item.name}</span>
                          <span className="mo-item-price">{soldOut ? 'Sold out' : formatPeso(item.price)}</span>
                          {inCart ? <span className="mo-item-count" aria-hidden="true">{inCart.quantity}</span> : null}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))
          )}
        </section>

        <section className="mo-ticket pos-ticket" aria-label="Order summary">
          <label className="pos-field mo-table" htmlFor="mo-table">
            <span>Table</span>
            <select
              id="mo-table"
              value={tableCode}
              onChange={(event) => editDraft(() => setTableCode(event.target.value))}
              disabled={isSubmitting}
              required
            >
              <option value="" disabled>Choose a table</option>
              {options.tables.map((table) => (
                <option key={table.code} value={table.code}>
                  {table.label ? `${table.label} (${table.code})` : table.code}
                </option>
              ))}
            </select>
          </label>

          {priced.lines.length === 0 ? (
            <p className="pos-muted mo-empty">Tap menu items to add them to the order.</p>
          ) : (
            <ul className="pos-lines">
              {priced.lines.map((line) => (
                <li key={line.menuItemId} className="mo-line">
                  <div className="mo-line-main">
                    <span className="pos-line-name">{line.name}</span>
                    <span className="pos-line-total">{formatPeso(line.lineTotal)}</span>
                  </div>
                  <div className="mo-line-controls">
                    <div className="mo-stepper" role="group" aria-label={`Quantity of ${line.name}`}>
                      <button
                        type="button"
                        onClick={() => editDraft(() => setCart((current) => setQuantity(current, line.menuItemId, line.quantity - 1)))}
                        aria-label={line.quantity === 1 ? `Remove ${line.name}` : `Remove one ${line.name}`}
                        disabled={isSubmitting}
                      >
                        −
                      </button>
                      <span aria-live="polite">{line.quantity}</span>
                      <button
                        type="button"
                        onClick={() => editDraft(() => setCart((current) => setQuantity(current, line.menuItemId, line.quantity + 1)))}
                        aria-label={`Add one ${line.name}`}
                        disabled={isSubmitting || line.quantity >= MAX_ITEM_QUANTITY}
                      >
                        +
                      </button>
                    </div>
                    <input
                      className="mo-note"
                      aria-label={`Note for ${line.name}`}
                      placeholder="Note (e.g. no onions)"
                      maxLength={MAX_LINE_NOTE_LENGTH}
                      value={line.notes}
                      disabled={isSubmitting}
                      onChange={(event) => {
                        const value = event.target.value
                        editDraft(() => setCart((current) => setNotes(current, line.menuItemId, value)))
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}

          <label className="pos-field mo-order-notes" htmlFor="mo-order-notes">
            <span>Order note (optional)</span>
            <textarea
              id="mo-order-notes"
              rows={2}
              maxLength={MAX_ORDER_NOTE_LENGTH}
              placeholder="e.g. Takeout, customer name"
              value={orderNotes}
              disabled={isSubmitting}
              onChange={(event) => {
                const value = event.target.value
                editDraft(() => setOrderNotes(value))
              }}
            />
          </label>

          <div className="pos-ticket-total">
            <span>{priced.itemCount} {priced.itemCount === 1 ? 'item' : 'items'}</span>
            <strong>{formatPeso(priced.total)}</strong>
          </div>

          {lineLimitReached ? <p className="pos-muted">An order can have up to {MAX_ORDER_LINES} different items.</p> : null}
          {submitError ? <p className="form-error" role="alert">{submitError}</p> : null}

          <button className="primary-button pos-confirm" type="submit" disabled={isSubmitting || cart.length === 0 || !tableCode}>
            {isSubmitting
              ? 'Creating order…'
              : selectedTable
                ? `Create order for ${selectedTable.label || selectedTable.code}`
                : 'Choose a table'}
          </button>
          <p className="pos-muted mo-hint">The order is created unpaid. Take payment on the next screen to send it to the kitchen.</p>
        </section>
      </div>
    </form>
  )
}

ManualOrder.propTypes = {
  onCreated: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
}
