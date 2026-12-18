import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { CLINIC, DOCTORS, PHOTOS } from '../lib/clinic'
import { CHAMBERS, DOCTOR_EXTRA, KIDS_AGES, PROBLEMS, PROBLEM_CATS, RED_FLAGS, SERVICES, SERVICE_CATS, L } from './content'
import { CtaBand, Crumbs, Disclaimer, Kicker, PageHero, Photo, ReviewNote, SectionHead, SIcon, UrgencyChip } from './kit'

const tel = CLINIC.phones[0].replace(/[^\d+]/g, '')

function Chips({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(([k, text]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
          className={`min-h-11 cursor-pointer rounded-full border px-4 text-[15px] font-semibold ${value === k ? 'border-brand bg-brand text-white' : 'border-line bg-card text-ink2 hover:border-brand'}`} style={{ font: 'inherit', fontWeight: 600 }}>
          {text}
        </button>
      ))}
    </div>
  )
}

function List({ items, icon = 'check', tone = 'text-link' }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
      {items.map((x) => <li key={x} className="flex items-start gap-2.5"><span className={`mt-0.5 flex-none ${tone}`}><SIcon name={icon} size={20} /></span><span>{x}</span></li>)}
    </ul>
  )
}

/* ---------- Services ---------- */
export function ServicesPage() {
  const { lang } = useLang()
  const [cat, setCat] = useState('all')
  const list = SERVICES.filter((s) => cat === 'all' || s.cat === cat)
  const opts = [['all', lang === 'bn' ? 'সব' : 'All'], ...Object.entries(SERVICE_CATS).map(([k, v]) => [k, L(v, lang)])]
  return (
    <>
      <PageHero crumbs={[[null, lang === 'bn' ? 'সেবা' : 'Services']]} kicker={lang === 'bn' ? 'আমাদের সেবা' : 'Our services'}
        title={lang === 'bn' ? 'দাঁতের সব চিকিৎসা, এক জায়গায়' : 'Every dental treatment, in one place'}
        sub={lang === 'bn' ? 'চেকআপ থেকে ইমপ্লান্ট ও জটিল সার্জারি — অভিজ্ঞ ওরাল ও ডেন্টাল সার্জনদের তত্ত্বাবধানে।' : 'From check-ups to implants and complex surgery — by experienced oral & dental surgeons.'} />
      <section className="bg-bg">
        <div className="s-wrap flex flex-col gap-7 pb-20 pt-10">
          <Chips options={opts} value={cat} onChange={setCat} label={lang === 'bn' ? 'সেবার ধরন' : 'Service type'} />
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-5">
            {list.map((s) => (
              <Link key={s.slug} to={`/services/${s.slug}`} className="s-card s-lift flex flex-col overflow-hidden text-ink no-underline">
                <div className="relative">
                  <Photo src={s.photo ? PHOTOS[s.photo] : null} alt="" className="aspect-[16/10]" rounded="rounded-none" />
                  <span className="absolute left-3 top-3 rounded-full bg-card px-2.5 py-0.5 text-[12.5px] font-semibold text-link">{L(SERVICE_CATS[s.cat], lang)}</span>
                </div>
                <div className="flex flex-1 flex-col gap-2.5 p-5">
                  <div className="flex items-center gap-3"><span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-brandl text-link"><SIcon name={s.icon} /></span><h2 className="m-0 text-xl leading-snug">{L(s.name, lang)}</h2></div>
                  <p className="m-0 text-[15px] text-ink2">{L(s.short, lang)}</p>
                  <span className="mt-auto flex items-center gap-1.5 pt-1 font-semibold text-link">{lang === 'bn' ? 'বিস্তারিত জানুন' : 'Learn more'}<SIcon name="arrow" size={16} /></span>
                </div>
              </Link>
            ))}
          </div>
          <div className="s-card flex flex-wrap items-center justify-between gap-4 bg-bg2 p-6">
            <p className="m-0 flex-[1_1_420px] text-base text-ink2">{lang === 'bn' ? 'কোন চিকিৎসা লাগবে বুঝতে পারছেন না? আগে চেকআপে আসুন — ডাক্তার দেখে লিখিত পরিকল্পনা ও খরচ জানিয়ে দেবেন।' : 'Not sure what you need? Start with a check-up — the dentist will give you a written plan and cost.'}</p>
            <Link to="/book" className="s-btn s-btn-primary">{lang === 'bn' ? 'চেকআপের সিরিয়াল নিন' : 'Book a check-up'}</Link>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  )
}

