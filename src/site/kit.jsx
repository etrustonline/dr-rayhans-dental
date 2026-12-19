import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { PATHS } from './icons'
import { useLang } from '../lib/i18n'
import { useTheme } from '../lib/theme'
import { CLINIC } from '../lib/clinic'
import { DEMO } from '../lib/config'
import { LOGO_SRC } from '../components/ui'
import { REVIEWED, URGENCY, L } from './content'

// Static icon markup from icons.js (our own SVG paths, no user content).
export function SIcon({ name, size = 22, className = '', strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}
      dangerouslySetInnerHTML={{ __html: PATHS[name] || PATHS.tooth }} />
  )
}

const bnum = (s, lang) => (lang === 'bn' ? String(s).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(s))

// Picture with a soft placeholder while it loads (and if it fails).
export function Photo({ src, alt = '', className = '', label, rounded = 'rounded-3xl', eager = false }) {
  const [ok, setOk] = useState(true)
  return (
    <div className={`s-photo relative overflow-hidden ${rounded} ${className}`}>
      {src && ok ? (
        <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setOk(false)}
          className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-ink2">
          <SIcon name="tooth" size={40} className="text-brand opacity-60" />
          {label && <span className="sr-only">{label}</span>}
        </div>
      )}
    </div>
  )
}

export function ThemeToggle({ compact = false, cycle = false }) {
  const { theme, setTheme } = useTheme()
  const { lang } = useLang()
  const opts = [
    ['light', 'sun', lang === 'bn' ? 'লাইট মোড' : 'Light mode'],
    ['dark', 'moon', lang === 'bn' ? 'ডার্ক মোড' : 'Dark mode'],
    ['eye', 'eye', lang === 'bn' ? 'আই প্রোটেকশন মোড' : 'Eye protection mode'],
  ]
  if (cycle) {
    // One button that steps light -> dark -> eye protection (saves room in the desktop navbar).
    const i = Math.max(0, opts.findIndex(([k]) => k === theme))
    const [, icon, label] = opts[i]
    const next = opts[(i + 1) % opts.length]
    const tip = `${label} · ${lang === 'bn' ? 'পরের মোড:' : 'Next:'} ${next[2]}`
    return (
      <button type="button" aria-label={tip} title={tip} onClick={() => setTheme(next[0])}
        className="flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-line bg-card text-brand hover:border-brand">
        <SIcon name={icon} size={18} />
      </button>
    )
  }
  return (
    <div role="group" aria-label={lang === 'bn' ? 'রঙের মোড' : 'Colour mode'} className="flex gap-0.5 rounded-full border border-line bg-card p-[3px]">
      {opts.map(([k, icon, label]) => (
        <button key={k} type="button" aria-label={label} title={label} aria-pressed={theme === k} onClick={() => setTheme(k)}
          className={`flex ${compact ? 'h-9 w-9' : 'h-[34px] w-[34px]'} cursor-pointer items-center justify-center rounded-full border-0 ${theme === k ? 'bg-brandl text-brand' : 'bg-transparent text-ink2'}`}>
          <SIcon name={icon} size={17} />
        </button>
      ))}
    </div>
  )
}

function LangToggle() {
  const { lang, setLang } = useLang()
  return (
    <button type="button" onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}
      aria-label={lang === 'bn' ? 'Switch to English' : 'বাংলায় দেখুন'}
      className="font-en h-10 min-w-10 cursor-pointer rounded-full border border-line bg-card px-3 text-[13px] font-semibold text-ink2">
      {lang === 'bn' ? 'EN' : 'বাং'}
    </button>
  )
}

const NAV = [
  ['/services', { bn: 'সেবা', en: 'Services' }],
  ['/problems', { bn: 'দাঁতের সমস্যা', en: 'Problems' }],
  ['/doctors', { bn: 'ডাক্তার', en: 'Doctors' }],
  ['/queue', { bn: 'আজকের সিরিয়াল', en: 'Queue' }],
  ['/kids', { bn: 'শিশুদের যত্ন', en: 'Kids' }],
  ['/stories', { bn: 'বিফোর-আফটার', en: 'Before & after' }],
  ['/contact', { bn: 'যোগাযোগ', en: 'Contact' }],
]

