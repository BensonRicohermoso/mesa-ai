import { useMemo } from 'react'
import PropTypes from 'prop-types'
import QRCode from 'qrcode'

const QUIET_ZONE = 2

// Render a crisp, monochrome QR code as inline SVG.
export function QrCodeSvg({ value, label, className }) {
  const { size, pathData } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: 'M' })
    const count = qr.modules.size
    const commands = []
    for (let row = 0; row < count; row += 1) {
      for (let col = 0; col < count; col += 1) {
        if (qr.modules.get(row, col)) commands.push(`M${col + QUIET_ZONE},${row + QUIET_ZONE}h1v1h-1z`)
      }
    }
    return { size: count + QUIET_ZONE * 2, pathData: commands.join('') }
  }, [value])

  return (
    <svg
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect width={size} height={size} fill="#FFFFFF" />
      <path d={pathData} fill="#050505" />
    </svg>
  )
}

QrCodeSvg.propTypes = {
  value: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  className: PropTypes.string,
}