export function ServiceDetailPage() {
  const { slug } = useParams()
  const { lang } = useLang()
  const s = SERVICES.find((x) => x.slug === slug)
  if (!s) return <NotFoundPage />
  const related = SERVICES.filter((x) => x.slug !== s.slug && (x.cat === s.cat || ['crown-bridge', 'filling'].includes(x.slug))).slice(0, 3)
  return (
    <>
      <section className="border-b border-line bg-bg2">
        <div className="s-wrap flex flex-wrap items-center gap-10 py-12">
          <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-3.5">
            <Crumbs items={[['/services', lang === 'bn' ? 'সেবা' : 'Services'], [null, L(s.name, lang)]]} />
            <span className="self-start rounded-full border border-line bg-card px-3 py-1 text-[13px] font-semibold text-link">{L(SERVICE_CATS[s.cat], lang)}</span>
            <h1 className="m-0 text-[clamp(2rem,4.4vw,2.9rem)] leading-[1.2] text-ink">{L(s.name, lang)}</h1>
            <p className="m-0 text-lg text-ink2">{L(s.short, lang)}</p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/book" className="s-btn s-btn-primary">{lang === 'bn' ? 'এই চিকিৎসার সিরিয়াল নিন' : 'Book this treatment'}</Link>
              <a href={`tel:${tel}`} className="s-btn s-btn-ghost">{lang === 'bn' ? 'জানতে কল করুন' : 'Questions? Call us'}</a>
            </div>
          </div>
          <Photo src={s.photo ? PHOTOS[s.photo] : null} alt="" className="aspect-[4/3] min-w-0 flex-[1_1_400px]" eager />
        </div>
      </section>
      <section className="bg-bg">
        <div className="s-wrap flex flex-wrap items-start gap-10 pb-20 pt-14">
          <article className="flex min-w-0 flex-[999_1_600px] flex-col gap-10 text-[16.5px] text-ink">
            <ReviewNote />
            <div className="flex flex-col gap-3.5"><h2 className="m-0 text-[28px]">{lang === 'bn' ? 'কখন এই চিকিৎসা প্রয়োজন' : 'When is it needed?'}</h2><List items={L(s.when, lang)} /></div>
            <div className="flex flex-col gap-4">
              <h2 className="m-0 text-[28px]">{lang === 'bn' ? 'চিকিৎসার ধাপসমূহ' : 'What happens, step by step'}</h2>
              <ol className="m-0 flex list-none flex-col gap-4 p-0">
                {L(s.steps, lang).map(([t, d], i) => (
                  <li key={t} className="flex items-start gap-4">
                    <span className="font-en flex h-10 w-10 flex-none items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
                    <div><h3 className="m-0 mb-0.5 text-lg">{t}</h3><p className="m-0 text-[15.5px] text-ink2">{d}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="s-card flex flex-col gap-3 bg-bg2 p-6"><h2 className="m-0 text-2xl">{lang === 'bn' ? 'চিকিৎসার পরে যত্ন' : 'Aftercare'}</h2><List items={L(s.after, lang)} icon="shield" /></div>
            {s.faq && (
              <div className="flex flex-col gap-3">
                <h2 className="m-0 text-[28px]">{lang === 'bn' ? 'প্রশ্নোত্তর' : 'Common questions'}</h2>
                {L(s.faq, lang).map(([q, a]) => (
                  <details key={q} className="s-card px-5"><summary className="cursor-pointer py-4 font-semibold">{q}</summary><p className="m-0 mb-4 text-ink2">{a}</p></details>
                ))}
              </div>
            )}
            <Disclaimer />
          </article>
          <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4 lg:sticky lg:top-24">
            <div className="flex flex-col gap-3 rounded-3xl bg-navy p-6 text-white">
              <h2 className="m-0 text-[22px]">{lang === 'bn' ? 'সিরিয়াল নিন' : 'Book a visit'}</h2>
              <p className="m-0 text-[15px] text-navyink">{lang === 'bn' ? 'খালি সময় বেছে নিন, বুকিং নম্বর সঙ্গে সঙ্গে স্ক্রিনে পাবেন, ইমেইল দিলে ইমেইলেও যাবে। খরচ ও সিটিং সংখ্যা পরীক্ষার পর জানানো হবে।' : 'Pick a free time; your You get your booking number on screen at once, and by email if you add one. Cost and number of visits are given after the exam.'}</p>
              <Link to="/book" className="s-btn bg-white !text-navy">{lang === 'bn' ? 'অনলাইনে সিরিয়াল' : 'Book online'}</Link>
            </div>
            <div className="s-card flex items-center gap-3.5 p-5">
              <img src={`/${DOCTORS[0].photo}`} alt="" className="h-16 w-16 rounded-2xl object-cover" />
              <div><span className="text-[13px] text-ink2">{lang === 'bn' ? 'চিকিৎসা করেন' : 'Treated by'}</span><h3 className="font-en m-0 text-base text-ink">{DOCTORS[0].name}</h3><Link to="/doctors" className="s-link text-sm">{lang === 'bn' ? 'প্রোফাইল →' : 'Profile →'}</Link></div>
            </div>
            <div className="flex flex-col gap-2.5">
              <h2 className="m-0 text-lg text-ink">{lang === 'bn' ? 'সম্পর্কিত সেবা' : 'Related services'}</h2>
              {related.map((r) => (
                <Link key={r.slug} to={`/services/${r.slug}`} className="s-card s-lift flex items-center gap-3 px-3.5 py-3 font-semibold text-ink no-underline"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brandl text-link"><SIcon name={r.icon} size={20} /></span>{L(r.name, lang)}</Link>
              ))}
            </div>
          </aside>
        </div>
      </section>
      <CtaBand />
    </>
  )
}

/* ---------- Problems ---------- */
export function ProblemsPage() {
  const { lang } = useLang()
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return PROBLEMS.filter((p) => (cat === 'all' || p.cat === cat) && (!k || `${p.name.bn} ${p.name.en} ${p.short.bn} ${p.short.en}`.toLowerCase().includes(k)))
  }, [cat, q])
  const opts = [['all', lang === 'bn' ? 'সব' : 'All'], ...Object.entries(PROBLEM_CATS).map(([k, v]) => [k, L(v, lang)])]
  return (
    <>
      <PageHero crumbs={[[null, lang === 'bn' ? 'দাঁতের সমস্যা গাইড' : 'Dental problem guide']]} kicker={lang === 'bn' ? 'দাঁতের সমস্যা গাইড' : 'Dental problem guide'}
        title={lang === 'bn' ? 'দাঁতের সমস্যা ও করণীয়' : 'Find your problem, know what to do'}
        sub={lang === 'bn' ? 'প্রতিটি সমস্যার লক্ষণ, কারণ, ঘরে প্রাথমিক করণীয় এবং কখন দেরি না করে চিকিৎসকের কাছে যাবেন — সহজ ভাষায়।' : 'Symptoms, first aid at home, what to avoid and when to see a dentist — in plain words.'}>
        <form role="search" onSubmit={(e) => e.preventDefault()} className="mt-2 flex max-w-[640px] items-center gap-2.5 rounded-full border border-line bg-card py-1.5 pl-4 pr-1.5">
          <label htmlFor="pq" className="flex text-ink2"><SIcon name="search" size={20} /><span className="sr-only">{lang === 'bn' ? 'খুঁজুন' : 'Search'}</span></label>
          <input id="pq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === 'bn' ? 'যেমন: দাঁতে ব্যথা, মাড়ি দিয়ে রক্ত…' : 'e.g. toothache, bleeding gums…'}
            className="min-w-0 flex-1 border-0 bg-transparent py-2.5 text-base text-ink outline-none" style={{ font: 'inherit' }} />
        </form>
      </PageHero>
      <section className="bg-bg">
        <div className="s-wrap flex flex-col gap-6 pb-20 pt-10">
          <Chips options={opts} value={cat} onChange={setCat} label={lang === 'bn' ? 'ধরন' : 'Category'} />
          {list.length === 0 && <p className="m-0 text-ink2">{lang === 'bn' ? 'কিছু পাওয়া যায়নি। অন্যভাবে লিখে দেখুন, বা সরাসরি কল করুন।' : 'Nothing found. Try other words, or call us.'}</p>}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3 sm:grid-cols-[repeat(auto-fit,minmax(260px,1fr))] sm:gap-4">
            {list.map((p) => (
              <Link key={p.slug} to={`/problems/${p.slug}`} className="s-card s-lift flex flex-col gap-2.5 p-5 text-ink no-underline">
                <div className="flex items-start justify-between gap-2"><span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brandl text-link"><SIcon name={p.icon} /></span><UrgencyChip k={p.urg} /></div>
                <h2 className="m-0 text-[17px] leading-snug sm:text-[19px]">{L(p.name, lang)}</h2>
                <p className="m-0 hidden text-[14.5px] text-ink2 sm:block">{L(p.short, lang)}</p>
                <span className="mt-auto flex items-center gap-1.5 text-[14.5px] font-semibold text-link">{lang === 'bn' ? 'করণীয় জানুন' : 'What to do'}<SIcon name="arrow" size={16} /></span>
              </Link>
            ))}
          </div>
          <div className="flex items-start gap-3.5 rounded-2xl border border-bad/30 bg-badl p-5 text-ink">
            <span className="text-bad"><SIcon name="alert" /></span>
            <p className="m-0 text-[15.5px]"><strong>{lang === 'bn' ? 'এই গাইড ডাক্তারের বিকল্প নয়।' : 'This guide is not a substitute for a dentist.'}</strong> {lang === 'bn' ? 'মুখ ফোলার সাথে জ্বর, শ্বাস নিতে বা ঢোক গিলতে কষ্ট, বা রক্ত পড়া না থামলে দেরি না করে ডাক্তার দেখান বা হাসপাতালের জরুরি বিভাগে যান।' : 'With facial swelling and fever, trouble breathing or swallowing, or bleeding that will not stop, get care without delay or go to a hospital emergency department.'}</p>
          </div>
        </div>
      </section>
      <CtaBand />
    </>
  )
}

export function ProblemDetailPage() {
  const { slug } = useParams()
  const { lang } = useLang()
  const p = PROBLEMS.find((x) => x.slug === slug)
  if (!p) return <NotFoundPage />
  const treats = p.treat.map((t) => SERVICES.find((s) => s.slug === t)).filter(Boolean)
  const related = PROBLEMS.filter((x) => x.slug !== p.slug && x.cat === p.cat).slice(0, 4)
  const sections = [['sym', lang === 'bn' ? 'লক্ষণ' : 'Symptoms'], ['cause', lang === 'bn' ? 'কারণ' : 'Causes'], ['home', lang === 'bn' ? 'প্রাথমিক করণীয়' : 'At home'], ['dont', lang === 'bn' ? 'যা করবেন না' : 'Avoid'], ['urgent', lang === 'bn' ? 'যেসব লক্ষণে দেরি করবেন না' : 'When to come at once'], ['treat', lang === 'bn' ? 'চিকিৎসা' : 'Treatment']]
  return (
    <>
      <section className="border-b border-line bg-bg2">
        <div className="s-wrap flex flex-col gap-3.5 py-12">
          <Crumbs items={[['/problems', lang === 'bn' ? 'দাঁতের সমস্যা' : 'Dental problems'], [null, L(p.name, lang)]]} />
          <div className="flex items-center gap-3"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-link"><SIcon name={p.icon} size={28} /></span><UrgencyChip k={p.urg} /></div>
          <h1 className="m-0 text-[clamp(2rem,4.4vw,2.9rem)] leading-[1.2] text-ink">{L(p.name, lang)}</h1>
          <p className="m-0 max-w-[720px] text-lg text-ink2">{L(p.short, lang)}</p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/book" className="s-btn s-btn-primary">{lang === 'bn' ? 'চিকিৎসকের সিরিয়াল নিন' : 'Book a dentist'}</Link>
            <a href={`tel:${tel}`} className="s-btn s-btn-ghost">{lang === 'bn' ? 'কল করুন' : 'Call us'}</a>
          </div>
        </div>
      </section>
      <section className="bg-bg">
        <div className="s-wrap flex flex-wrap items-start gap-10 pb-20 pt-12">
          <nav aria-label={lang === 'bn' ? 'এই পেজে' : 'On this page'} className="hidden min-w-0 flex-[1_1_200px] flex-col gap-0.5 lg:sticky lg:top-24 lg:flex">
            <span className="mb-2 text-[15px] font-bold text-ink">{lang === 'bn' ? 'এই পেজে' : 'On this page'}</span>
            {sections.map(([id, t]) => <a key={id} href={`#${id}`} className="border-l-2 border-line py-1.5 pl-3 text-[15px] text-ink2 no-underline hover:border-brand hover:text-link">{t}</a>)}
          </nav>
          <article className="flex min-w-0 flex-[999_1_620px] flex-col gap-7 text-[16.5px] text-ink">
            <ReviewNote />
            <div id="sym" className="flex scroll-mt-24 flex-col gap-3"><h2 className="m-0 text-[28px]">{sections[0][1]}</h2><List items={L(p.sym, lang)} /></div>
            <div id="cause" className="flex scroll-mt-24 flex-col gap-3"><h2 className="m-0 text-[28px]">{sections[1][1]}</h2><List items={L(p.cause, lang)} icon="search" /></div>
            <div id="home" className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border border-ok/30 bg-okl p-6"><h2 className="m-0 text-[22px]">{lang === 'bn' ? 'ঘরে প্রাথমিক করণীয়' : 'At home (first aid)'}</h2><List items={L(p.home, lang)} tone="text-ok" /></div>
            <div id="dont" className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border border-bad/30 bg-badl p-6"><h2 className="m-0 text-[22px]">{sections[3][1]}</h2><List items={L(p.dont, lang)} icon="x" tone="text-bad" /></div>
            <div id="urgent" className="flex scroll-mt-24 flex-col gap-3 rounded-2xl bg-navy p-6 text-white">
              <h2 className="m-0 flex items-center gap-2.5 text-[22px] text-white"><span className="text-[#fdb022]"><SIcon name="alert" /></span>{sections[4][1]}</h2>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-navyink">{RED_FLAGS[lang].map((x) => <li key={x} className="flex gap-2.5"><span className="text-[#fdb022]"><SIcon name="alert" size={20} /></span>{x}</li>)}</ul>
              <a href={`tel:${tel}`} className="s-btn font-en self-start bg-white !text-navy">{CLINIC.phones[0]}</a>
            </div>
            <div id="treat" className="flex scroll-mt-24 flex-col gap-3.5">
              <h2 className="m-0 text-[28px]">{lang === 'bn' ? 'সম্ভাব্য চিকিৎসা' : 'Possible treatment'}</h2>
              <p className="m-0 text-ink2">{lang === 'bn' ? 'পরীক্ষার পর কারণ অনুযায়ী চিকিৎসক ঠিক করবেন। সাধারণত:' : 'The dentist decides after finding the cause — usually:'}</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
                {treats.map((s) => <Link key={s.slug} to={`/services/${s.slug}`} className="s-card s-lift flex flex-col gap-1.5 p-4 text-ink no-underline"><span className="text-link"><SIcon name={s.icon} /></span><strong>{L(s.name, lang)}</strong></Link>)}
              </div>
            </div>
            {related.length > 0 && (
              <div className="flex flex-col gap-2.5"><h2 className="m-0 text-xl">{lang === 'bn' ? 'সম্পর্কিত সমস্যা' : 'Related problems'}</h2>
                <div className="flex flex-wrap gap-2">{related.map((r) => <Link key={r.slug} to={`/problems/${r.slug}`} className="rounded-full border border-line bg-card px-3.5 py-2 text-[14.5px] text-ink no-underline hover:border-brand">{L(r.name, lang)}</Link>)}</div>
              </div>
            )}
            <Disclaimer />
          </article>
        </div>
      </section>
      <CtaBand />
    </>
  )
}

/* ---------- Doctors ---------- */
export function DoctorsPage() {
  const { lang } = useLang()
  return (
    <>
      <PageHero crumbs={[[null, lang === 'bn' ? 'ডাক্তার' : 'Doctors']]} kicker={lang === 'bn' ? 'আমাদের বিশেষজ্ঞ' : 'Our specialists'}
        title={lang === 'bn' ? 'অভিজ্ঞ ওরাল ও ডেন্টাল সার্জন' : 'Experienced oral & dental surgeons'}
        sub={lang === 'bn' ? 'ঢাকা মেডিকেল, ঢাকা ডেন্টাল কলেজ ও শহীদ সোহরাওয়ার্দী মেডিকেল কলেজে প্রশিক্ষিত চিকিৎসকেরা আপনার দাঁতের যত্ন নেন।' : 'Trained at Dhaka Medical College, Dhaka Dental College and Shaheed Suhrawardy Medical College.'} />
      <section className="bg-bg">
        <div className="s-wrap flex flex-col gap-7 pb-20 pt-12">
          {DOCTORS.map((d, n) => {
            const x = DOCTOR_EXTRA[d.id]
            return (
              <article key={d.id} className="s-card flex flex-wrap overflow-hidden rounded-[28px]">
                <div className={`flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-7 ${n === 0 ? 'bg-bg2' : 'bg-pinkl'}`}>
                  <Photo src={d.photo ? `/${d.photo}` : null} alt={d.name} className="aspect-[4/5] w-full" rounded="rounded-2xl" label={lang === 'bn' ? 'ছবি শিগগির' : 'Photo coming soon'} />
                  <div><span className="text-sm font-semibold text-link">{d.role} · Oral &amp; Dental Surgeon</span><h2 className="font-en m-0 mt-0.5 text-[26px] leading-tight text-ink">{d.name}</h2><span className="text-base text-ink2">{d.nameBn}</span></div>
                  <span className="self-start rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink"><strong>{lang === 'bn' ? 'অভিজ্ঞতা:' : 'Experience:'}</strong> {L(x.experience, lang)}</span>
                  <Link to="/book" className="s-btn s-btn-primary">{lang === 'bn' ? 'এই ডাক্তারের সিরিয়াল নিন' : 'Book with this doctor'}</Link>
                </div>
                <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-6 p-7 text-ink">
                  <div>
                    <h3 className="m-0 mb-3 text-[19px]">{lang === 'bn' ? 'পড়াশোনা ও প্রশিক্ষণ' : 'Education & training'}</h3>
                    <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                      {d.lines.filter((l) => !l.big && !l.c && !['Oral & Dental Surgeon', 'Chief Consultant', 'Dental Consultant'].includes(l.t)).map((l, i) => <li key={i} className="flex items-start gap-3"><span className="mt-2 h-2.5 w-2.5 flex-none rounded-full bg-brand" /><span className={`font-en text-[15.5px] ${l.b ? 'font-semibold' : ''}`}>{l.t}</span></li>)}
                    </ul>
                  </div>
                  <div><h3 className="m-0 mb-3 text-[19px]">{lang === 'bn' ? 'যেসব চিকিৎসা করেন' : 'Treatments'}</h3><div className="flex flex-wrap gap-2">{L(x.treats, lang).map((t) => <span key={t} className="rounded-full bg-brandl px-3 py-1.5 text-sm font-medium text-ink">{t}</span>)}</div></div>
                  <div>
                    <h3 className="m-0 mb-3 text-[19px]">{lang === 'bn' ? 'কোথায় বসেন' : 'Chambers'}</h3>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-3">
                      {CHAMBERS[d.id].map((c) => (
                        <div key={c.name} className={`flex flex-col gap-2 rounded-2xl border p-4 ${c.main ? 'border-brand bg-brandl' : 'border-line bg-card'}`}>
                          <div className="flex flex-wrap items-start justify-between gap-2"><h4 className="font-en m-0 text-base">{c.name}</h4>{c.main && <span className="rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">{lang === 'bn' ? 'মূল চেম্বার' : 'Main chamber'}</span>}</div>
                          <span className="flex gap-2 text-[14.5px] text-ink2"><span className="text-link"><SIcon name="pin" size={18} /></span>{L(c.addr, lang)}</span>
                          <span className="flex gap-2 text-[14.5px] text-ink2"><span className="text-link"><SIcon name="calendar" size={18} /></span>{L(c.days, lang)}</span>
                          <span className="flex gap-2 text-[14.5px] text-ink2"><span className="text-link"><SIcon name="clock" size={18} /></span>{L(c.time, lang)}{c.role ? ` · ${c.role}` : ''}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      <CtaBand />
    </>
  )
}

/* ---------- Kids ---------- */
export function KidsPage() {
  const { lang } = useLang()
  const visit = lang === 'bn' ? [['পরিচয় ও খেলা', 'চেয়ার, আলো আর যন্ত্রের সাথে খেলার ছলে পরিচয় — ভয় কাটানোর জন্য।'], ['আলতো পরীক্ষা', 'দাঁত গোনা, পোকা আছে কিনা দেখা — কোনো ব্যথা ছাড়া।'], ['অভিভাবকের সাথে কথা', 'ব্রাশের নিয়ম, খাবার ও পরের চেকআপের তারিখ।']] : [['Meet & play', 'A playful introduction to the chair, light and tools.'], ['Gentle check', 'Counting teeth and looking for decay — no pain.'], ['Talk with parents', 'Brushing, diet and the next check-up date.']]
  const care = lang === 'bn' ? [['shield', 'নিয়মিত চেকআপ', '৬ মাসে একবার'], ['sparkle', 'ফ্লোরাইড', 'দাঁত মজবুত রাখতে'], ['filling', 'শিশুর ফিলিং', 'দুধদাঁতের পোকায়'], ['tooth', 'দুধদাঁত তোলা', 'প্রয়োজন হলে, আলতোভাবে']] : [['shield', 'Regular check-ups', 'Every 6 months'], ['sparkle', 'Fluoride', 'For stronger teeth'], ['filling', 'Children’s fillings', 'For decay in baby teeth'], ['tooth', 'Baby tooth removal', 'Gently, when needed']]
  return (
    <>
      <section className="border-b border-pinkline bg-pinkl">
        <div className="s-wrap flex flex-wrap items-center gap-10 py-12">
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5">
            <Crumbs items={[[null, lang === 'bn' ? 'শিশুদের যত্ন' : 'Kids']]} />
            <Kicker pink>{lang === 'bn' ? 'কিডস কর্নার' : 'Kids corner'}</Kicker>
            <h1 className="m-0 text-[clamp(2rem,4.4vw,2.9rem)] leading-[1.2] text-ink">{lang === 'bn' ? 'ছোট্ট দাঁত, বড় যত্ন' : 'Little teeth, big care'}</h1>
            <p className="m-0 text-lg text-ink2">{lang === 'bn' ? 'শিশুর প্রথম দাঁত থেকেই সঠিক যত্ন সারাজীবনের সুন্দর হাসির ভিত্তি। আমরা খেলার ছলে, ভয় না দেখিয়ে চিকিৎসা করি।' : 'Good care from the very first tooth builds a lifetime of healthy smiles. We keep visits playful and fear-free.'}</p>
            <Link to="/book" className="s-btn s-btn-primary self-start">{lang === 'bn' ? 'শিশুর চেকআপের সিরিয়াল' : 'Book a child’s check-up'}</Link>
          </div>
          <div className="grid min-w-0 flex-[1_1_400px] grid-cols-2 gap-4">
            <Photo src={PHOTOS.kidsDentist} alt="" className="aspect-[3/4]" eager />
            <div className="pt-9"><Photo src={PHOTOS.brushing} alt="" className="aspect-[3/4]" eager /></div>
          </div>
        </div>
      </section>
      <section className="bg-bg">
        <div className="s-wrap flex flex-col gap-7 py-20">
          <SectionHead kicker={lang === 'bn' ? 'শিশুর বৃদ্ধির ধাপ' : 'Care by age'} title={lang === 'bn' ? 'বয়স অনুযায়ী দাঁতের যত্ন' : 'What to do at each age'} />
          <ol className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 p-0">
            {KIDS_AGES[lang].map(([a, t, d]) => (
              <li key={a} className="flex flex-col gap-2 rounded-3xl border border-pinkline bg-card p-5">
                <span className="self-start rounded-full bg-pink px-3 py-1 text-sm font-bold text-white">{a}</span>
                <h3 className="m-0 text-[19px] text-ink">{t}</h3><p className="m-0 text-[15px] text-ink2">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      <section className="bg-bg2">
        <div className="s-wrap flex flex-wrap items-center gap-12 py-20">
          <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
            <SectionHead center={false} kicker={lang === 'bn' ? 'প্রথম ভিজিট' : 'First visit'} title={lang === 'bn' ? 'শিশুর প্রথম ভিজিট কেমন হয়' : 'What the first visit is like'} />
            <ol className="m-0 flex list-none flex-col gap-4 p-0">
              {visit.map(([t, d], i) => <li key={t} className="flex items-start gap-3.5"><span className="font-en flex h-10 w-10 flex-none items-center justify-center rounded-full bg-pinkl font-bold text-pink">{i + 1}</span><div><h3 className="m-0 text-[17px] text-ink">{t}</h3><p className="m-0 text-[15px] text-ink2">{d}</p></div></li>)}
            </ol>
          </div>
          <div className="grid min-w-0 flex-[1_1_420px] grid-cols-2 gap-3.5">
            {care.map(([i, t, d]) => <div key={t} className="s-card s-lift flex flex-col gap-1.5 p-5"><span className="text-pink"><SIcon name={i} /></span><strong className="text-[17px] text-ink">{t}</strong><span className="text-[14.5px] text-ink2">{d}</span></div>)}
          </div>
        </div>
      </section>
      <section className="bg-bg">
        <div className="s-wrap py-16">
          <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-pinkline bg-pinkl p-7">
            <div className="min-w-0 flex-[1_1_460px]"><h2 className="m-0 mb-1 text-2xl text-ink">{lang === 'bn' ? 'শিশুর দাঁতে আঘাত লাগলে?' : 'Did your child injure a tooth?'}</h2><p className="m-0 text-ink2">{lang === 'bn' ? 'ভেঙে যাওয়া বা পড়ে যাওয়া দাঁত দুধে রেখে দেরি না করে চলে আসুন বা কল করুন।' : 'Keep a broken or knocked-out tooth in milk and come in or call without delay.'}</p></div>
            <a href={`tel:${tel}`} className="s-btn bg-pink !text-white">{lang === 'bn' ? 'এখনই কল করুন' : 'Call now'}</a>
          </div>
        </div>
      </section>
      <CtaBand title={lang === 'bn' ? 'শিশুর হাসি সুরক্ষিত রাখুন' : 'Protect your child’s smile'} sub={lang === 'bn' ? '৬ মাসে একবার চেকআপ — অনলাইনে সিরিয়াল নিন।' : 'A check-up every 6 months — book online.'} />
    </>
  )
}

/* ---------- Contact ---------- */
export function ContactPage() {
  const { lang } = useLang()
  const wa = (text) => `https://wa.me/8801927873271?text=${encodeURIComponent(text)}`
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const info = [
    ['pin', lang === 'bn' ? 'ঠিকানা' : 'Address', lang === 'bn' ? CLINIC.addressBn : CLINIC.address],
    ['phone', lang === 'bn' ? 'ফোন' : 'Phone', CLINIC.phones.map((p) => <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`} className="font-en block text-ink no-underline">{p}</a>)],
    ['wa', lang === 'bn' ? 'হোয়াটসঅ্যাপ' : 'WhatsApp', <a key="w" href={wa('')} target="_blank" rel="noreferrer" className="font-en text-ink no-underline">+88 01927-873271</a>],
    ['doc', lang === 'bn' ? 'ইমেইল' : 'Email', <a key="e" href={`mailto:${CLINIC.email}`} className="font-en break-all text-ink no-underline">{CLINIC.email}</a>],
    ['clock', lang === 'bn' ? 'সময়' : 'Hours', lang === 'bn' ? 'শনি–বৃহস্পতি: সকাল ১০টা–দুপুর ১টা, বিকাল ৫.৩০–রাত ১০টা · শুক্রবার বন্ধ' : 'Sat–Thu: 10am–1pm, 5:30–10pm · Friday closed'],
  ]
  return (
    <>
      <PageHero crumbs={[[null, lang === 'bn' ? 'যোগাযোগ' : 'Contact']]} kicker={lang === 'bn' ? 'যোগাযোগ' : 'Contact'} title={lang === 'bn' ? 'যোগাযোগ করুন' : 'We’re here to help'}
        sub={lang === 'bn' ? 'কল, হোয়াটসঅ্যাপ বা মেসেজ — যেভাবে সুবিধা। জরুরি হলে সরাসরি কল করুন।' : 'Call, WhatsApp or message us — whatever suits you. For emergencies, please call.'} />
      <section className="bg-bg">
        <div className="s-wrap flex flex-wrap items-start gap-7 pb-20 pt-12">
          <div className="flex min-w-0 flex-[1_1_360px] flex-col">
            {info.map(([i, t, d]) => (
              <div key={t} className="flex items-start gap-3.5 border-b border-line py-3.5">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-brandl text-link"><SIcon name={i} /></span>
                <div className="min-w-0"><span className="text-[15px] font-semibold text-ink2">{t}</span><div className="text-base text-ink">{d}</div></div>
              </div>
            ))}
          </div>
          <form className="s-card flex min-w-0 flex-[1.3_1_440px] flex-col gap-3.5 bg-bg2 p-7" onSubmit={(e) => { e.preventDefault(); window.open(wa(`${name ? name + ': ' : ''}${msg}`), '_blank', 'noopener') }}>
            <h2 className="m-0 text-2xl text-ink">{lang === 'bn' ? 'মেসেজ পাঠান' : 'Send a message'}</h2>
            <p className="m-0 text-[15px] text-ink2">{lang === 'bn' ? 'মেসেজটি হোয়াটসঅ্যাপে ক্লিনিকের কাছে যাবে।' : 'Your message opens in WhatsApp to the clinic.'}</p>
            <label className="flex flex-col gap-1.5 font-semibold text-ink">{lang === 'bn' ? 'নাম' : 'Name'}<input className="s-input" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="flex flex-col gap-1.5 font-semibold text-ink">{lang === 'bn' ? 'আপনার প্রশ্ন' : 'Your question'}<textarea className="s-input" rows={5} required value={msg} onChange={(e) => setMsg(e.target.value)} /></label>
            <button type="submit" className="s-btn s-btn-primary text-base">{lang === 'bn' ? 'হোয়াটসঅ্যাপে পাঠান' : 'Send on WhatsApp'}</button>
          </form>
          <div className="relative min-h-[380px] w-full overflow-hidden rounded-3xl border border-line">
            <iframe title={lang === 'bn' ? 'ক্লিনিকের ম্যাপ' : 'Clinic map'} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
              src={`https://www.google.com/maps?q=${encodeURIComponent(CLINIC.mapQuery)}&output=embed`} className="absolute inset-0 h-full w-full border-0" />
          </div>
        </div>
      </section>
    </>
  )
}

/* ---------- 404 ---------- */
export function NotFoundPage() {
  const { lang } = useLang()
  return (
    <section className="flex min-h-[60vh] items-center bg-bg2">
      <div className="mx-auto flex max-w-[720px] flex-col items-center gap-4 px-6 py-24 text-center">
        <span className="flex h-24 w-24 items-center justify-center rounded-[28px] border border-line bg-card text-link"><SIcon name="tooth" size={52} /></span>
        <span className="font-en text-[56px] font-bold leading-none text-link">404</span>
        <h1 className="m-0 text-[32px] text-ink">{lang === 'bn' ? 'এই পেজটি খুঁজে পাওয়া যায়নি' : 'Page not found'}</h1>
        <p className="m-0 text-[17px] text-ink2">{lang === 'bn' ? 'লিংকটি হয়তো বদলে গেছে বা ভুল টাইপ হয়েছে।' : 'The link may have changed or been mistyped.'}</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <Link to="/" className="s-btn s-btn-primary">{lang === 'bn' ? 'হোমে ফিরুন' : 'Go home'}</Link>
          <Link to="/book" className="s-btn s-btn-ghost">{lang === 'bn' ? 'সিরিয়াল নিন' : 'Book'}</Link>
          <Link to="/problems" className="s-btn s-btn-ghost">{lang === 'bn' ? 'দাঁতের সমস্যা গাইড' : 'Problem guide'}</Link>
        </div>
      </div>
    </section>
  )
}
