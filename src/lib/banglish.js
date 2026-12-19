// Banglish → Bangla for the clinic. Avro converts letter by letter, so English words typed in English
// spelling ("medicine", "time") come out wrong ("মেদিচিনে", "তিমে"). Common clinic words and phrases are
// looked up here first; everything else goes through Avro.
import Avro from '../vendor/avro-phonetic'

// Longest phrases first. Keys are lower-case.
const PHRASES = [
  ['taim tu taim', 'সময়মতো'], ['time tu time', 'সময়মতো'],
  ['time to time', 'সময়মতো'], ['on time', 'সময়মতো'], ['as soon as possible', 'যত দ্রুত সম্ভব'], ['if needed', 'প্রয়োজনে'],
  ['if necessary', 'প্রয়োজনে'], ['follow up', 'ফলো-আপ'], ['follow-up', 'ফলো-আপ'], ['after meal', 'খাবারের পরে'], ['before meal', 'খাবারের আগে'],
  ['after food', 'খাবারের পরে'], ['before food', 'খাবারের আগে'], ['empty stomach', 'খালি পেটে'], ['warm water', 'কুসুম গরম পানি'],
  ['salt water', 'লবণ পানি'], ['ice cream', 'আইসক্রিম'], ['cold drinks', 'ঠান্ডা পানীয়'], ['cold drink', 'ঠান্ডা পানীয়'], ['soft food', 'নরম খাবার'],
  ['root canal', 'রুট ক্যানাল'], ['x ray', 'এক্স-রে'], ['x-ray', 'এক্স-রে'], ['tooth brush', 'টুথব্রাশ'], ['tooth paste', 'টুথপেস্ট'],
  ['dental floss', 'ডেন্টাল ফ্লস'], ['next visit', 'পরের ভিজিট'], ['blood pressure', 'রক্তচাপ'], ['blood sugar', 'ব্লাড সুগার'],
  ['one day', 'এক দিন'], ['two days', 'দুই দিন'], ['three days', 'তিন দিন'], ['one week', 'এক সপ্তাহ'], ['two weeks', 'দুই সপ্তাহ'],
  ['every day', 'প্রতিদিন'], ['twice daily', 'দিনে দুইবার'], ['two times', 'দুইবার'], ['three times', 'তিনবার'], ['side effect', 'পার্শ্বপ্রতিক্রিয়া'],
]
const WORDS = {
  medicine: 'ওষুধ', medicines: 'ওষুধ', medisin: 'ওষুধ', medicin: 'ওষুধ', time: 'সময়', taim: 'সময়', times: 'বার', regularly: 'নিয়মিত', regular: 'নিয়মিত',
  daily: 'প্রতিদিন', tablet: 'ট্যাবলেট', tablets: 'ট্যাবলেট', tab: 'ট্যাবলেট', capsule: 'ক্যাপসুল', capsules: 'ক্যাপসুল',
  syrup: 'সিরাপ', gel: 'জেল', ointment: 'মলম', cream: 'ক্রিম', drop: 'ড্রপ', drops: 'ড্রপ', injection: 'ইনজেকশন', antibiotic: 'অ্যান্টিবায়োটিক',
  antibiotics: 'অ্যান্টিবায়োটিক', painkiller: 'ব্যথানাশক', dose: 'ডোজ', course: 'কোর্স', complete: 'সম্পূর্ণ', full: 'পুরো',
  doctor: 'ডাক্তার', dentist: 'ডেন্টিস্ট', clinic: 'ক্লিনিক', chamber: 'চেম্বার', patient: 'রোগী', visit: 'ভিজিট', appointment: 'অ্যাপয়েন্টমেন্ট',
  serial: 'সিরিয়াল', report: 'রিপোর্ট', test: 'টেস্ট', prescription: 'প্রেসক্রিপশন', emergency: 'জরুরি', call: 'কল', phone: 'ফোন',
  brush: 'ব্রাশ', brushing: 'ব্রাশ', toothbrush: 'টুথব্রাশ', paste: 'পেস্ট', toothpaste: 'টুথপেস্ট', floss: 'ফ্লস', mouthwash: 'মাউথওয়াশ',
  gargle: 'গার্গল', ice: 'বরফ', cold: 'ঠান্ডা', hot: 'গরম', warm: 'কুসুম গরম', water: 'পানি', salt: 'লবণ', sugar: 'চিনি', sweet: 'মিষ্টি',
  sweets: 'মিষ্টি', chocolate: 'চকলেট', tea: 'চা', coffee: 'কফি', smoking: 'ধূমপান', smoke: 'ধূমপান', betel: 'পান', food: 'খাবার', meal: 'খাবার',
  soft: 'নরম', hard: 'শক্ত', liquid: 'তরল', chew: 'চিবানো', chewing: 'চিবানো', side: 'পাশ', left: 'বাঁ', right: 'ডান', upper: 'উপরের', lower: 'নিচের',
  front: 'সামনের', back: 'পেছনের', tooth: 'দাঁত', teeth: 'দাঁত', gum: 'মাড়ি', gums: 'মাড়ি', jaw: 'চোয়াল', mouth: 'মুখ', tongue: 'জিহ্বা',
  pain: 'ব্যথা', swelling: 'ফোলা', bleeding: 'রক্ত পড়া', blood: 'রক্ত', sensitivity: 'শিরশির', infection: 'ইনফেকশন', fever: 'জ্বর',
  filling: 'ফিলিং', scaling: 'স্কেলিং', polishing: 'পলিশিং', crown: 'ক্যাপ', bridge: 'ব্রিজ', implant: 'ইমপ্লান্ট', braces: 'ব্রেস',
  extraction: 'দাঁত তোলা', surgery: 'সার্জারি', stitch: 'সেলাই', stitches: 'সেলাই', denture: 'নকল দাঁত', xray: 'এক্স-রে', rct: 'রুট ক্যানাল',
  morning: 'সকাল', noon: 'দুপুর', afternoon: 'বিকাল', evening: 'সন্ধ্যা', night: 'রাত', day: 'দিন', days: 'দিন', week: 'সপ্তাহ', weeks: 'সপ্তাহ',
  month: 'মাস', months: 'মাস', hour: 'ঘণ্টা', hours: 'ঘণ্টা', minute: 'মিনিট', minutes: 'মিনিট', today: 'আজ', tomorrow: 'আগামীকাল',
  after: 'পরে', before: 'আগে', next: 'পরের', every: 'প্রতি', only: 'শুধু', avoid: 'এড়িয়ে চলুন', use: 'ব্যবহার', stop: 'বন্ধ', continue: 'চালিয়ে যান',
  ok: 'ঠিক আছে', please: 'অনুগ্রহ করে', diabetes: 'ডায়াবেটিস', pressure: 'প্রেশার', allergy: 'অ্যালার্জি', pregnant: 'গর্ভবতী', pregnancy: 'গর্ভাবস্থা',
}

