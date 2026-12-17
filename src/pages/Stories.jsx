import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { db } from '../lib/db'
import { fmtDate } from '../lib/slots'
import { BeforeAfter, Reveal, Spinner } from '../components/ui'
import { Icon } from '../components/Illustrations'

export function StoriesList() {
  const { t } = useLang()
  const [items, setItems] = useState(null)
  const [cat, setCat] = useState('all')
  useEffect(() => { db.listStories().then(setItems).catch(() => setItems([])) }, [])
  const cats = ['all', ...new Set((items || []).map((s) => s.category).filter(Boolean))]
  const shown = (items || []).filter((s) => cat === 'all' || s.category === cat)
  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker kicker-pink">{t('stories_kicker')}</span>
          <h1>{t('stories_title')}</h1>
          <p className="muted">{t('stories_sub')}</p>
        </div>
      </div>
      <div className="wrap section-sm">
        {!items ? <Spinner label={t('loading')} /> : (
          <>
            <div className="filter-row">
              {cats.map((c) => (
                <button key={c} className={`pill-btn ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
                  {c === 'all' ? 'All' : t(`svc_${c}`)}
                </button>
              ))}
            </div>
            <div className="story-grid">
              {shown.map((s, i) => (
                <Reveal key={s.id} delay={(i % 3) * 90} className="story-card">
                  <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
                  <div className="story-body">
                    <div className="story-meta">
                      {s.category && <span className="pill">{t(`svc_${s.category}`)}</span>}
                      {s.is_sample && <span className="pill pill-warn">{t('sample')}</span>}
                    </div>
                    <Link to={`/stories/${s.id}`}><h3>{s.title}</h3></Link>
                    <p>{(s.body || '').slice(0, 140)}{(s.body || '').length > 140 ? '…' : ''}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function StoryDetail() {
  const { id } = useParams()
  const { t, lang } = useLang()
  const [s, setS] = useState(undefined)
  useEffect(() => { db.getStory(id).then(setS).catch(() => setS(null)) }, [id])
  if (s === undefined) return <div className="page wrap section"><Spinner label={t('loading')} /></div>
  if (!s) return <div className="page wrap section"><p>Not found.</p><Link to="/stories">← {t('nav_stories')}</Link></div>
  return (
    <div className="page">
      <div className="wrap section-sm story-detail">
        <Link to="/stories" className="back"><Icon name="arrow" size={16} /> {t('nav_stories')}</Link>
        <div className="story-meta">
          {s.category && <span className="pill">{t(`svc_${s.category}`)}</span>}
          {s.is_sample && <span className="pill pill-warn">{t('sample')}</span>}
          <span className="muted">{fmtDate(s.created_at, lang)}</span>
        </div>
        <h1>{s.title}</h1>
        <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
        <div className="ba-pair">
          <figure><img src={s.before_url} alt="" /><figcaption>{t('before')}</figcaption></figure>
          <figure><img src={s.after_url} alt="" /><figcaption>{t('after')}</figcaption></figure>
        </div>
        <div className="story-text">{s.body}</div>
        <Link to={`/book${s.category ? `?service=${s.category}` : ''}`} className="btn btn-primary">{t('nav_book')}</Link>
      </div>
    </div>
  )
}
