// Static clinic information, taken from the clinic's prescription pad.
export const CLINIC = {
  name: "Dr. Rayhan's Dental",
  taglineBn: 'সেবা নিন, সুস্থ থাকুন',
  taglineEn: 'Get care, stay healthy',
  address: '3rd Floor, Baitul Mamur Jame Masjid Market, Motijheel, AGB Colony, Dhaka-1000',
  addressBn: '৩য় তলা, বায়তুল মামুর জামে মসজিদ মার্কেট, মতিঝিল, এজিবি কলোনি, ঢাকা-১০০০',
  phones: ['+88 01927-873271', '+88 01521-204280'],
  email: 'drrayhansdental11121@gmail.com',
  mapQuery: 'Baitul Mamur Jame Masjid, AGB Colony, Motijheel, Dhaka',
}

export const DOCTORS = [
  {
    id: 'rayhan',
    name: 'Dr. Md. Javed Rayhan',
    nameBn: 'ডা. মো. জাভেদ রায়হান',
    photo: 'dr-rayhan.jpg',
    lines: [
      { t: 'BDS (BDC, DU)' },
      { t: 'Advanced Trained on Dental Implant' },
      { t: 'Advanced Trained on Fixed Orthodontics' },
      { t: 'P.G.T (Oral & Maxillofacial Surgery)' },
      { t: 'Dhaka Medical College & Hospital', b: true },
      { t: 'Oral & Dental Surgeon' },
      { t: 'Chief Consultant', b: true },
      { t: 'SB Specialized Hospital & Diagnostic Center', c: true },
      { t: 'Dental Consultant', b: true },
      { t: "Dr. Rayhan's Dental", c: true, big: true },
    ],
    short: 'BDS (DU) · Implant & Orthodontics · Oral & Maxillofacial Surgery (PGT, DMCH)',
    role: 'Chief Consultant',
  },
  {
    id: 'amina',
    name: 'Dr. Insana Amina',
    nameBn: 'ডা. ইনসানা আমিনা',
    photo: null,
    lines: [
      { t: 'MPH (NSU), BDS (DU)' },
      { t: 'P.G.T (Oral & Maxillofacial Surgery)' },
      { t: 'Shaheed Suhrawardy Medical College', b: true },
      { t: 'P.G.T (Conservative & Endodontics Dentistry)' },
      { t: 'Dhaka Dental College', b: true },
      { t: 'Oral & Dental Surgeon' },
      { t: 'Dental Consultant', b: true },
      { t: "Dr. Rayhan's Dental", c: true, big: true },
    ],
    short: 'MPH (NSU), BDS (DU) · Conservative & Endodontics (PGT, DDC)',
    role: 'Dental Consultant',
  },
]

export const PAD_HOURS = {
  title: 'সাক্ষাতের সময়',
  lines: [
    'শনি থেকে বৃহস্পতিবার সকাল ১০টা-দুপুর ১টা',
    '(অ্যাপয়েন্টমেন্ট সাপেক্ষে)',
    'বিকাল ৫.৩০টা-রাত ১০.০০টা',
    '(শুক্রবার বিশেষ বিবেচনায়)',
  ],
}

export const PAD_WARNING =
  'দাঁত ভালো রাখতে চাইলে ৬ মাসে একবার অবশ্যই দন্ত বিশেষজ্ঞ দিয়ে দাঁতের চেকআপ এবং স্কেলিং করান। শিশুদের দাঁতে গর্ত হলে অবহেলা না করে অবশ্যই দন্ত বিশেষজ্ঞের পরামর্শ নিন। দাঁত এবং মুখের রোগ থেকে ওরাল ক্যান্সার হয়।'

export const SERVICES = [
  { key: 'checkup', icon: 'checkup' },
  { key: 'scaling', icon: 'sparkle' },
  { key: 'rct', icon: 'root' },
  { key: 'implant', icon: 'implant' },
  { key: 'ortho', icon: 'braces' },
  { key: 'kids', icon: 'kid' },
  { key: 'surgery', icon: 'surgery' },
  { key: 'filling', icon: 'filling' },
  { key: 'crown', icon: 'crown' },
  { key: 'whitening', icon: 'whiten' },
]

// Names only, for the doctor's quick-pick. The doctor always writes dose and duration.
export const COMMON_MEDICINES = [
  'Cap. Amoxicillin 500 mg',
  'Tab. Amoxicillin + Clavulanic Acid 625 mg',
  'Tab. Metronidazole 400 mg',
  'Tab. Cefuroxime 500 mg',
  'Tab. Azithromycin 500 mg',
  'Tab. Ketorolac 10 mg',
  'Tab. Naproxen 500 mg',
  'Tab. Aceclofenac 100 mg',
  'Tab. Paracetamol 500 mg',
  'Cap. Omeprazole 20 mg',
  'Cap. Esomeprazole 20 mg',
  'Chlorhexidine 0.2% Mouthwash',
  'Povidone-Iodine Gargle',
  'Triamcinolone Oral Paste',
  'Desensitizing Toothpaste',
  'Tab. Vitamin B-Complex',
]

export const DOSE_PRESETS = ['1+0+1', '1+1+1', '0+0+1', '1+0+0', '1+1+1+1', 'প্রয়োজনে']
export const TIMING_PRESETS = ['খাবারের পরে', 'খাবারের আগে', 'ঘুমানোর আগে', 'কুলি করবেন']
export const DURATION_PRESETS = ['৩ দিন', '৫ দিন', '৭ দিন', '১০ দিন', '১ মাস', 'চলবে']

export const SERVICE_LABELS = {
  checkup: 'Check-up', scaling: 'Scaling & Polishing', rct: 'Root Canal', implant: 'Implant', ortho: 'Orthodontics',
  kids: 'Kids', surgery: 'Oral Surgery', filling: 'Filling', crown: 'Crown & Bridge', whitening: 'Whitening',
}

// Site photos: AI-generated (ImagineArt) until the clinic's own photos arrive.
// photo-map.json is rewritten at build time to point at self-hosted copies in /img.
import PHOTO_MAP from './photo-map.json'
const OLD_BASE = 'https://dsuxyzvmxnxtxajfzusb.supabase.co/storage/v1/object/public/media/site/'
export const PHOTOS = {
  ...PHOTO_MAP,
  // older names, still used by a few pages
  kidsDentist: PHOTO_MAP.kidsChair,
  brushing: PHOTO_MAP.brushingHome,
  clinicRoom: PHOTO_MAP.clinic,
  smile: PHOTO_MAP.smileMan,
  tooth3d: OLD_BASE + 'tooth-3d.webp',
}
