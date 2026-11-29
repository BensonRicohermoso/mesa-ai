import { useMemo, useState } from 'react'
import { createSupplier, updateSupplier, updateIngredient } from '../../../../shared/api/inventoryApi.js'

const blank = { name: '', contactName: '', phone: '', email: '' }

/** Supplier list and form, plus quick supplier assignment for ingredients that have none. */
export function SuppliersPanel({ suppliers, ingredients, onChanged, onError }) {
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const ingredientCount = useMemo(() => {
    const counts = new Map()
    for (const item of ingredients) if (item.supplierId && item.isActive) counts.set(item.supplierId, (counts.get(item.supplierId) || 0) + 1)
    return counts
  }, [ingredients])
  const unassigned = ingredients.filter((item) => item.isActive && !item.supplierId)
  const activeSuppliers = suppliers.filter((item) => item.isActive)
  const sorted = [...suppliers].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name))

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value })
  const reset = () => { setForm(blank); setEditingId(null) }

  const run = async (task, message) => {
    setSaving(true); setNotice('')
    try { await task(); setNotice(message); await onChanged() } catch (err) { onError(err) } finally { setSaving(false) }
  }
  const save = (event) => {
    event.preventDefault()
    const payload = { name: form.name, contactName: form.contactName || null, phone: form.phone || null, email: form.email || null }
    run(async () => { if (editingId) await updateSupplier(editingId, payload); else await createSupplier(payload); reset() }, editingId ? 'Supplier updated.' : form.name.trim() + ' added.')
  }
  const startEdit = (supplier) => {
    setEditingId(supplier.id)
    setForm({ name: supplier.name, contactName: supplier.contactName || '', phone: supplier.phone || '', email: supplier.email || '' })
    document.getElementById('pset-supplier-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const toggleActive = (supplier) => run(() => updateSupplier(supplier.id, { isActive: !supplier.isActive }), supplier.name + (supplier.isActive ? ' is now inactive.' : ' is active again.'))
  const assign = (ingredient, supplierId) => supplierId && run(() => updateIngredient(ingredient.id, { supplierId }), ingredient.name + ' assigned.')

  return <div className="pset">
    <header className="pset-head">
      <h3>Suppliers</h3>
      <p>Who you buy from. The purchase list groups what to buy by supplier, so every ingredient needs one.</p>
    </header>
    {notice && <p className="mgmt-success" role="status">{notice}</p>}

    <div className="pset-split">
      <form id="pset-supplier-form" className="pset-form" onSubmit={save}>
        <h4>{editingId ? 'Edit supplier' : 'Add supplier'}</h4>
        <label className="pset-field"><span>Supplier name</span><input required maxLength={150} value={form.name} onChange={set('name')} placeholder="e.g. Batangas Fresh Produce"/></label>
        <label className="pset-field"><span>Contact person <i>optional</i></span><input maxLength={200} value={form.contactName} onChange={set('contactName')}/></label>
        <label className="pset-field"><span>Phone <i>optional</i></span><input type="tel" maxLength={200} value={form.phone} onChange={set('phone')} placeholder="0917 000 0000"/></label>
        <label className="pset-field"><span>Email <i>optional</i></span><input type="email" maxLength={200} value={form.email} onChange={set('email')}/></label>
        <div className="pset-form__actions">
          <button className="action-pill action-pill--solid" disabled={saving}>{editingId ? 'Save changes' : 'Add supplier'}</button>
          {editingId && <button type="button" className="quiet-link" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <section className="pset-list" aria-label="Suppliers">
        {sorted.length === 0 ? <p className="pset-empty">No suppliers yet. Add the first one to start grouping your purchase list.</p> : sorted.map((supplier) => <article key={supplier.id} className={'pset-row' + (supplier.isActive ? '' : ' pset-row--muted')}>
          <div className="pset-row__main">
            <strong>{supplier.name} {!supplier.isActive && <small className="pset-tag">Inactive</small>}</strong>
            <span>{[supplier.contactName, supplier.phone, supplier.email].filter(Boolean).join(' · ') || 'No contact details'}</span>
          </div>
          <span className="pset-row__meta">{ingredientCount.get(supplier.id) || 0} {ingredientCount.get(supplier.id) === 1 ? 'ingredient' : 'ingredients'}</span>
          <div className="pset-row__actions">
            <button type="button" className="quiet-link" onClick={() => startEdit(supplier)}>Edit</button>
            <button type="button" className="quiet-link" disabled={saving} onClick={() => toggleActive(supplier)}>{supplier.isActive ? 'Deactivate' : 'Reactivate'}</button>
          </div>
        </article>)}
      </section>
    </div>

    {unassigned.length > 0 && <section className="pset-callout">
      <h4>{unassigned.length} {unassigned.length === 1 ? 'ingredient needs' : 'ingredients need'} a supplier</h4>
      <p>Planning cannot put these on the purchase list until they have one.</p>
      {activeSuppliers.length === 0 ? <p>Add a supplier above first.</p> : <div className="pset-assign">
        {unassigned.map((item) => <label key={item.id} className="pset-assign__row">
          <span>{item.name}</span>
          <select value="" disabled={saving} onChange={(event) => assign(item, event.target.value)} aria-label={'Supplier for ' + item.name}>
            <option value="">Choose supplier</option>
            {activeSuppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
          </select>
        </label>)}
      </div>}
    </section>}
  </div>
}
