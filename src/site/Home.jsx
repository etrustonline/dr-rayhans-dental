import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Swiper, SwiperSlide } from 'swiper/react'
import { A11y, Autoplay, Keyboard, Navigation, Pagination } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/pagination'
import { useLang } from '../lib/i18n'
import { CLINIC, DOCTORS, PHOTOS } from '../lib/clinic'
import { db } from '../lib/db'
import { BeforeAfter } from '../components/ui'
import { CtaBand, Kicker, Photo, SectionHead, SIcon } from './kit'
import { HOME_FAQ, PROBLEMS, SERVICES, L } from './content'

const ToothScene = lazy(() => import('../components/ToothScene'))

// Realistic 3D teeth render (AI video). The still is the video's first frame, so near the
// end the video fades out onto it and restarts underneath: the loop has no visible jump.
// Visitors who ask for less motion, or for data saving, see the still only.
function HeroTeeth({ lang }) {
  const ref = useRef(null)
  const [fade, setFade] = useState(false)
  const [play, setPlay] = useState(false)
  useEffect(() => {
    const saveData = navigator.connection?.saveData
    if (reduceMotion() || saveData) return
    // Start loading after the page itself has loaded, so the video never slows the first view.
    const start = () => setPlay(true)
    if (document.readyState === 'complete') { const t = setTimeout(start, 300); return () => clearTimeout(t) }
    window.addEventListener('load', start, { once: true })
    return () => window.removeEventListener('load', start)
  }, [])
  const onTime = () => {
    const v = ref.current
    if (v && v.duration && v.currentTime > v.duration - 0.7 && !fade) setFade(true)
  }
  const onEnded = () => {
    const v = ref.current
    if (!v) return
    v.currentTime = 0
    v.play().catch(() => {})
    requestAnimationFrame(() => setFade(false))
  }
  const alt = lang === 'bn' ? 'দাঁত ও মাড়ির 3D মডেল' : '3D model of teeth and gums'
  return (
    <div className="s-photo relative aspect-[5/4] overflow-hidden rounded-[28px] bg-[#f3f4f6]">
      <img src={PHOTOS.teeth3d} alt={alt} className="absolute inset-0 h-full w-full object-cover object-[60%_50%]" fetchPriority="high" />
      {play && (
        <video ref={ref} src={PHOTOS.teeth3dVideo} poster={PHOTOS.teeth3d} muted playsInline autoPlay preload="auto" aria-hidden="true"
          onTimeUpdate={onTime} onEnded={onEnded}
          className={`absolute inset-0 h-full w-full object-cover object-[60%_50%] transition-opacity duration-700 ${fade ? 'opacity-0' : 'opacity-100'}`} />
      )}
    </div>
  )
}

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Hero() {
  const { lang } = useLang()
  const slides = [
    { k: { bn: 'মতিঝিল, ঢাকা · আধুনিক ডেন্টাল কেয়ার', en: 'Motijheel, Dhaka · Modern dental care' }, a: { bn: 'সুন্দর হাসির জন্য', en: 'Specialist dental care' }, b: { bn: 'বিশেষজ্ঞ দন্ত চিকিৎসা', en: 'for a beautiful smile' }, s: { bn: 'ইমপ্লান্ট, অর্থোডন্টিক্স, রুট ক্যানাল, শিশুদের দাঁতের চিকিৎসা ও ওরাল সার্জারি — অভিজ্ঞ ওরাল ও ডেন্টাল সার্জনদের হাতে।', en: 'Implants, orthodontics, root canal, children’s dentistry and oral surgery — by experienced oral & dental surgeons.' }, media: 'teeth' },
    { k: { bn: 'ঝকঝকে, জীবাণুমুক্ত চেম্বার', en: 'Spotless, sterile clinic' }, a: { bn: 'আধুনিক যন্ত্রে', en: 'Modern equipment,' }, b: { bn: 'আরামদায়ক চিকিৎসা', en: 'comfortable care' }, s: { bn: 'প্রতিটি রোগীর জন্য জীবাণুমুক্ত যন্ত্র, আরামদায়ক পরিবেশ আর ধাপে ধাপে বুঝিয়ে চিকিৎসা।', en: 'Sterile instruments for every patient, a calm room and every step explained.' }, media: PHOTOS.instruments },
    { k: { bn: 'কিডস কর্নার', en: 'Kids corner' }, a: { bn: 'ছোট্ট দাঁতের', en: 'Little teeth,' }, b: { bn: 'বড় যত্ন', en: 'big care' }, s: { bn: 'খেলার ছলে, ভয় না দেখিয়ে শিশুদের দাঁতের চিকিৎসা — যাতে ডেন্টিস্টের কাছে আসতে শিশুর ভালো লাগে।', en: 'Playful, fear-free care so children enjoy visiting the dentist.' }, media: PHOTOS.kidsChair },
  ]
  const motion = !reduceMotion()
  return (
    <section className="s-hero" style={{ background: 'linear-gradient(180deg, var(--bg2) 0%, var(--bg) 100%)' }}>
      <div className="s-wrap pb-10 pt-10 md:pt-14">
        <Swiper modules={[Pagination, Autoplay, A11y, Keyboard, Navigation]} slidesPerView={1} spaceBetween={40} loop
          autoplay={motion ? { delay: 6500, disableOnInteraction: false, pauseOnMouseEnter: true } : false}
          speed={motion ? 650 : 0} keyboard={{ enabled: true }} pagination={{ clickable: true }}
          navigation={{ prevEl: '.s-hero-prev', nextEl: '.s-hero-next' }}
          a11y={{ prevSlideMessage: lang === 'bn' ? 'আগের স্লাইড' : 'Previous slide', nextSlideMessage: lang === 'bn' ? 'পরের স্লাইড' : 'Next slide' }}>
          {slides.map((s, i) => (
            <SwiperSlide key={i}>
              <div className="flex flex-wrap items-center gap-10">
                <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
                  <span className="flex items-center gap-2 self-start rounded-full border border-line bg-card px-3.5 py-1.5 text-sm font-semibold text-link"><SIcon name="pin" size={16} />{L(s.k, lang)}</span>
                  {i === 0 ? (
                    <h1 className="m-0 text-[clamp(2.1rem,5vw,3.5rem)] font-bold leading-[1.15] text-ink">{L(s.a, lang)}<br /><span className="text-link">{L(s.b, lang)}</span></h1>
                  ) : (
                    <p className="m-0 text-[clamp(2.1rem,5vw,3.5rem)] font-bold leading-[1.15] text-ink">{L(s.a, lang)}<br /><span className="text-link">{L(s.b, lang)}</span></p>
                  )}
                  <p className="m-0 max-w-[540px] text-lg text-ink2">{L(s.s, lang)}</p>
                  <div className="flex flex-wrap gap-3">
                    <Link to="/book" className="s-btn s-btn-primary !min-h-[52px] text-[17px]"><SIcon name="calendar" size={20} />{lang === 'bn' ? 'অনলাইনে সিরিয়াল নিন' : 'Book online'}</Link>
                    <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`} className="s-btn s-btn-ghost !min-h-[52px] text-[17px]"><SIcon name="phone" size={20} />{lang === 'bn' ? 'কল করুন' : 'Call us'}</a>
                  </div>
                </div>
                <div className="min-w-0 flex-[1_1_400px]">
                  {s.media === 'teeth' ? (
                    <HeroTeeth lang={lang} />
                  ) : s.media === 'tooth' ? (
                    <div className="s-photo relative aspect-[5/4] overflow-hidden rounded-[28px]">
                      <Suspense fallback={<img src={PHOTOS.tooth3d} alt="" className="absolute inset-0 h-full w-full object-cover" />}><ToothScene className="absolute inset-0 h-full w-full" /></Suspense>
                    </div>
                  ) : (
                    <Photo src={s.media} alt="" className="aspect-[5/4] w-full" rounded="rounded-[28px]" eager={i === 0} />
                  )}
                </div>
              </div>
            </SwiperSlide>
          ))}
        </Swiper>
        <div className="-mt-[34px] hidden justify-end gap-2 md:flex">
          <button type="button" className="s-hero-prev flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-ink" aria-label={lang === 'bn' ? 'আগের স্লাইড' : 'Previous slide'}><SIcon name="left" /></button>
          <button type="button" className="s-hero-next flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-card text-ink" aria-label={lang === 'bn' ? 'পরের স্লাইড' : 'Next slide'}><SIcon name="right" /></button>
        </div>
      </div>
    </section>
  )
}

function Perks() {
  const { lang } = useLang()
  const items = [['calendar', 'অনলাইন সিরিয়াল', 'Online booking'], ['doc', 'ডিজিটাল প্রেসক্রিপশন', 'Digital prescriptions'], ['shield', 'জীবাণুমুক্ত যন্ত্রপাতি', 'Sterile instruments'], ['kid', 'শিশুবান্ধব পরিবেশ', 'Child-friendly']]
  return (
    <section aria-label={lang === 'bn' ? 'আমাদের সুবিধা' : 'Why patients choose us'} className="border-y border-line bg-bg">
      <div className="s-wrap grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-4 py-5 text-[15px]">
        {items.map(([i, bn, en]) => <div key={i} className="flex items-center gap-3 font-semibold text-ink"><span className="text-link"><SIcon name={i} /></span>{lang === 'bn' ? bn : en}</div>)}
      </div>
    </section>
  )
}

function ProblemPicker() {
  const { lang } = useLang()
  const pick = ['toothache', 'cavity', 'sensitivity', 'bleeding-gums', 'bad-breath', 'gum-abscess', 'broken-tooth', 'kids-cavity'].map((s) => PROBLEMS.find((p) => p.slug === s))
  return (
    <section className="bg-bg">
      <div className="s-wrap flex flex-col gap-8 py-20">
        <SectionHead kicker={lang === 'bn' ? 'দাঁতের সমস্যা গাইড' : 'Dental problem guide'} title={lang === 'bn' ? 'দাঁতের কোন সমস্যায় ভুগছেন?' : 'What’s bothering you?'} sub={lang === 'bn' ? 'আপনার সমস্যাটি বেছে নিন — লক্ষণ, ঘরে প্রাথমিক করণীয় এবং কখন চিকিৎসকের কাছে যাবেন, সব এক জায়গায়।' : 'Pick a problem — symptoms, first aid at home and when to see a dentist.'} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3 sm:grid-cols-[repeat(auto-fit,minmax(250px,1fr))] sm:gap-4">
          {pick.map((p) => (
            <Link key={p.slug} to={`/problems/${p.slug}`} className="s-card s-lift flex flex-col items-start gap-3 p-4 text-ink no-underline sm:flex-row sm:items-center sm:gap-3.5 sm:p-5">
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-brandl text-link"><SIcon name={p.icon} /></span>
              <span className="text-base font-semibold leading-snug sm:text-[17px]">{L(p.name, lang)}</span>
            </Link>
          ))}
        </div>
        <Link to="/problems" className="s-link flex items-center gap-2 self-center py-2">{lang === 'bn' ? 'সব সমস্যার তালিকা' : 'See all problems'}<SIcon name="arrow" size={18} /></Link>
      </div>
    </section>
  )
}

function Services() {
  const { lang } = useLang()
  return (
    <section id="services" className="bg-bg2">
      <div className="s-wrap flex flex-col gap-8 py-20">
        <SectionHead kicker={lang === 'bn' ? 'আমাদের সেবা' : 'Our services'} title={lang === 'bn' ? 'এক ছাদের নিচে দাঁতের সব চিকিৎসা' : 'Complete dental care under one roof'} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,215px),1fr))] gap-4">
          {SERVICES.map((s) => (
            <Link key={s.slug} to={`/services/${s.slug}`} className="s-card s-lift flex flex-col gap-2.5 p-6 text-ink no-underline">
              <span className="flex h-[52px] w-[52px] items-center justify-center rounded-2xl bg-brandl text-link"><SIcon name={s.icon} size={26} /></span>
              <span className="text-lg font-semibold leading-snug">{L(s.name, lang)}</span>
              <span className="text-[14.5px] leading-relaxed text-ink2">{L(s.short, lang)}</span>
              <span className="mt-auto flex items-center gap-1.5 pt-1 text-sm font-semibold text-link">{lang === 'bn' ? 'বিস্তারিত' : 'Details'}<SIcon name="arrow" size={16} /></span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}

function Why() {
  const { lang } = useLang()
  const items = [
    ['shield', ['জীবাণুমুক্ত যন্ত্রপাতি', 'প্রতিটি রোগীর জন্য জীবাণুমুক্ত যন্ত্র ও একবার ব্যবহারযোগ্য সামগ্রী।'], ['Sterile instruments', 'Sterilised tools and single-use supplies for every patient.']],
    ['users', ['বিশেষজ্ঞ সার্জন', 'ঢাকা মেডিকেল ও ঢাকা ডেন্টাল কলেজে প্রশিক্ষিত ওরাল ও ডেন্টাল সার্জন।'], ['Specialist surgeons', 'Oral & dental surgeons trained at Dhaka Medical and Dhaka Dental College.']],
    ['calendar', ['অপেক্ষার ঝামেলা নেই', 'অনলাইনে নির্দিষ্ট সময় বুক করুন — একটি স্লটে একজন রোগী।'], ['Less waiting', 'Book an exact time online — one patient per slot.']],
    ['doc', ['ডিজিটাল প্রেসক্রিপশন', 'পেশেন্ট আইডিতে সব প্রেসক্রিপশন সংরক্ষিত থাকে — PDF বা হোয়াটসঅ্যাপে পাবেন।'], ['Digital prescriptions', 'All prescriptions on your patient ID, as PDF or on WhatsApp.']],
  ]
  return (
    <section className="bg-bg">
      <div className="s-wrap flex flex-wrap items-center gap-12 py-20">
        <Photo src={PHOTOS.exam} alt={lang === 'bn' ? 'চিকিৎসক রোগীর দাঁত পরীক্ষা করছেন' : 'A dentist examining a patient'} className="aspect-[4/3] min-w-0 flex-[1_1_420px]" />
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-6">
          <SectionHead center={false} kicker={lang === 'bn' ? 'কেন আমাদের বেছে নেবেন' : 'Why us'} title={lang === 'bn' ? 'নিরাপদ, আধুনিক ও যত্নশীল চিকিৎসা' : 'Safe, modern and caring'} />
          <div className="flex flex-col gap-5">
            {items.map(([i, bn, en]) => {
              const [t, d] = lang === 'bn' ? bn : en
              return (
                <div key={i} className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-line bg-card text-link"><SIcon name={i} /></span>
                  <div><h3 className="m-0 mb-0.5 text-[17px] text-ink">{t}</h3><p className="m-0 text-[15px] text-ink2">{d}</p></div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

function Doctors() {
  const { lang } = useLang()
  return (
    <section id="doctors" className="bg-bg2">
      <div className="s-wrap flex flex-col gap-8 py-20">
        <SectionHead kicker={lang === 'bn' ? 'আমাদের বিশেষজ্ঞ' : 'Our specialists'} title={lang === 'bn' ? 'অভিজ্ঞ ওরাল ও ডেন্টাল সার্জন' : 'Experienced oral & dental surgeons'} />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-6">
          {DOCTORS.map((d) => (
            <div key={d.id} className="s-card s-lift flex flex-wrap items-center gap-5 p-6">
              <Photo src={d.photo ? `/${d.photo}` : null} alt={d.name} className="h-[184px] w-[150px] flex-none" rounded="rounded-2xl" label={lang === 'bn' ? 'ছবি শিগগির' : 'Photo coming soon'} />
              <div className="flex min-w-0 flex-[1_1_200px] flex-col gap-1.5">
                <span className="text-sm font-semibold text-link">{d.role}</span>
                <h3 className="font-en m-0 text-[22px] leading-tight text-ink">{d.name}</h3>
                <p className="font-en m-0 text-[14.5px] text-ink2">{d.short}</p>
                <Link to="/doctors" className="s-link py-1.5 text-sm">{lang === 'bn' ? 'প্রোফাইল ও চেম্বার →' : 'Profile & chambers →'}</Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Kids() {
  const { lang } = useLang()
  const tips = lang === 'bn' ? ['দিনে ২ বার ব্রাশ', 'মিষ্টি কম, পানি বেশি', '৬ মাসে ১ বার চেকআপ', 'গর্ত হলে দেরি নয়'] : ['Brush twice a day', 'Less sugar, more water', 'Check-up every 6 months', 'Don’t wait on cavities']
  return (
    <section className="bg-pinkl">
      <div className="s-wrap flex flex-wrap items-center gap-12 py-20">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-4">
          <Kicker pink>{lang === 'bn' ? 'কিডস কর্নার' : 'Kids corner'}</Kicker>
          <h2 className="m-0 text-[clamp(1.65rem,3.2vw,2.4rem)] leading-tight text-ink">{lang === 'bn' ? 'ছোট্ট দাঁত, বড় যত্ন' : 'Little teeth, big care'}</h2>
          <p className="m-0 text-[17px] text-ink2">{lang === 'bn' ? 'শিশুদের প্রথম দাঁত ওঠা থেকেই নিয়মিত চেকআপ দরকার। আমরা খেলার ছলে, ভয় না দেখিয়ে চিকিৎসা করি।' : 'Children need check-ups from their very first tooth. We make visits playful and fear-free.'}</p>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-3">
            {tips.map((t) => <div key={t} className="flex items-center gap-2.5 rounded-2xl border border-pinkline bg-card px-3.5 py-3 font-semibold text-ink"><span className="text-pink"><SIcon name="check" size={20} /></span>{t}</div>)}
          </div>
          <Link to="/kids" className="self-start py-2 font-semibold text-pink no-underline">{lang === 'bn' ? 'শিশুদের যত্নের পুরো গাইড →' : 'Full children’s care guide →'}</Link>
        </div>
        <div className="grid min-w-0 flex-[1_1_420px] grid-cols-2 gap-4">
          <Photo src={PHOTOS.kidsDentist} alt={lang === 'bn' ? 'ডাক্তারের চেয়ারে হাসিমুখ শিশু' : 'A smiling child in the dental chair'} className="aspect-[3/4]" />
          <div className="pt-10"><Photo src={PHOTOS.brushing} alt={lang === 'bn' ? 'মা ও শিশু দাঁত ব্রাশ করছে' : 'Mother and child brushing teeth'} className="aspect-[3/4]" /></div>
        </div>
      </div>
    </section>
  )
}

function Stories() {
  const { lang } = useLang()
  const [items, setItems] = useState(null)
  useEffect(() => { db.listStories().then((s) => setItems((s || []).slice(0, 3))).catch(() => setItems([])) }, [])
  return (
    <section className="bg-bg">
      <div className="s-wrap flex flex-col gap-8 py-20">
        <SectionHead kicker={lang === 'bn' ? 'বিফোর · আফটার' : 'Before · after'} title={lang === 'bn' ? 'চিকিৎসার আগে ও পরে' : 'Smile transformations'} sub={lang === 'bn' ? 'শুধু আমাদের রোগীদের আসল ছবি, তাঁদের অনুমতি নিয়ে প্রকাশিত।' : 'Only our own patients’ real photos, shared with their permission.'} />
        {items && items.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,320px),1fr))] gap-5">
            {items.map((s) => (
              <Link key={s.id} to={`/stories/${s.id}`} className="s-card s-lift overflow-hidden text-ink no-underline">
                <BeforeAfter before={s.before_url} after={s.after_url} alt={s.title} />
                <div className="p-4"><h3 className="m-0 text-[17px]">{lang === 'bn' ? s.title_bn || s.title : s.title}</h3></div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="s-card flex flex-col items-center gap-2 p-10 text-center">
            <span className="text-link"><SIcon name="sparkle" size={32} /></span>
            <p className="m-0 text-ink2">{lang === 'bn' ? 'আসল রোগীদের বিফোর-আফটার শিগগির যোগ হবে।' : 'Real patient before-and-after cases are coming soon.'}</p>
          </div>
        )}
        <Link to="/stories" className="s-link self-center py-2">{lang === 'bn' ? 'সব কেস দেখুন →' : 'See all stories →'}</Link>
      </div>
    </section>
  )
}

function Emergency() {
  const { lang } = useLang()
  return (
    <section aria-label={lang === 'bn' ? 'জরুরি অবস্থা' : 'Emergencies'} className="bg-bg">
      <div className="s-wrap pb-20">
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-bad/30 bg-badl p-7">
          <div className="flex min-w-0 flex-[1_1_480px] items-start gap-4">
            <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-card text-bad"><SIcon name="alert" /></span>
            <div>
              <h2 className="m-0 mb-1 text-[22px] text-ink">{lang === 'bn' ? 'যেসব ক্ষেত্রে দেরি করবেন না' : 'Come in without delay if…'}</h2>
              <p className="m-0 text-[15.5px] text-ink2">{lang === 'bn' ? 'মুখ বা চোয়াল ফুলে যায় ও জ্বর থাকে, দুর্ঘটনায় দাঁত পড়ে বা ভেঙে যায়, বা রক্ত পড়া না থামে। শ্বাস নিতে বা ঢোক গিলতে কষ্ট হলে সরাসরি হাসপাতালের জরুরি বিভাগে যান।' : 'Your face or jaw is swollen with fever, a tooth is knocked out or broken, or bleeding will not stop. If breathing or swallowing is difficult, go straight to a hospital emergency department.'}</p>
            </div>
          </div>
          <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`} className="s-btn !bg-[#c0392b] hover:!bg-[#a5301f] !text-white"><SIcon name="phone" size={20} />{lang === 'bn' ? 'এখনই কল করুন' : 'Call now'}</a>
        </div>
      </div>
    </section>
  )
}

function Faq() {
  const { lang } = useLang()
  const [open, setOpen] = useState(0)
  return (
    <section className="bg-bg2">
      <div className="mx-auto flex max-w-[860px] flex-col gap-7 px-6 py-20">
        <SectionHead kicker={lang === 'bn' ? 'প্রশ্নোত্তর' : 'FAQ'} title={lang === 'bn' ? 'সচরাচর জিজ্ঞাসা' : 'Good to know'} />
        <div className="flex flex-col gap-3">
          {HOME_FAQ[lang].map(([q, a], i) => (
            <div key={i} className="s-card">
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}
                className="flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-5 py-4 text-left text-[17px] font-semibold text-ink" style={{ font: 'inherit', fontWeight: 600 }}>
                {q}<span className="text-link"><SIcon name={open === i ? 'minus' : 'plus'} /></span>
              </button>
              {open === i && <p className="m-0 px-5 pb-5 text-[15.5px] text-ink2">{a}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Visit() {
  const { lang } = useLang()
  return (
    <section id="contact" className="bg-bg">
      <div className="s-wrap grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] gap-6 py-20">
        <div className="s-card flex flex-col gap-4 bg-bg2 p-7">
          <h2 className="m-0 text-2xl text-ink">{lang === 'bn' ? 'সাক্ষাতের সময়' : 'Opening hours'}</h2>
          <div className="flex flex-col gap-2.5 text-base">
            <div className="flex justify-between gap-3 border-b border-line pb-2.5"><span className="text-ink2">{lang === 'bn' ? 'শনি – বৃহস্পতিবার' : 'Saturday – Thursday'}</span><span className="text-right font-semibold text-ink">{lang === 'bn' ? <>সকাল ১০টা – দুপুর ১টা<br />বিকাল ৫.৩০ – রাত ১০টা</> : <>10am – 1pm<br />5:30pm – 10pm</>}</span></div>
            <div className="flex justify-between gap-3"><span className="text-ink2">{lang === 'bn' ? 'শুক্রবার' : 'Friday'}</span><span className="font-semibold text-ink">{lang === 'bn' ? 'বন্ধ (বিশেষ বিবেচনায়)' : 'Closed (by arrangement)'}</span></div>
          </div>
          <div className="mt-1 flex flex-col gap-2.5 text-[15.5px] text-ink2">
            <span className="flex gap-2.5"><span className="text-link"><SIcon name="pin" /></span>{lang === 'bn' ? CLINIC.addressBn : CLINIC.address}</span>
            <span className="font-en flex gap-2.5"><span className="text-link"><SIcon name="phone" /></span>{CLINIC.phones.join(' · ')}</span>
          </div>
          <Link to="/contact" className="s-link">{lang === 'bn' ? 'সব যোগাযোগের তথ্য →' : 'All contact details →'}</Link>
        </div>
        <div className="relative min-h-[320px] overflow-hidden rounded-3xl border border-line">
          <iframe title={lang === 'bn' ? 'ক্লিনিকের ম্যাপ' : 'Clinic map'} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
            src={`https://www.google.com/maps?q=${encodeURIComponent(CLINIC.mapQuery)}&output=embed`} className="absolute inset-0 h-full w-full border-0" />
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <>
      <Hero />
      <Perks />
      <ProblemPicker />
      <Services />
      <Why />
      <Doctors />
      <Kids />
      <Stories />
      <Emergency />
      <Faq />
      <Visit />
      <CtaBand />
    </>
  )
}
