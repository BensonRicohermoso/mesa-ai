import { useCallback, useEffect, useRef, useState } from 'react'
import { createPlanningEvent, deletePlanningEvent, getPlanningEvents, updatePlanningEvent } from '../../../../shared/api/advisorApi.js'
import { EVENT_TYPES, eventTypeLabel, formatDateRange, formatDemandChange, manilaDate, splitEvents } from '../../utils/planningSetupFormat.js'

const fetchEvents = () => getPlanningEvents(manilaDate(-90), '2099-12-31').then((result) => result.events || [])
const blankEvent = () => ({ title: '', eventType: 'promotion', startsOn: manilaDate(1), endsOn: manilaDate(1), demandAdjustmentPct: 20, note: '' })

/** Promotions, holidays, large orders and closures that shift Planning's demand forecast. */
export function PlanningEventsPanel({ onChanged, onError }) {
  const [events, setEvents] = useState(null)
  const [form, setForm] = useState(blankEvent)
  const [editingId, setEditingId] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [showPast, setShowPast] = useState(false)

  // The parent's error handler changes identity every render; read it through a ref so loading runs once.
  const onErrorRef = useRef(onError)
  useEffect(() => { onErrorRef.current = onError })
  const load = useCallback(async () => {
    try { setEvents(await fetchEvents()) } catch (err) { onErrorRef.current(err); setEvents([]) }
  }, [])
  useEffect(() => {
    let live = true
    fetchEvents().then((list) => { if (live) setEvents(list) }).catch((err) => { if (live) { onErrorRef.current(err); setEvents([]) } })
    return () => { live = false }
  }, [])

  const { upcoming, past } = splitEvents(events || [])
  const isClosure = form.eventType === 'closure'
  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const setType = (event) => {
    const type = EVENT_TYPES.find((item) => item.value === event.target.value)
    const keepPct = form.eventType !== 'closure' && type.value !== 'closure'
    setForm({ ...form, eventType: type.value, demandAdjustmentPct: keepPct ? form.demandAdjustmentPct : type.defaultPct })
  }
  const setStart = (event) => {
    const startsOn = event.target.value
    setForm({ ...form, startsOn, endsOn: !form.endsOn || form.endsOn < startsOn ? startsOn : form.endsOn })
  }
  const reset = () => { setForm(blankEvent()); setEditingId(null) }

  const run = async (task, message) => {
    setSaving(true); setNotice('')
    try { await task(); setNotice(message); await load(); onChanged() } catch (err) { onError(err) } finally { setSaving(false) }
  }
  const save = (event) => {
    event.preventDefault()
    const payload = {
      title: form.title, eventType: form.eventType, startsOn: form.startsOn, endsOn: form.endsOn,
      demandAdjustmentPct: isClosure ? -100 : Number(form.demandAdjustmentPct), note: form.note.trim() || null,
    }
    run(async () => { if (editingId) await updatePlanningEvent(editingId, payload); else await createPlanningEvent(payload); reset() }, editingId ? 'Event updated.' : payload.title.trim() + ' added to the plan.')
  }
  const startEdit = (item) => {
    setEditingId(item.id); setConfirmDelete(null)
    setForm({ title: item.title, eventType: item.eventType, startsOn: item.startsOn, endsOn: item.endsOn, demandAdjustmentPct: item.demandAdjustmentPct, note: item.note || '' })
    document.getElementById('pset-event-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const remove = (item) => run(async () => { await deletePlanningEvent(item.id); setConfirmDelete(null); if (editingId === item.id) reset() }, item.title + ' removed.')

  const renderEvent = (item) => <article key={item.id} className={'pset-row pset-event pset-event--' + item.eventType}>
    <div className="pset-row__main">
      <strong>{item.title} <small className="pset-tag">{eventTypeLabel(item.eventType)}</small></strong>
      <span>{formatDateRange(item.startsOn, item.endsOn)}{item.note ? ' · ' + item.note : ''}</span>
    </div>
    <span className={'pset-row__meta' + (item.demandAdjustmentPct < 0 ? ' pset-warn' : '')}>{formatDemandChange(item.demandAdjustmentPct)}</span>
    <div className="pset-row__actions">
      {confirmDelete === item.id ? <>
        <button type="button" className="quiet-link pset-danger" disabled={saving} onClick={() => remove(item)}>Confirm delete</button>
        <button type="button" className="quiet-link" onClick={() => setConfirmDelete(null)}>Keep</button>
      </> : <>
        <button type="button" className="quiet-link" onClick={() => startEdit(item)}>Edit</button>
        <button type="button" className="quiet-link" onClick={() => setConfirmDelete(item.id)}>Delete</button>
      </>}
    </div>
  </article>

  return <div className="pset">
    <header className="pset-head">
      <h3>Promotions and closures</h3>
      <p>Tell Planning about days that will not be normal. A promotion at +25% means you expect a quarter more orders than usual on those days; a closure means none.</p>
    </header>
    {notice && <p className="mgmt-success" role="status">{notice}</p>}

    <div className="pset-split">
      <form id="pset-event-form" className="pset-form" onSubmit={save}>
        <h4>{editingId ? 'Edit event' : 'Add event'}</h4>
        <label className="pset-field pset-field--wide"><span>Name</span><input required maxLength={160} value={form.title} onChange={set('title')} placeholder="e.g. Payday silog promo"/></label>
        <label className="pset-field pset-field--wide"><span>Type</span><select value={form.eventType} onChange={setType}>{EVENT_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label className="pset-field"><span>First day</span><input required type="date" value={form.startsOn} onChange={setStart}/></label>
        <label className="pset-field"><span>Last day</span><input required type="date" min={form.startsOn} value={form.endsOn} onChange={set('endsOn')}/></label>
        <label className="pset-field pset-field--wide"><span>Expected change in orders (%)</span>
          <input type="number" min="-100" max="500" step="1" required disabled={isClosure} value={isClosure ? -100 : form.demandAdjustmentPct} onChange={set('demandAdjustmentPct')}/>
          <small>{isClosure ? 'Closed days always plan for zero orders.' : formatDemandChange(form.demandAdjustmentPct) + ' compared with a normal day. Use a negative number for slower days.'}</small>
        </label>
        <label className="pset-field pset-field--wide"><span>Note <i>optional</i></span><input maxLength={2000} value={form.note} onChange={set('note')}/></label>
        <div className="pset-form__actions">
          <button className="action-pill action-pill--solid" disabled={saving}>{editingId ? 'Save changes' : 'Add event'}</button>
          {editingId && <button type="button" className="quiet-link" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <section className="pset-list" aria-label="Upcoming events">
        <h4>Coming up</h4>
        {events === null ? <p className="pset-empty">Loading events…</p> : upcoming.length === 0 ? <p className="pset-empty">Nothing planned. Planning assumes normal demand every day.</p> : upcoming.map(renderEvent)}
        {past.length > 0 && <button type="button" className="quiet-link pset-more" aria-expanded={showPast} onClick={() => setShowPast(!showPast)}>{showPast ? 'Hide past events' : 'Show ' + past.length + ' past ' + (past.length === 1 ? 'event' : 'events')}</button>}
        {showPast && past.map(renderEvent)}
      </section>
    </div>
  </div>
}