// Common Banglish spellings Avro gets wrong (Banglish → Bangla).
const BANGLISH = {
  betha: 'ব্যথা', batha: 'ব্যথা', bettha: 'ব্যথা', bytha: 'ব্যথা', dat: 'দাঁত', daat: 'দাঁত', dant: 'দাঁত', dater: 'দাঁতের', daater: 'দাঁতের',
  nicher: 'নিচের', niche: 'নিচে', nich: 'নিচ', uporer: 'উপরের', chole: 'চলে', cholbe: 'চলবে', shesh: 'শেষ', sesh: 'শেষ', o: 'ও',
  kulkuchi: 'কুলকুচি', mari: 'মাড়ি', maari: 'মাড়ি', marir: 'মাড়ির', fola: 'ফোলা', phola: 'ফোলা', fula: 'ফোলা', shirshir: 'শিরশির', sirsir: 'শিরশির',
  thanda: 'ঠান্ডা', tanda: 'ঠান্ডা', jonno: 'জন্য', jonne: 'জন্য', bhalo: 'ভালো', valo: 'ভালো', pora: 'পড়া', pore: 'পরে', porbe: 'পড়বে',
  bolben: 'বলবেন', jabe: 'যাবে', jaben: 'যাবেন', shomoy: 'সময়', somoy: 'সময়', prottek: 'প্রত্যেক', protek: 'প্রত্যেক', pet: 'পেট', pete: 'পেটে',
  char: 'চার', paach: 'পাঁচ', pach: 'পাঁচ', chay: 'ছয়', choy: 'ছয়', saat: 'সাত', sat: 'সাত', aat: 'আট', noy: 'নয়', dosh: 'দশ',
  khaben: 'খাবেন', korben: 'করবেন', asben: 'আসবেন', ashben: 'আসবেন', dekhaben: 'দেখাবেন', rakhben: 'রাখবেন', nben: 'নেবেন', niben: 'নেবেন',
  chababen: 'চিবাবেন', chiban: 'চিবান', ghumanor: 'ঘুমানোর', ghumate: 'ঘুমাতে', kosto: 'কষ্ট', koshto: 'কষ্ট', jaygay: 'জায়গায়', jayga: 'জায়গা',
  // test reports
  tola: 'তোলা', tulte: 'তুলতে', tulbo: 'তুলব', control: 'নিয়ন্ত্রণ', kontrol: 'নিয়ন্ত্রণ', niyontron: 'নিয়ন্ত্রণ', beshi: 'বেশি', besi: 'বেশি',
  kom: 'কম', kam: 'কম', shabhabik: 'স্বাভাবিক', sabhabik: 'স্বাভাবিক', swabhabik: 'স্বাভাবিক', normal: 'স্বাভাবিক', thik: 'ঠিক', achhe: 'আছে', ache: 'আছে',
  dekhechi: 'দেখেছি', dekhlam: 'দেখলাম', lagbe: 'লাগবে', lagbena: 'লাগবে না', abar: 'আবার', korte: 'করতে', korbo: 'করব', hobe: 'হবে', hoyeche: 'হয়েছে',
  hb: 'হিমোগ্লোবিন', platelet: 'প্লেটলেট', gora: 'গোড়া', gorai: 'গোড়ায়', kalo: 'কালো', dag: 'দাগ',
}
const NUM_CLASSIFIER = /(\d+)\s*(ta|ti|টা|টি)(?![A-Za-z])/gi