export function SiteNav() {
  const { lang } = useLang()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on(); window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <>
      {DEMO && <div className="bg-warnl px-4 py-1.5 text-center text-[13px] text-warn">Demo mode — data stays in this browser.</div>}
      <header className={`sticky top-0 z-40 border-b border-line backdrop-blur-md transition-shadow ${scrolled ? 'shadow-[0_8px_24px_-18px_var(--shadow-c)]' : ''}`}
        style={{ background: 'color-mix(in srgb, var(--bg) 90%, transparent)' }}>
        <nav aria-label={lang === 'bn' ? 'প্রধান মেনু' : 'Main menu'} className="s-wrap flex items-center justify-between gap-4 py-3">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-ink no-underline">
            <img src={LOGO_SRC} alt="" width="40" height="40" className="h-10 w-10" />
            <span className="font-en leading-tight">
              <span className="block text-[17px] font-bold">Dr. Rayhan's</span>
              <span className="block text-[12.5px] font-medium text-ink2">Dental Care · Motijheel</span>
            </span>
          </Link>
          <div className="hidden items-center gap-4 whitespace-nowrap text-[15px] min-[1440px]:flex min-[1600px]:gap-5">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} className={({ isActive }) => `py-2 no-underline hover:text-brand ${isActive ? 'font-semibold text-link' : 'text-ink2'}`}>{L(label, lang)}</NavLink>
            ))}
          </div>
          <div className="hidden shrink-0 items-center gap-2 whitespace-nowrap min-[1440px]:flex">
            <ThemeToggle cycle />
            <Link to="/portal" className="rounded-full border border-line px-3.5 py-2 text-sm font-semibold text-ink no-underline hover:border-brand">{lang === 'bn' ? 'আমার প্রেসক্রিপশন' : 'Prescriptions'}</Link>
            <LangToggle />
            <Link to="/book" className="s-btn s-btn-primary !min-h-[42px] !px-5 text-[15px]">{lang === 'bn' ? 'সিরিয়াল নিন' : 'Book now'}</Link>
          </div>
          <div className="flex items-center gap-2 min-[1440px]:hidden">
            <Link to="/book" className="s-btn s-btn-primary !min-h-[42px] !px-4 text-sm">{lang === 'bn' ? 'সিরিয়াল' : 'Book'}</Link>
            <button type="button" aria-expanded={open} aria-label={lang === 'bn' ? 'মেনু' : 'Menu'} onClick={() => setOpen(!open)}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-card text-ink">
              <SIcon name={open ? 'x' : 'menu'} />
            </button>
          </div>
        </nav>
        {open && (
          <div className="border-t border-line bg-bg min-[1440px]:hidden">
            <div className="s-wrap flex flex-col gap-1 py-3">
              {NAV.map(([to, label]) => (
                <NavLink key={to} to={to} className={({ isActive }) => `rounded-xl px-3 py-3 text-base no-underline ${isActive ? 'bg-brandl font-semibold text-link' : 'text-ink'}`}>{L(label, lang)}</NavLink>
              ))}
              <NavLink to="/portal" className="rounded-xl px-3 py-3 text-base text-ink no-underline">{lang === 'bn' ? 'আমার প্রেসক্রিপশন' : 'My prescriptions'}</NavLink>
              <div className="mt-2 flex items-center justify-between gap-3 px-3"><ThemeToggle compact /><LangToggle /></div>
            </div>
          </div>
        )}
      </header>
    </>
  )
}

