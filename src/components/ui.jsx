import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { CLINIC } from '../lib/clinic'
import { DEMO } from '../lib/config'
import { Icon, Sparkle } from './Illustrations'

export const LOGO_SRC = `${import.meta.env.BASE_URL}logo-mark.svg`

export function Logo({ small = false, light = false }) {
  return (
    <Link to="/" className={`logo ${small ? 'logo-sm' : ''} ${light ? 'logo-light' : ''}`} aria-label={CLINIC.name}>
      <img src={LOGO_SRC} alt="" />
      <span>
        <b>Dr. Rayhan’s Dental</b>
        <i>{CLINIC.taglineBn}</i>
      </span>
    </Link>
  )
}

export function Reveal({ children, delay = 0, className = '', as: Tag = 'div', style, ...rest }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect() } }, { threshold: 0.12 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <Tag ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ ...style, transitionDelay: `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  )
}

export function Tilt({ children, className = '', max = 10 }) {
  const ref = useRef(null)
  const onMove = (e) => {
    const el = ref.current
    const r = el.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    el.style.transform = `perspective(900px) rotateX(${-y * max}deg) rotateY(${x * max}deg) translateZ(0)`
    el.style.setProperty('--gx', `${(x + 0.5) * 100}%`)
    el.style.setProperty('--gy', `${(y + 0.5) * 100}%`)
  }
  const reset = () => { ref.current.style.transform = '' }
  return (
    <div ref={ref} className={`tilt ${className}`} onPointerMove={onMove} onPointerLeave={reset}>
      {children}
    </div>
  )
}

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

export function Navbar() {
  const { t, lang, setLang } = useLang()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const loc = useLocation()
  const navigate = useNavigate()
  useEffect(() => setOpen(false), [loc.pathname, loc.hash])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 20)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const links = [
    ['/#services', t('nav_services')],
    ['/#doctors', t('nav_doctors')],
    ['/stories', t('nav_stories')],
    ['/portal', t('nav_portal')],
    ['/#contact', t('nav_contact')],
  ]
  return (
    <>
      {DEMO && <div className="demo-bar">{t('demo_banner')}</div>}
      <nav className={`nav ${scrolled ? 'nav-scrolled' : ''}`}>
        <div className="wrap nav-in">
          <Logo />
          <div className={`nav-links ${open ? 'open' : ''}`}>
            {links.map(([to, label]) =>
              to.includes('#') ? (
                <a key={to} href={to} onClick={(e) => { e.preventDefault(); setOpen(false); goSection(to, navigate) }}>{label}</a>
              ) : (
                <NavLink key={to} to={to}>{label}</NavLink>
              ),
            )}
            <button className="lang-btn" onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}>
              <Icon name="globe" size={16} /> {lang === 'bn' ? 'English' : 'বাংলা'}
            </button>
            <Link to="/book" className="btn btn-primary btn-sm">{t('nav_book')}</Link>
          </div>
          <button className="nav-burger" aria-label="Menu" onClick={() => setOpen(!open)}>
            <Icon name={open ? 'x' : 'menu'} size={24} />
          </button>
        </div>
      </nav>
    </>
  )
}

// Section links (/#services) work from any page.
export function goSection(to, navigate) {
  const id = to.split('#')[1]
  if (window.location.pathname === '/') {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    window.history.replaceState(null, '', `/#${id}`)
  } else navigate(`/#${id}`)
}

export function Footer() {
  const { t, lang } = useLang()
  return (
    <footer className="footer">
      <div className="footer-glow" />
      <div className="wrap footer-grid">
        <div>
          <Logo light />
          <p className="muted-l">{lang === 'bn' ? CLINIC.addressBn : CLINIC.address}</p>
        </div>
        <div>
          <h4>{t('nav_contact')}</h4>
          {CLINIC.phones.map((p) => (
            <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="f-line"><Icon name="phone" size={16} /> {p}</a>
          ))}
          <a href={`mailto:${CLINIC.email}`} className="f-line"><Icon name="mail" size={16} /> {CLINIC.email}</a>
        </div>
        <div>
          <h4>{t('hours_kicker')}</h4>
          <p className="f-line"><Icon name="clock" size={16} /> {t('hours_days')}</p>
          <p className="muted-l">{t('hours_morning')}<br />{t('hours_evening')}<br />{t('hours_friday')}</p>
        </div>
        <div>
          <h4>Quick links</h4>
          <Link to="/book" className="f-line">{t('nav_book')}</Link>
          <Link to="/portal" className="f-line">{t('nav_portal')}</Link>
          <Link to="/stories" className="f-line">{t('nav_stories')}</Link>
          <Link to="/admin" className="f-line">Staff login</Link>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>© {new Date().getFullYear()} {CLINIC.name}. {t('footer_rights')}.</span>
        <span className="footer-spark"><Sparkle size={12} color="#ff4fa3" /> {CLINIC.taglineBn}</span>
      </div>
    </footer>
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