const BN_DIGIT = '০১২৩৪৫৬৭৮৯'
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const PHRASE_RE = new RegExp(`(?<![A-Za-z])(${PHRASES.map(([k]) => esc(k).replace(/ /g, '\\s+')).join('|')})(?![A-Za-z])`, 'gi')
const PHRASE_MAP = Object.fromEntries(PHRASES.map(([k, v]) => [k.replace(/\s+/g, ' '), v]))

// Converts Banglish to Bangla: phrases and known words from the lists above, the rest with Avro.
export function banglishToBangla(text = '') {
  text = String(text).replace(NUM_CLASSIFIER, (_, n, c) => `${n}${/i|টি/i.test(c) ? 'টি' : 'টা'}`)
  // Mark phrases so Avro leaves them alone.
  const parts = []
  let last = 0
  for (const m of text.matchAll(PHRASE_RE)) {
    parts.push({ raw: text.slice(last, m.index) })
    parts.push({ bn: PHRASE_MAP[m[0].toLowerCase().replace(/\s+/g, ' ')] })
    last = m.index + m[0].length
  }
  parts.push({ raw: text.slice(last) })
  return parts.map((p) => (p.bn !== undefined ? p.bn : p.raw.replace(/[A-Za-z][A-Za-z'-]*|[^A-Za-z]+/g, (tok) => {
    if (!/[A-Za-z]/.test(tok)) return Avro.parse(tok).replace(/\d/g, (d) => BN_DIGIT[d])
    const lc = tok.toLowerCase()
    const w = WORDS[lc] ?? BANGLISH[lc]
    return w !== undefined ? w : Avro.parse(tok)
  }))).join('')
}

export const hasLatin = (s) => /[A-Za-z]/.test(s || '')
