import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { db } from '../lib/db'
import { fmtDate } from '../lib/slots'
import { BeforeAfter, Spinner } from '../components/ui'
import { PHOTOS } from '../lib/clinic'
import { CtaBand, PageHero, SectionHead, SIcon } from '../site/kit'
import { L } from '../site/content'
import { Icon } from '../components/Illustrations'

// Treatment illustrations made with AI. They are shown apart from patient cases and always
// carry a clear label, so no visitor mistakes them for a real patient's result.
const AI_DEMOS = [
  {
    key: 'crown',
    title: { bn: 'ভাঙা ও কালচে দাঁতে নতুন ক্যাপ (ক্রাউন)', en: 'A new crown for a broken, darkened tooth' },
    body: {
      bn: 'পোকায় খাওয়া, ভেঙে যাওয়া বা কালচে হয়ে যাওয়া সামনের দাঁত না তুলেও বাঁচানো যায়। প্রয়োজনে রুট ক্যানাল করে দাঁতের মাপে সিরামিক ক্যাপ বসানো হয়, যার রং ও আকার পাশের দাঁতের সাথে মিলিয়ে নেওয়া হয়।',
      en: 'A decayed, broken or darkened front tooth can often be saved instead of pulled. After a root canal if needed, a ceramic crown matched to the neighbouring teeth in shade and shape is fitted.',
    },
    before: PHOTOS.storyCrownBefore, after: PHOTOS.storyCrownAfter,
    service: '/services/crown-bridge',
  },
]

// The two stills are the same smile, so a slow crossfade shows the tooth changing in place.
function HealFade({ before, after, label, lang }) {
  return (
    <div className="heal-fade relative aspect-video overflow-hidden rounded-2xl bg-bg2" role="img" aria-label={label}>
      <img src={before} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <img src={after} alt="" className="heal-after absolute inset-0 h-full w-full object-cover" />
      <span className="heal-tag heal-tag-b absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-[13px] font-semibold text-white">{lang === 'bn' ? 'আগে' : 'Before'}</span>
      <span className="heal-tag heal-tag-a absolute left-3 top-3 rounded-full bg-pink px-3 py-1 text-[13px] font-semibold text-white">{lang === 'bn' ? 'পরে' : 'After'}</span>
    </div>
  )
}

function AiBadge({ lang }) {
  return (
    <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-warn/40 bg-warnl px-3 py-1 text-[13px] font-semibold text-warn">
      <SIcon name="sparkle" size={15} />
      {lang === 'bn' ? 'AI দিয়ে তৈরি প্রতীকী উদাহরণ · আসল রোগীর ছবি নয়' : 'AI-made illustration · not a real patient'}
    </span>
  )
}