export function SiteFooter() {
  const { lang } = useLang()
  const col = (title, items) => (
    <div className="flex min-w-0 flex-[1_1_180px] flex-col gap-2">
      <h3 className="m-0 mb-1 text-base text-white">{title}</h3>
      {items.map(([to, label]) => <Link key={to + label} to={to} className="text-sm text-navyink no-underline hover:text-white">{label}</Link>)}
    </div>
  )
  return (
    <footer className="bg-navy text-navyink">
      <div className="s-wrap flex flex-col gap-9 pb-24 pt-14 md:pb-7">
        <div className="flex flex-wrap gap-8">
          <div className="flex min-w-0 flex-[2_1_280px] flex-col gap-3">
            <div className="flex items-center gap-2.5"><img src={LOGO_SRC} alt="" width="40" height="40" className="h-10 w-10 rounded-[10px] bg-white p-1" /><span className="font-en text-lg font-bold text-white">Dr. Rayhan's Dental</span></div>
            <p className="m-0 max-w-[340px] text-sm">{lang === 'bn' ? 'সেবা নিন, সুস্থ থাকুন। মতিঝিলে অভিজ্ঞ ওরাল ও ডেন্টাল সার্জনদের আধুনিক দাঁতের চিকিৎসা।' : 'Get care, stay healthy. Modern dental care by experienced oral & dental surgeons in Motijheel.'}</p>
          </div>
          {col(lang === 'bn' ? 'দ্রুত লিংক' : 'Quick links', [['/book', lang === 'bn' ? 'অনলাইন সিরিয়াল' : 'Book online'], ['/queue', lang === 'bn' ? 'আজকের সিরিয়াল' : "Today's queue"], ['/my-booking', lang === 'bn' ? 'আমার বুকিং (বদলান/বাতিল)' : 'My booking (change/cancel)'], ['/portal', lang === 'bn' ? 'প্রেসক্রিপশন ও রিপোর্ট' : 'Prescriptions & reports'], ['/problems', lang === 'bn' ? 'দাঁতের সমস্যা গাইড' : 'Dental problem guide'], ['/stories', lang === 'bn' ? 'বিফোর-আফটার' : 'Before & after'], ['/admin', lang === 'bn' ? 'স্টাফ লগইন' : 'Staff login']])}
          {col(lang === 'bn' ? 'সেবা' : 'Services', [['/services/root-canal', lang === 'bn' ? 'রুট ক্যানাল' : 'Root canal'], ['/services/implant', lang === 'bn' ? 'ডেন্টাল ইমপ্লান্ট' : 'Dental implants'], ['/services/orthodontics', lang === 'bn' ? 'অর্থোডন্টিক্স (ব্রেস)' : 'Braces'], ['/kids', lang === 'bn' ? 'শিশুদের দাঁতের চিকিৎসা' : 'Children’s dentistry']])}
          <div className="flex min-w-0 flex-[1.4_1_220px] flex-col gap-2 text-sm">
            <h3 className="m-0 mb-1 text-base text-white">{lang === 'bn' ? 'যোগাযোগ' : 'Contact'}</h3>
            <span>{lang === 'bn' ? CLINIC.addressBn : CLINIC.address}</span>
            {CLINIC.phones.map((p) => <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="font-en text-navyink no-underline hover:text-white">{p}</a>)}
            <a href={`mailto:${CLINIC.email}`} className="font-en break-all text-navyink no-underline hover:text-white">{CLINIC.email}</a>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-3 border-t border-white/15 pt-5 text-[13px]">
          <span>© {bnum(new Date().getFullYear(), lang)} {CLINIC.name}. {lang === 'bn' ? 'সর্বস্বত্ব সংরক্ষিত।' : 'All rights reserved.'} · <Link to="/privacy" className="text-navyink underline hover:text-white">{lang === 'bn' ? 'গোপনীয়তা নীতি' : 'Privacy'}</Link></span>
          <span>{lang === 'bn' ? 'শনি–বৃহস্পতি: সকাল ১০টা–দুপুর ১টা, বিকাল ৫.৩০–রাত ১০টা' : 'Sat–Thu: 10am–1pm, 5:30–10pm'}</span>
        </div>
      </div>
    </footer>
  )
}

