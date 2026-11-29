import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'

const SCAN_INTERVAL_MS = 180

// Camera QR scanner. Uses the browser's BarcodeDetector where available and
// falls back to jsQR decoding of video frames everywhere else.
export function QrScanner({ onDetected, onClose }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const onDetectedRef = useRef(onDetected)
  const [message, setMessage] = useState('Starting camera…')

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    let stream = null
    let timer = null
    let stopped = false

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setMessage('This browser cannot open the camera. Type the order reference instead.')
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        })
      } catch {
        setMessage('Camera access was blocked. Allow the camera, or type the order reference.')
        return
      }
      if (stopped) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      const video = videoRef.current
      video.srcObject = stream
      await video.play().catch(() => {})
      setMessage('Hold the order QR inside the frame.')

      let detect
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        detect = async () => (await detector.detect(video))[0]?.rawValue ?? null
      } else {
        const { default: jsQR } = await import('jsqr')
        const canvas = canvasRef.current
        const context = canvas.getContext('2d', { willReadFrequently: true })
        detect = async () => {
          const width = video.videoWidth
          const height = video.videoHeight
          if (!width || !height) return null
          canvas.width = width
          canvas.height = height
          context.drawImage(video, 0, 0, width, height)
          const image = context.getImageData(0, 0, width, height)
          return jsQR(image.data, width, height, { inversionAttempts: 'dontInvert' })?.data ?? null
        }
      }

      async function tick() {
        if (stopped) return
        try {
          const value = await detect()
          if (value && !stopped) {
            onDetectedRef.current(value)
            return
          }
        } catch {
          // A frame that fails to decode is normal; keep scanning.
        }
        timer = setTimeout(tick, SCAN_INTERVAL_MS)
      }
      tick()
    }

    start()
    return () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  return (
    <div className="pos-scanner">
      <div className="pos-scanner-frame">
        <video ref={videoRef} className="pos-scanner-video" muted playsInline />
        <span className="pos-scanner-reticle" aria-hidden="true" />
      </div>
      <canvas ref={canvasRef} hidden />
      <div className="pos-scanner-bar">
        <p role="status">{message}</p>
        <button className="st-quiet" type="button" onClick={onClose}>
          Close camera
        </button>
      </div>
    </div>
  )
}

QrScanner.propTypes = {
  onDetected: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
}
