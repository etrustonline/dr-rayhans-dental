import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLang } from '../lib/i18n'
import { Icon } from './Illustrations'

export const LOGO_SRC = `${import.meta.env.BASE_URL}logo-mark.svg`

export function BeforeAfter({ before, after, alt = '' }) {
  const { t } = useLang()
  const [pos, setPos] = useState(50)
  const box = useRef(null)
  const drag = useRef(false)
  const set = (clientX) => {
    const r = box.current.getBoundingClientRect()
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)))
  }
  return (
    <div
      className="ba"
      ref={box}
      onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture(e.pointerId); set(e.clientX) }}
      onPointerMove={(e) => drag.current && set(e.clientX)}
      onPointerUp={() => { drag.current = false }}
    >
      <img src={after} alt={`${alt} — ${t('after')}`} draggable="false" />
      <div className="ba-before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img src={before} alt={`${alt} — ${t('before')}`} draggable="false" />
      </div>
      <span className="ba-tag ba-tag-l">{t('before')}</span>
      <span className="ba-tag ba-tag-r">{t('after')}</span>
      <div className="ba-handle" style={{ left: `${pos}%` }}>
        <span><Icon name="arrow" size={16} /></span>
      </div>
      <input
        type="range" min="0" max="100" value={pos} aria-label={`${t('before')} / ${t('after')}`}
        onChange={(e) => setPos(Number(e.target.value))} className="ba-range"
      />
    </div>
  )
}

// Fits a fixed-size A4 sheet (794px wide) into its container.
export function FitSheet({ children, width = 794, height = 1123 }) {
  const box = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const el = box.current
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [width])
  return (
    <div ref={box} className="fit-sheet" style={{ height: height * scale }}>
      <div style={{ width, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  )
}

export function Spinner({ label }) {
  return <div className="spinner"><span />{label}</div>
}

export function Toast({ msg, onDone }) {
  useEffect(() => { if (msg) { const id = setTimeout(onDone, 3200); return () => clearTimeout(id) } }, [msg, onDone])
  if (!msg) return null
  return <div className="toast">{msg}</div>
}