export function StoriesList() {
  const { t, lang } = useLang()
  const [items, setItems] = useState(null)
  const [cat, setCat] = useState('all')
  useEffect(() => { db.listStories().then(setItems).catch(() => setItems([])) }, [])
  // Real patient cases only: sample rows are never shown as cases.
  const real = (items || []).filter((s) => !s.is_sample)
  const cats = ['all', ...new Set(real.map((s) => s.category).filter(Boolean))]
  const shown = real.filter((s) => cat === 'all' || s.category === cat)
  return (
    <>
      <PageHero pink kicker={t('stories_kicker')} title={t('stories_title')} sub={t('stories_sub')}
        crumbs={[[null, lang === 'bn' ? 'আগে ও পরে' : 'Before & after']]} />

      <section className="s-wrap flex flex-col gap-8 py-14">
        <SectionHead center={false} kicker={lang === 'bn' ? 'চিকিৎসায় কী বদলায়' : 'What treatment changes'}
          title={lang === 'bn' ? 'একটি দাঁতের গল্প' : 'The story of one tooth'}
          sub={lang === 'bn' ? 'নিচের ছবিগুলো AI দিয়ে বানানো, শুধু বোঝানোর জন্য। আসল ফল প্রতিটি রোগীর দাঁতের অবস্থার ওপর নির্ভর করে।' : 'The pictures below are AI-made, for explanation only. Real results depend on each patient’s teeth.'} />
        {AI_DEMOS.map((d) => (
          <article key={d.key} className="s-card grid gap-6 p-5 md:grid-cols-2 md:p-7">
            <div className="flex flex-col gap-3">
              <HealFade before={d.before} after={d.after} label={L(d.title, lang)} lang={lang} />
              <p className="m-0 text-sm text-ink2">{lang === 'bn' ? 'আগে থেকে পরে কীভাবে বদলায়, ধীরে ধীরে দেখুন' : 'Watch it change from before to after'}</p>
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <AiBadge lang={lang} />
              <h3 className="m-0 text-[clamp(1.3rem,2.4vw,1.65rem)] leading-snug text-ink">{L(d.title, lang)}</h3>
              <div className="overflow-hidden rounded-2xl"><BeforeAfter before={d.before} after={d.after} alt={L(d.title, lang)} /></div>
              <p className="m-0 text-[16px] leading-relaxed text-ink2">{L(d.body, lang)}</p>
              <div className="flex flex-wrap gap-3">
                <Link to={d.service} className="s-btn s-btn-ghost">{lang === 'bn' ? 'এই চিকিৎসা সম্পর্কে জানুন' : 'About this treatment'}</Link>
                <Link to="/book" className="s-btn s-btn-primary">{lang === 'bn' ? 'সিরিয়াল নিন' : 'Book a visit'}</Link>
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className="border-t border-line bg-bg2">
        <div className="s-wrap flex flex-col gap-7 py-14">
          <SectionHead center={false} kicker={lang === 'bn' ? 'আমাদের রোগী' : 'Our patients'}
            title={lang === 'bn' ? 'আসল রোগীদের আগে ও পরে' : 'Real patients, before and after'}
            sub={lang === 'bn' ? 'শুধু আমাদের রোগীদের আসল ছবি, তাঁদের অনুমতি নিয়ে প্রকাশিত।' : 'Only real photos of our patients, published with their permission.'} />
          {!items ? <Spinner label={t('loading')} /> : real.length === 0 ? (
            <div className="s-card flex flex-col items-center gap-3 p-10 text-center">
              <SIcon name="tooth" size={36} className="text-brand" />
              <p className="m-0 text-lg font-semibold text-ink">{lang === 'bn' ? 'আসল রোগীদের ছবি শিগগির যোগ হবে' : 'Real patient photos coming soon'}</p>
              <p className="m-0 max-w-[460px] text-ink2">{lang === 'bn' ? 'রোগীর লিখিত অনুমতি পাওয়ার পরই আমরা ছবি প্রকাশ করি।' : 'We publish photos only after the patient’s written permission.'}</p>
            </div>
          ) : (
            <>
              {cats.length > 2 && (
                <div className="flex flex-wrap gap-2">
                  {cats.map((c) => (
                    <button key={c} type="button" onClick={() => setCat(c)} aria-pressed={cat === c}
                      className={`min-h-[40px] cursor-pointer rounded-full border px-4 text-[15px] font-semibold ${cat === c ? 'border-brand bg-brand text-white' : 'border-line bg-card text-ink'}`}>
                      {c === 'all' ? (lang === 'bn' ? 'সব' : 'All') : t(`svc_${c}`)}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((s) => (
                  <article key={s.id} className="s-card s-lift overflow-hidden">
                    <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
                    <div className="flex flex-col gap-2 p-5">
                      {s.category && <span className="self-start rounded-full bg-brandl px-3 py-1 text-[13px] font-semibold text-link">{t(`svc_${s.category}`)}</span>}
                      <Link to={`/stories/${s.id}`} className="text-ink no-underline"><h3 className="m-0 text-xl">{s.title}</h3></Link>
                      <p className="m-0 text-ink2">{(s.body || '').slice(0, 140)}{(s.body || '').length > 140 ? '…' : ''}</p>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
      <CtaBand />
    </>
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
