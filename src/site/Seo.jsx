import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { PROBLEMS, SERVICES } from './content'

const SITE_URL = 'https://drrayhansdental.e-trust.online'
const BRAND = "Dr. Rayhan's Dental"

const PAGES = {
  '/': { bn: ['মতিঝিলে দাঁতের চিকিৎসা — ইমপ্লান্ট, রুট ক্যানাল, ব্রেস', 'মতিঝিল, ঢাকার Dr. Rayhan\'s Dental: অভিজ্ঞ ওরাল ও ডেন্টাল সার্জনের হাতে ইমপ্লান্ট, রুট ক্যানাল, ব্রেস, শিশুদের দাঁতের চিকিৎসা। অনলাইনে সিরিয়াল নিন।'],
         en: ['Dental clinic in Motijheel, Dhaka — implants, root canal, braces', "Dr. Rayhan's Dental, Motijheel, Dhaka: implants, root canal, braces, children's dentistry and oral surgery. Book online."] },
  '/services': { bn: ['দাঁতের সব চিকিৎসা ও সেবা', 'চেকআপ, স্কেলিং, রুট ক্যানাল, ইমপ্লান্ট, ব্রেস, ফিলিং, ক্যাপ ও দাঁত সাদা করা — মতিঝিলে এক ছাদের নিচে।'], en: ['All dental treatments', 'Check-ups, scaling, root canal, implants, braces, fillings, crowns and whitening in Motijheel.'] },
  '/problems': { bn: ['দাঁতের সমস্যা ও করণীয়', 'দাঁতে ব্যথা, পোকা, শিরশির, মাড়ি দিয়ে রক্ত — লক্ষণ, ঘরে প্রাথমিক করণীয় ও কখন ডাক্তার দেখাবেন।'], en: ['Dental problems and what to do', 'Toothache, cavities, sensitivity, bleeding gums — signs, first aid at home and when to see a dentist.'] },
  '/doctors': { bn: ['আমাদের ডাক্তার ও চেম্বার', 'ডা. মো. জাভেদ রায়হান ও ডা. ইনসানা আমিনা — পড়াশোনা, যেসব চিকিৎসা করেন ও কোথায় বসেন।'], en: ['Our dentists and chambers', 'Dr. Md. Javed Rayhan and Dr. Insana Amina — training, treatments and chamber times.'] },
  '/kids': { bn: ['শিশুদের দাঁতের যত্ন', 'শিশুর প্রথম দাঁত থেকে নিয়মিত চেকআপ — ভয় না দেখিয়ে শিশুদের দাঁতের চিকিৎসা।'], en: ["Children's dental care", 'Gentle, fear-free dental care for children from the first tooth.'] },
  '/contact': { bn: ['যোগাযোগ ও ঠিকানা', 'মতিঝিল, ঢাকা-১০০০ · ফোন +88 01927-873271 · সাক্ষাতের সময় ও ম্যাপ।'], en: ['Contact and location', 'Motijheel, Dhaka-1000 · Phone +88 01927-873271 · hours and map.'] },
  '/queue': { bn: ['আজকের সিরিয়াল', 'আজ কার সিরিয়াল কত নম্বর, এখন কে চেম্বারে, আর আপনার আগে কতজন।'], en: ["Today's queue", 'See today\'s serial list, who is in the chamber and how many are ahead of you.'] },
  '/book': { bn: ['অনলাইনে সিরিয়াল নিন', 'তারিখ ও সময় বেছে নিন — একটি সময়ে একজন রোগী।'], en: ['Book an appointment online', 'Pick a date and time — one patient per slot.'] },
  '/portal': { bn: ['প্রেসক্রিপশন ও রিপোর্ট', 'আপনার সব প্রেসক্রিপশন ও টেস্ট রিপোর্ট এক জায়গায়।'], en: ['Prescriptions & reports', 'All your prescriptions and test reports in one place.'] },
  '/my-booking': { bn: ['আমার বুকিং', 'বুকিং নম্বর ও মোবাইল নম্বর দিয়ে সময় বদলান বা বাতিল করুন।'], en: ['My booking', 'Change the time or cancel with your booking number and mobile.'] },
  '/privacy': { bn: ['গোপনীয়তা নীতি', 'আপনার তথ্য আমরা কীভাবে রাখি ও ব্যবহার করি।'], en: ['Privacy policy', 'How we keep and use your information.'] },
  '/stories': { bn: ['চিকিৎসার আগে ও পরে', 'ক্রাউন, স্কেলিং, ব্রেস, ইমপ্লান্ট ও দাঁত সাদা করার আগে-পরে।'], en: ['Before and after treatment', 'Before-and-after for crowns, scaling, braces, implants and whitening.'] },
}

function setMeta(attr, key, content) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`)
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.setAttribute('content', content)
}
function setCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]')
  if (!el) { el = document.createElement('link'); el.rel = 'canonical'; document.head.appendChild(el) }
  el.href = href
}

function metaFor(path, lang) {
  const [, a, b] = path.split('/')
  if (a === 'p') return PAGES['/portal'][lang]
  if (a === 'services' && b) {
    const s = SERVICES.find((x) => x.slug === b)
    if (s) return [`${s.name[lang]} — ${lang === 'bn' ? 'মতিঝিল, ঢাকা' : 'Motijheel, Dhaka'}`, s.short[lang]]
  }
  if (a === 'problems' && b) {
    const p = PROBLEMS.find((x) => x.slug === b)
    if (p) return [`${p.name[lang]} — ${lang === 'bn' ? 'কারণ ও করণীয়' : 'causes and what to do'}`, p.short?.[lang] || PAGES['/problems'][lang][1]]
  }
  const page = PAGES[`/${a || ''}`.replace(/\/$/, '') || '/'] || PAGES[path]
  return page ? page[lang] : null
}

// Per-page title, description, canonical and share tags. Unknown paths keep the defaults.
export default function Seo() {
  const { pathname } = useLocation()
  const { lang } = useLang()
  useEffect(() => {
    const m = metaFor(pathname, lang) || PAGES['/'][lang]
    const title = pathname === '/' ? `${BRAND} | ${m[0]}` : `${m[0]} | ${BRAND}`
    document.title = title
    setMeta('name', 'description', m[1])
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', m[1])
    setMeta('property', 'og:url', SITE_URL + pathname)
    setCanonical(SITE_URL + pathname)
  }, [pathname, lang])
  return null
}
