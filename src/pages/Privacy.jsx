import { useLang } from '../lib/i18n'
import { CLINIC } from '../lib/clinic'
import { Sparkle } from '../components/Illustrations'

// Plain-language privacy notice for patients. Keep it in step with what the site really does.
const BN = [
  ['আমরা কী তথ্য নিই', [
    'অনলাইন বুকিংয়ে: রোগীর নাম, মোবাইল নম্বর, বয়স, ঠিকানা, আর চাইলে ইমেইল ও সমস্যার কথা।',
    'চিকিৎসার সময়: রোগের ইতিহাস, প্রেসক্রিপশন, পরীক্ষার রিপোর্ট, চিকিৎসার খরচ ও জমা টাকার হিসাব।',
    'ডাক্তার চাইলে রোগীর কথা রেকর্ড করেন, যাতে মূল সমস্যাগুলো লিখে রাখা যায় (নিচে দেখুন)।',
  ]],
  ['কেন নিই', [
    'শুধু আপনার চিকিৎসা, অ্যাপয়েন্টমেন্ট, রিমাইন্ডার আর হিসাবের জন্য। বিজ্ঞাপন বা বিক্রির জন্য কখনো না।',
  ]],
  ['কে দেখতে পারেন', [
    'ক্লিনিকের ডাক্তার ও স্টাফ, নিজেদের লগইন দিয়ে। কে কোন রেকর্ড বদলালেন, তার হিসাব রাখা হয়।',
    'রিসেপশন প্রেসক্রিপশন দেখতে পারেন, কিন্তু বদলাতে পারেন না।',
    '"আজকের সিরিয়াল" পেজ আর ওয়েটিং রুমের TV-তে শুধু নাম, মোবাইলের শেষ ৩ অঙ্ক আর সময় দেখায়। বয়স, ঠিকানা বা পুরো নম্বর কখনো না।',
    'আপনার প্রেসক্রিপশন ও রিপোর্ট খোলে শুধু আপনার কার্ডের QR লিংক আর মোবাইলের শেষ ৪ অঙ্ক দিয়ে। কার্ড হারালে ক্লিনিককে বলুন, পুরোনো QR বন্ধ করে নতুন দেওয়া হবে।',
  ]],
  ['কোথায় রাখা হয়', [
    'তথ্য রাখা হয় Supabase-এর সুরক্ষিত সার্ভারে (সিঙ্গাপুর)। ওয়েবসাইট চলে Netlify-তে।',
    'পরীক্ষার রিপোর্টের ফাইল গোপন জায়গায় থাকে; দেখার লিংক এক ঘণ্টা পর নিজে থেকে বন্ধ হয়ে যায়।',
    'রোগীর কথার রেকর্ডিং Google-এর Gemini AI দিয়ে একবার পড়ানো হয় মূল সমস্যা বের করতে, তারপর কোথাও রাখা হয় না।',
  ]],
  ['ফোন ও ব্রাউজার', [
    'ফোনে নোটিফিকেশন যায় শুধু আপনি চালু করলে। ব্রাউজারের সেটিংস থেকে যেকোনো সময় বন্ধ করতে পারেন।',
    'আপনার ফোন বা কম্পিউটারে শুধু ভাষা, থিম, আর আপনার বুকিং নম্বর মনে রাখা হয়। কোনো বিজ্ঞাপন বা ট্র্যাকিং নেই।',
  ]],
  ['আপনার অধিকার', [
    'নিজের তথ্য দেখতে, ভুল ঠিক করতে, বা মুছে ফেলতে বলতে পারেন। চিকিৎসার রেকর্ড আইন বা চিকিৎসার প্রয়োজনে কিছুদিন রাখতে হতে পারে; তখন আমরা কারণ জানাব।',
  ]],
]
const EN = [
  ['What we collect', [
    'When you book: patient name, mobile number, age, address, and optionally email and a note.',
    'During care: medical history, prescriptions, test reports, treatment costs and payments.',
    'The doctor may record the conversation so the main problems can be written down (see below).',
  ]],
  ['Why', ['Only for your care, appointments, reminders and accounts. Never for advertising or sale.']],
  ['Who can see it', [
    'The clinic’s doctor and staff, each with their own login. Changes to records are logged.',
    'Reception can read prescriptions but cannot change them.',
    'The public queue page and waiting-room TV show only the name, last 3 digits of the mobile and the time.',
    'Your prescriptions and reports open only with your card’s QR link plus the last 4 digits of your mobile. If you lose the card, tell the clinic and the old QR will be replaced.',
  ]],
  ['Where it is kept', [
    'Data is stored on Supabase servers (Singapore); the website runs on Netlify.',
    'Report files are private; viewing links expire after an hour.',
    'Voice recordings are sent once to Google’s Gemini AI to list the main problems, and are not stored.',
  ]],
  ['Your phone and browser', [
    'Phone notifications only if you turn them on; you can turn them off any time in your browser settings.',
    'Your device remembers only your language, theme and booking numbers. No ads or tracking.',
  ]],
  ['Your rights', ['You can ask to see, correct or delete your information. Some medical records may need to be kept for your care or by law; we will tell you why.']],
]

export default function Privacy() {
  const { lang } = useLang()
  const bn = lang === 'bn'
  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap">
          <span className="kicker"><Sparkle size={14} color="#ff4fa3" /> {CLINIC.name}</span>
          <h1>{bn ? 'গোপনীয়তা নীতি' : 'Privacy policy'}</h1>
          <p className="muted">{bn ? 'আপনার তথ্য আমরা কীভাবে রাখি ও ব্যবহার করি, সহজ ভাষায়।' : 'How we keep and use your information, in plain words.'}</p>
        </div>
      </div>
      <div className="wrap section-sm privacy">
        {(bn ? BN : EN).map(([h, items]) => (
          <section key={h}>
            <h2>{h}</h2>
            <ul>{items.map((x) => <li key={x}>{x}</li>)}</ul>
          </section>
        ))}
        <p className="muted">{bn ? 'প্রশ্ন বা অনুরোধ থাকলে যোগাযোগ করুন' : 'Questions or requests'}: <a href={`tel:${CLINIC.phones[0].replace(/[^\d+]/g, '')}`}>{CLINIC.phones[0]}</a> · <a href={`mailto:${CLINIC.email}`}>{CLINIC.email}</a></p>
      </div>
    </div>
  )
}
