import { useState } from 'react'
import { addAdjustment, getAdjustments } from '../../../../shared/api/inventoryApi.js'
import {
  ADJUSTMENT_LABELS, COUNT_STALE_DAYS, STOCK_CHANGE_TYPES, buildStockChange,
  formatQuantity, formatSignedQuantity, formatStamp, isCountStale,
} from '../../utils/planningSetupFormat.js'

/**
 * Physical counts (several ingredients at once) and other stock changes such as
 * wastage. The server stores a count as the difference from its calculated
 * balance, so the stock ledger is never overwritten.
 */
export function StockCountPanel({ ingredients, onChanged, onError }) {
  const [counts, setCounts] = useState({})
  const [onlyDue, setOnlyDue] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [change, setChange] = useState({ ingredientId: '', reason: 'wastage', quantity: '', direction: 'remove', note: '' })
  const [historyFor, setHistoryFor] = useState(null)
  const [history, setHistory] = useState(null)

  const active = ingredients.filter((item) => item.isActive).sort((a, b) => a.name.localeCompare(b.name))
  const dueCount = active.filter((item) => isCountStale(item.stock?.latestPhysicalCountAt)).length
  const shown = onlyDue ? active.filter((item) => isCountStale(item.stock?.latestPhysicalCountAt)) : active
  const entered = Object.entries(counts).filter(([, value]) => value !== '' && value !== undefined)
  const unitOf = (id) => ingredients.find((item) => item.id === id)?.baseUnit || ''
  const changeType = STOCK_CHANGE_TYPES.find((item) => item.value === change.reason)

  const loadHistory = async (id) => {
    setHistoryFor(id); setHistory(null)
    try { setHistory((await getAdjustments(id)).adjustments || []) } catch (err) { onError(err); setHistoryFor(null) }
  }
  const toggleHistory = (id) => (historyFor === id ? setHistoryFor(null) : loadHistory(id))

  const saveCounts = async (event) => {
    event.preventDefault()
    if (!entered.length) return
    setSaving(true); setNotice('')
    let saved = 0
    try {
      for (const [ingredientId, value] of entered) {
        await addAdjustment(ingredientId, { reason: 'physical_count', countedQuantity: Number(value) })
        saved += 1
        setCounts((current) => { const next = { ...current }; delete next[ingredientId]; return next })
      }
      setNotice(saved === 1 ? '1 count saved.' : saved + ' counts saved.')
    } catch (err) {
      onError(err)
      if (saved) setNotice(saved + ' of ' + entered.length + ' counts saved before the error.')
    } finally {
      setSaving(false)
      if (saved) { await onChanged(); if (historyFor) loadHistory(historyFor) }
    }
  }

  const saveChange = async (event) => {
    event.preventDefault()
    setSaving(true); setNotice('')
    try {
      const payload = buildStockChange(change)
      await addAdjustment(change.ingredientId, payload)
      const name = ingredients.find((item) => item.id === change.ingredientId)?.name || 'Stock'
      setNotice(name + ': ' + formatSignedQuantity(payload.quantityDelta) + ' ' + unitOf(change.ingredientId) + ' recorded.')
      setChange({ ...change, quantity: '', note: '' })
      await onChanged()
      if (historyFor === change.ingredientId) loadHistory(historyFor)
    } catch (err) { onError(err) } finally { setSaving(false) }
  }

  return <div className="pset">
    <header className="pset-head">
      <h3>Stock counts</h3>
      <p>Type what is actually on the shelf. Planning trusts counts from the last {COUNT_STALE_DAYS} days; older ones are flagged.</p>
    </header>
    {notice && <p className="mgmt-success" role="status">{notice}</p>}

    {active.length === 0 ? <p className="pset-empty">Add ingredients under Ingredients &amp; recipes first.</p> : <form className="pset-count" onSubmit={saveCounts}>
      <div className="pset-toolbar">
        <label className="pset-check"><input type="checkbox" checked={onlyDue} onChange={(event) => setOnlyDue(event.target.checked)}/> Only show items due for a count ({dueCount})</label>
        <button className="action-pill action-pill--solid" disabled={saving || !entered.length}>{entered.length ? 'Save ' + entered.length + (entered.length === 1 ? ' count' : ' counts') : 'Save counts'}</button>
      </div>
      <div className="pset-table" role="table" aria-label="Ingredient stock counts">
        <div className="pset-table__head" role="row">
          <span role="columnheader">Ingredient</span><span role="columnheader">System stock</span><span role="columnheader">Last counted</span><span role="columnheader">Counted now</span><span role="columnheader"><span className="visually-hidden">History</span></span>
        </div>
        {shown.length === 0 && <p className="pset-empty">Every ingredient was counted in the last {COUNT_STALE_DAYS} days.</p>}
        {shown.map((item) => {
          const stale = isCountStale(item.stock?.latestPhysicalCountAt)
          const onHand = item.stock?.calculatedOnHand ?? item.onHandQuantity
          const value = counts[item.id] ?? ''
          const diff = value === '' ? null : Number(value) - onHand
          return <div key={item.id} className="pset-table__group">
            <div className="pset-table__row" role="row">
              <strong role="cell">{item.name}</strong>
              <span role="cell" className={onHand < 0 ? 'pset-warn' : ''}>{formatQuantity(onHand)} {item.baseUnit}</span>
              <span role="cell" className={stale ? 'pset-warn' : ''}>{stale && <b aria-hidden="true">! </b>}{formatStamp(item.stock?.latestPhysicalCountAt)}</span>
              <span role="cell" className="pset-count__input">
                <input type="number" min="0" step="any" inputMode="decimal" aria-label={'Counted ' + item.name + ' in ' + item.baseUnit} value={value} onChange={(event) => setCounts({ ...counts, [item.id]: event.target.value })}/>
                <em>{item.baseUnit}</em>
                {diff !== null && Number.isFinite(diff) && <small className={diff < 0 ? 'pset-warn' : ''}>{formatSignedQuantity(diff)}</small>}
              </span>
              <span role="cell"><button type="button" className="quiet-link" aria-expanded={historyFor === item.id} onClick={() => toggleHistory(item.id)}>{historyFor === item.id ? 'Hide' : 'History'}</button></span>
            </div>
            {historyFor === item.id && <HistoryList entries={history} unit={item.baseUnit}/>}
          </div>
        })}
      </div>
    </form>}

    {active.length > 0 && <form className="pset-form pset-form--inline" onSubmit={saveChange}>
      <h4>Record another stock change</h4>
      <p className="pset-hint">Use this for spoiled or dropped stock, deliveries, or fixing a mistake without doing a full count.</p>
      <label className="pset-field"><span>Ingredient</span><select required value={change.ingredientId} onChange={(event) => setChange({ ...change, ingredientId: event.target.value })}><option value="">Choose ingredient</option>{active.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className="pset-field"><span>What happened</span><select value={change.reason} onChange={(event) => setChange({ ...change, reason: event.target.value })}>{STOCK_CHANGE_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
      {changeType?.sign === 0 && <label className="pset-field"><span>Direction</span><select value={change.direction} onChange={(event) => setChange({ ...change, direction: event.target.value })}><option value="remove">Remove from stock</option><option value="add">Add to stock</option></select></label>}
      <label className="pset-field"><span>Amount{change.ingredientId ? ' (' + unitOf(change.ingredientId) + ')' : ''}</span><input required type="number" min="0" step="any" inputMode="decimal" value={change.quantity} onChange={(event) => setChange({ ...change, quantity: event.target.value })}/></label>
      <label className="pset-field pset-field--wide"><span>Note <i>optional</i></span><input maxLength={2000} value={change.note} onChange={(event) => setChange({ ...change, note: event.target.value })} placeholder="e.g. Rice spoiled overnight"/></label>
      <div className="pset-form__actions"><button className="action-pill action-pill--solid" disabled={saving}>Record change</button></div>
    </form>}
  </div>
}

function HistoryList({ entries, unit }) {
  if (!entries) return <p className="pset-history pset-empty">Loading history…</p>
  if (!entries.length) return <p className="pset-history pset-empty">No counts or changes recorded yet. Stock so far comes from the opening count and paid sales.</p>
  return <ol className="pset-history">
    {entries.slice(0, 12).map((entry) => <li key={entry.id}>
      <span>{formatStamp(entry.recordedAt)}</span>
      <strong>{ADJUSTMENT_LABELS[entry.reason] || entry.reason}</strong>
      <b className={entry.quantityDelta < 0 ? 'pset-warn' : ''}>{formatSignedQuantity(entry.quantityDelta)} {unit}</b>
      {entry.note && <em>{entry.note}</em>}
    </li>)}
  </ol>
}
