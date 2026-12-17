import { useEffect, useState, lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { CLINIC, DOCTORS, PHOTOS, SERVICES } from '../lib/clinic'
import { db } from '../lib/db'
import { BeforeAfter, Reveal, Tilt, LOGO_SRC } from '../components/ui'
import { Icon, ServiceIcon, Sparkle, ToothMascot } from '../components/Illustrations'

const ToothScene = lazy(() => import('../components/ToothScene'))

function Hero() {
  const { t } = useLang()
  return (
    <section className="hero">
      <div className="hero-bg">
        <span className="blob b1" /><span className="blob b2" /><span className="blob b3" />
        <div className="grid-floor" />
      </div>
      <div className="wrap hero-in">
        <div className="hero-copy">
          <Reveal><span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {t('hero_kicker')}</span></Reveal>
          <Reveal delay={80}>
            <h1>
              <span>{t('hero_title_1')}</span>
              <span className="grad">{t('hero_title_2')}</span>
            </h1>
          </Reveal>
          <Reveal delay={160}><p className="lead">{t('hero_sub')}</p></Reveal>
          <Reveal delay={240} className="hero-cta">
            <Link to="/book" className="btn btn-primary btn-lg"><Icon name="cal" /> {t('hero_cta')}</Link>
            <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`} className="btn btn-glass btn-lg"><Icon name="phone" /> {t('hero_cta2')}</a>
          </Reveal>
          <Reveal delay={320} className="chips">
            <span><Icon name="cal" size={16} /> {t('chip_1')}</span>
            <span><Icon name="rx" size={16} /> {t('chip_2')}</span>
            <span><Icon name="user" size={16} /> {t('chip_3')}</span>
          </Reveal>
        </div>
        <div className="hero-visual">
          <Suspense fallback={<img src={LOGO_SRC} alt="" className="tooth-fallback" />}>
            <ToothScene />
          </Suspense>
          <div className="float-card fc-1"><ToothMascot size={54} prop="star" /><div><b>{t('svc_kids')}</b><small>{t('kids_t3')}</small></div></div>
          <div className="float-card fc-2"><span className="dot-live" /><div><b>{t('chip_1')}</b><small>{t('hours_morning')}</small></div></div>
        </div>
      </div>
      <div className="hero-wave">
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 60 C240 120 480 0 720 40 C960 80 1200 20 1440 70 V120 H0Z" fill="#ffffff" /></svg>
      </div>
    </section>
  )
}

function Services() {
  const { t } = useLang()
  return (
    <section id="services" className="section">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker">{t('services_kicker')}</span>
          <h2>{t('services_title')}</h2>
        </Reveal>
        <div className="svc-grid">
          {SERVICES.map((s, i) => (
            <Reveal key={s.key} delay={(i % 5) * 70}>
              <Tilt className="svc-card">
                <div className="svc-icon"><ServiceIcon name={s.icon} /></div>
                <h3>{t(`svc_${s.key}`)}</h3>
                <p>{t(`svc_${s.key}_d`)}</p>
                <Link to={`/book?service=${s.key}`} className="svc-link">{t('nav_book')} <Icon name="arrow" size={16} /></Link>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function SmileBand() {
  const { t } = useLang()
  return (
    <section className="smile-band">
      <img className="smile-bg" src={PHOTOS.smile} alt="" loading="lazy" width="1920" height="1080" />
      <div className="wrap smile-in">
        <Reveal className="smile-copy">
          <span className="kicker kicker-glass"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.taglineBn}</span>
          <h2>{t('band_title')}</h2>
          <p>{t('band_sub')}</p>
          <div className="smile-points">
            <span><Icon name="checkup" size={16} /> {t('band_p1')}</span>
            <span><Icon name="rx" size={16} /> {t('band_p2')}</span>
            <span><Icon name="cal" size={16} /> {t('band_p3')}</span>
          </div>
          <Link to="/book" className="btn btn-primary btn-lg">{t('hero_cta')} <Icon name="arrow" /></Link>
        </Reveal>
      </div>
    </section>
  )
}

function Kids() {
  const { t } = useLang()
  const tips = [
    ['kids_t1', 'brush', '#e3f2ff'],
    ['kids_t2', 'star', '#fff1f8'],
    ['kids_t3', 'shield', '#eafaf1'],
    ['kids_t4', 'wink', '#fff8e6'],
  ]
  return (
    <section className="section kids">
      <div className="kids-confetti" aria-hidden="true">
        {Array.from({ length: 14 }).map((_, i) => <span key={i} style={{ '--i': i }} />)}
      </div>
      <div className="wrap kids-in">
        <Reveal className="kids-art">
          <div className="photo-stack">
            <Tilt className="photo-main" max={5}>
              <img src={PHOTOS.kidsDentist} alt="" loading="lazy" width="1600" height="1207" />
            </Tilt>
            <div className="photo-sub"><img src={PHOTOS.brushing} alt="" loading="lazy" width="1400" height="1056" /></div>
            <div className="orbit-mascot om-1"><ToothMascot size={80} prop="brush" /></div>
            <div className="orbit-mascot om-2"><ToothMascot size={64} mood="wink" /></div>
          </div>
        </Reveal>
        <div>
          <Reveal><span className="kicker kicker-pink">{t('kids_kicker')}</span></Reveal>
          <Reveal delay={80}><h2>{t('kids_title')}</h2></Reveal>
          <Reveal delay={140}><p className="lead">{t('kids_sub')}</p></Reveal>
          <div className="kid-tips">
            {tips.map(([k, prop, bg], i) => (
              <Reveal key={k} delay={200 + i * 80}>
                <div className="kid-tip" style={{ background: bg }}>
                  <ToothMascot size={52} prop={prop === 'wink' ? undefined : prop} mood={prop === 'wink' ? 'wink' : 'happy'} />
                  <b>{t(k)}</b>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function Doctors() {
  const { t, lang } = useLang()
  return (
    <section id="doctors" className="section doctors">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker">{t('doctors_kicker')}</span>
          <h2>{t('doctors_title')}</h2>
        </Reveal>
        <div className="doc-grid">
          {DOCTORS.map((d, i) => (
            <Reveal key={d.id} delay={i * 120}>
              <Tilt className="doc-card" max={6}>
                <div className="doc-photo">
                  {d.photo ? (
                    <img src={`${import.meta.env.BASE_URL}${d.photo}`} alt={d.name} loading="lazy" />
                  ) : (
                    <div className="doc-avatar">
                      <img src={LOGO_SRC} alt="" />
                      <span>{d.name.replace('Dr. ', '').split(' ').map((w) => w[0]).join('')}</span>
                    </div>
                  )}
                  <span className="doc-role">{d.role}</span>
                </div>
                <div className="doc-body">
                  <h3>{lang === 'bn' ? d.nameBn : d.name}</h3>
                  {lang === 'bn' && <div className="doc-en">{d.name}</div>}
                  <ul>
                    {d.lines.slice(0, -2).map((l, j) => <li key={j} className={l.b ? 'b' : l.c ? 'c' : ''}>{l.t}</li>)}
                  </ul>
                  <Link to={`/book?doctor=${d.id}`} className="btn btn-primary btn-sm">{t('nav_book')}</Link>
                </div>
              </Tilt>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

function Stories() {
  const { t, lang } = useLang()
  const [items, setItems] = useState(null)
  useEffect(() => { db.listStories().then((s) => setItems(s.slice(0, 3))).catch(() => setItems([])) }, [])
  if (items && items.length === 0) return null
  return (
    <section className="section stories-sec">
      <div className="wrap">
        <Reveal className="sec-head">
          <span className="kicker kicker-pink">{t('stories_kicker')}</span>
          <h2>{t('stories_title')}</h2>
          <p className="muted">{t('stories_sub')}</p>
        </Reveal>
        <div className="story-grid">
          {(items || []).map((s, i) => (
            <Reveal key={s.id} delay={i * 100} className="story-card">
              <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
              <div className="story-body">
                <div className="story-meta">
                  {s.category && <span className="pill">{t(`svc_${s.category}`)}</span>}
                  {s.is_sample && <span className="pill pill-warn">{t('sample')}</span>}
                </div>
                <Link to={`/stories/${s.id}`}><h3>{s.title}</h3></Link>
                <p>{(s.body || '').slice(0, lang === 'bn' ? 110 : 140)}{(s.body || '').length > 110 ? '…' : ''}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="center"><Link to="/stories" className="btn btn-outline">{t('stories_all')} <Icon name="arrow" size={16} /></Link></div>
      </div>
    </section>
  )
}

function HoursContact() {
  const { t, lang } = useLang()
  return (
    <section id="contact" className="section contact">
      <div className="wrap contact-grid">
        <Reveal className="hours-card" style={{ '--room': `url(${PHOTOS.clinicRoom})` }}>
          <span className="kicker">{t('hours_kicker')}</span>
          <h2>{t('hours_title')}</h2>
          <div className="hours-row"><Icon name="cal" /><div><b>{t('hours_days')}</b><small>{t('hours_friday')}</small></div></div>
          <div className="hours-row"><Icon name="clock" /><div><b>{t('hours_morning')}</b><small>{t('hours_note')}</small></div></div>
          <div className="hours-row"><Icon name="clock" /><div><b>{t('hours_evening')}</b><small>{t('morning') === 'Morning' ? 'Evening session' : 'বিকাল সেশন'}</small></div></div>
          <Link to="/book" className="btn btn-primary">{t('nav_book')}</Link>
        </Reveal>
        <Reveal delay={120} className="contact-card">
          <span className="kicker">{t('contact_kicker')}</span>
          <h2>{t('contact_title')}</h2>
          <p className="addr"><Icon name="pin" /> {lang === 'bn' ? CLINIC.addressBn : CLINIC.address}</p>
          <div className="contact-btns">
            {CLINIC.phones.map((p) => (
              <a key={p} className="btn btn-glass" href={`tel:${p.replace(/[^\d+]/g, '')}`}><Icon name="phone" size={18} /> {p}</a>
            ))}
            <a className="btn btn-wa" href={`https://wa.me/8801927873271`} target="_blank" rel="noreferrer"><Icon name="wa" size={18} /> WhatsApp</a>
          </div>
          <div className="map">
            <iframe
              title="map" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(CLINIC.mapQuery)}&z=16&output=embed`}
            />
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function CTA() {
  const { t } = useLang()
  return (
    <section className="cta">
      <div className="wrap cta-in">
        <div className="cta-tooth"><img src={PHOTOS.tooth3d} alt="" loading="lazy" width="1200" height="1200" /></div>
        <div>
          <h2>{t('cta_title')}</h2>
          <p>{t('cta_sub')}</p>
        </div>
        <Link to="/book" className="btn btn-white btn-lg">{t('hero_cta')} <Icon name="arrow" /></Link>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <Services />
      <SmileBand />
      <Kids />
      <Doctors />
      <Stories />
      <HoursContact />
      <CTA />
    </>
  )
}