// WhatsApp button and, on phones, a sticky "book" bar.
export function FloatingActions() {
  const { lang } = useLang()
  const wa = `https://wa.me/8801927873271?text=${encodeURIComponent(lang === 'bn' ? 'আসসালামু আলাইকুম, আমি অ্যাপয়েন্টমেন্ট নিতে চাই।' : 'Hello, I would like an appointment.')}`
  return (
    <>
      <a href={wa} target="_blank" rel="noreferrer" aria-label={lang === 'bn' ? 'হোয়াটসঅ্যাপে মেসেজ দিন' : 'Message us on WhatsApp'}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#18a058] text-white shadow-[0_10px_24px_-10px_rgba(0,0,0,.45)] md:bottom-5 md:right-5">
        <SIcon name="wa" size={28} />
      </a>
      <div className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-line bg-bg p-2.5 md:hidden">
        <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`} className="s-btn s-btn-ghost flex-1 !min-h-12"><SIcon name="phone" size={18} />{lang === 'bn' ? 'কল' : 'Call'}</a>
        <Link to="/book" className="s-btn s-btn-primary flex-[2] !min-h-12"><SIcon name="calendar" size={18} />{lang === 'bn' ? 'সিরিয়াল নিন' : 'Book appointment'}</Link>
      </div>
    </>
  )
}

export function Kicker({ children, pink = false }) {
  return <span className={`text-[15px] font-semibold tracking-wide ${pink ? 'text-pink' : 'text-link'}`}>{children}</span>
}

export function SectionHead({ kicker, title, sub, center = true, pink = false }) {
  return (
    <div className={`flex flex-col gap-2 ${center ? 'items-center text-center' : ''}`}>
      {kicker && <Kicker pink={pink}>{kicker}</Kicker>}
      <h2 className="m-0 text-[clamp(1.65rem,3.2vw,2.4rem)] font-bold leading-tight text-ink">{title}</h2>
      {sub && <p className={`m-0 max-w-[640px] text-[17px] text-ink2 ${center ? 'mx-auto' : ''}`}>{sub}</p>}
    </div>
  )
}

export function Crumbs({ items }) {
  const { lang } = useLang()
  return (
    <nav aria-label="breadcrumb" className="text-sm text-ink2">
      <Link to="/" className="text-ink2 no-underline hover:text-brand">{lang === 'bn' ? 'হোম' : 'Home'}</Link>
      {items.map(([to, label], i) => (
        <span key={i}> / {to ? <Link to={to} className="text-ink2 no-underline hover:text-brand">{label}</Link> : <span className="font-semibold text-ink">{label}</span>}</span>
      ))}
    </nav>
  )
}

export function PageHero({ kicker, title, sub, crumbs, children, pink = false }) {
  return (
    <section className={`border-b ${pink ? 'border-pinkline bg-pinkl' : 'border-line bg-bg2'}`}>
      <div className="s-wrap flex flex-col gap-3 py-12 md:py-14">
        {crumbs && <Crumbs items={crumbs} />}
        {kicker && <Kicker pink={pink}>{kicker}</Kicker>}
        <h1 className="m-0 max-w-[820px] text-[clamp(2rem,4.4vw,2.9rem)] font-bold leading-[1.2] text-ink">{title}</h1>
        {sub && <p className="m-0 max-w-[720px] text-lg text-ink2">{sub}</p>}
        {children}
      </div>
    </section>
  )
}

export function CtaBand({ title, sub }) {
  const { lang } = useLang()
  return (
    <section className="bg-brand">
      <div className="s-wrap flex flex-wrap items-center justify-between gap-6 py-14">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-1.5 text-white">
          <h2 className="m-0 text-[clamp(1.6rem,3vw,2.1rem)] leading-tight">{title || (lang === 'bn' ? 'দাঁতের সমস্যা ফেলে রাখবেন না' : 'Don’t put off dental problems')}</h2>
          <p className="m-0 text-[17px] text-white">{sub || (lang === 'bn' ? 'খালি স্লট বেছে নিন — একটি সময়ে একজন রোগী। বুকিং নম্বর স্ক্রিনে পাবেন, ইমেইল দিলে ইমেইলেও যাবে।' : 'Pick a free slot — one patient per slot. Your booking number shows on screen, and comes by email if you add one.')}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link to="/book" className="s-btn bg-white text-[17px] !text-navy">{lang === 'bn' ? 'অনলাইনে সিরিয়াল নিন' : 'Book online'}</Link>
          <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`} className="s-btn border-white text-[17px] !text-white">{lang === 'bn' ? 'কল করুন' : 'Call us'}</a>
        </div>
      </div>
    </section>
  )
}

export function UrgencyChip({ k }) {
  const { lang } = useLang()
  const u = URGENCY[k]
  const cls = { bad: 'bg-badl text-bad', warn: 'bg-warnl text-warn', ok: 'bg-okl text-ok' }[u.tone]
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold ${cls}`}>{L(u, lang)}</span>
}

export function ReviewNote() {
  const { lang } = useLang()
  if (REVIEWED) return null
  return (
    <p className="m-0 rounded-xl border border-warn/30 bg-warnl px-4 py-2.5 text-sm text-warn">
      {lang === 'bn' ? 'খসড়া: এই তথ্য চিকিৎসকের পর্যালোচনার অপেক্ষায়।' : 'Draft: this information is awaiting the doctor’s review.'}
    </p>
  )
}

export function Disclaimer() {
  const { lang } = useLang()
  return (
    <p className="m-0 border-t border-line pt-3.5 text-sm text-ink2">
      {lang === 'bn' ? 'এই তথ্য সাধারণ ধারণার জন্য, ডাক্তারের পরামর্শের বিকল্প নয়। আপনার দাঁতের জন্য সঠিক চিকিৎসা পরীক্ষার পর ডাক্তার ঠিক করবেন।' : 'This is general information, not a substitute for a dentist’s advice. Your treatment is decided after an examination.'}
    </p>
  )
}
