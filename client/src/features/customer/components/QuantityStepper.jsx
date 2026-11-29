import PropTypes from 'prop-types'
import { MAX_QUANTITY } from '../orderStatus.js'

export function QuantityStepper({ name, quantity, onChange, disabled = false }) {
  return (
    <div className="cx-stepper" role="group" aria-label={`Quantity of ${name}`}>
      <button type="button" onClick={() => onChange(quantity - 1)} aria-label={`Remove one ${name}`}>
        −
      </button>
      <span aria-live="polite">{quantity}</span>
      <button
        type="button"
        onClick={() => onChange(quantity + 1)}
        disabled={disabled || quantity >= MAX_QUANTITY}
        aria-label={`Add one ${name}`}
      >
        +
      </button>
    </div>
  )
}

QuantityStepper.propTypes = {
  name: PropTypes.string.isRequired,
  quantity: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  disabled: PropTypes.bool,
}
