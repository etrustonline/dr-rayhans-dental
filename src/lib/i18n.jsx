import { createContext, useContext, useEffect, useState } from 'react'

const dict = {
  bn: {
    nav_home: 'হোম', nav_services: 'সেবাসমূহ', nav_doctors: 'ডাক্তার', nav_stories: 'বিফোর-আফটার',
    nav_portal: 'আমার প্রেসক্রিপশন', nav_contact: 'যোগাযোগ', nav_book: 'অ্যাপয়েন্টমেন্ট নিন',
    hero_kicker: 'মতিঝিল, ঢাকা · আধুনিক ডেন্টাল কেয়ার',
    hero_title_1: 'সুন্দর হাসির জন্য',
    hero_title_2: 'বিশেষজ্ঞ দন্ত চিকিৎসা',
    hero_sub: 'ইমপ্লান্ট, অর্থোডন্টিক্স, রুট ক্যানাল, শিশুদের দাঁতের চিকিৎসা ও ওরাল সার্জারি — অভিজ্ঞ ওরাল ও ডেন্টাল সার্জনদের হাতে, যত্ন নিয়ে।',
    hero_cta: 'অনলাইনে সিরিয়াল নিন', hero_cta2: 'কল করুন',
    chip_1: 'অনলাইন সিরিয়াল', chip_2: 'ডিজিটাল প্রেসক্রিপশন', chip_3: 'শিশুবান্ধব',
    services_kicker: 'আমাদের সেবা', services_title: 'এক ছাদের নিচে দাঁতের সব চিকিৎসা',
    svc_checkup: 'চেকআপ ও পরামর্শ', svc_checkup_d: 'দাঁত ও মুখের পূর্ণাঙ্গ পরীক্ষা এবং চিকিৎসা পরিকল্পনা।',
    svc_scaling: 'স্কেলিং ও পলিশিং', svc_scaling_d: 'দাগ, পাথর ও মাড়ির রোগ দূর করে ঝকঝকে দাঁত।',
    svc_rct: 'রুট ক্যানাল', svc_rct_d: 'ব্যথাযুক্ত বা সংক্রমিত দাঁত না তুলে বাঁচিয়ে রাখা।',
    svc_implant: 'ডেন্টাল ইমপ্লান্ট', svc_implant_d: 'হারানো দাঁতের স্থায়ী ও প্রাকৃতিক সমাধান।',
    svc_ortho: 'অর্থোডন্টিক্স (ব্রেস)', svc_ortho_d: 'আঁকাবাঁকা দাঁত সোজা করে সুন্দর হাসি।',
    svc_kids: 'শিশুদের দাঁতের চিকিৎসা', svc_kids_d: 'ভয়হীন, আনন্দময় পরিবেশে ছোটদের যত্ন।',
    svc_surgery: 'ওরাল ও ম্যাক্সিলোফেসিয়াল সার্জারি', svc_surgery_d: 'আক্কেল দাঁত, সিস্ট ও মুখের জটিল অপারেশন।',
    svc_filling: 'ফিলিং', svc_filling_d: 'দাঁতের রঙের ফিলিং দিয়ে গর্ত ভরাট।',
    svc_crown: 'ক্যাপ ও ব্রিজ', svc_crown_d: 'ভাঙা বা দুর্বল দাঁতে মজবুত ক্যাপ।',
    svc_whitening: 'দাঁত সাদা করা', svc_whitening_d: 'নিরাপদ পদ্ধতিতে উজ্জ্বল হাসি।',
    band_title: 'সুস্থ দাঁত, আত্মবিশ্বাসী হাসি', band_sub: 'ঝকঝকে পরিবেশ, আধুনিক যন্ত্রপাতি আর যত্নশীল হাতে — প্রতিটি চিকিৎসা ব্যথাহীন ও নিরাপদ রাখতে আমরা সচেষ্ট।', band_p1: 'জীবাণুমুক্ত যন্ত্রপাতি', band_p2: 'ডিজিটাল প্রেসক্রিপশন', band_p3: 'অনলাইন সিরিয়াল',
    kids_kicker: 'কিডস কর্নার', kids_title: 'ছোট্ট দাঁত, বড় যত্ন',
    kids_sub: 'শিশুদের প্রথম দাঁত ওঠা থেকেই নিয়মিত চেকআপ দরকার। আমরা খেলার ছলে, ভয় না দেখিয়ে চিকিৎসা করি — যাতে ডেন্টিস্টের কাছে আসা হয় আনন্দের।',
    kids_t1: 'দিনে ২ বার ব্রাশ', kids_t2: 'মিষ্টি কম, পানি বেশি', kids_t3: '৬ মাসে ১ বার চেকআপ', kids_t4: 'গর্ত হলে দেরি নয়',
    doctors_kicker: 'আমাদের বিশেষজ্ঞ', doctors_title: 'অভিজ্ঞ ওরাল ও ডেন্টাল সার্জন',
    stories_kicker: 'বিফোর · আফটার', stories_title: 'চিকিৎসার আগে ও পরে',
    stories_sub: 'স্লাইডার টেনে মিলিয়ে দেখুন চিকিৎসার আগে ও পরে দাঁত কেমন ছিল।', stories_all: 'সব গল্প দেখুন',
    before: 'আগে', after: 'পরে', sample: 'নমুনা',
    hours_kicker: 'সাক্ষাতের সময়', hours_title: 'কখন আসবেন',
    hours_days: 'শনি – বৃহস্পতিবার', hours_morning: 'সকাল ১০:০০ – দুপুর ১:০০', hours_evening: 'বিকাল ৫:৩০ – রাত ১০:০০',
    hours_friday: 'শুক্রবার বিশেষ বিবেচনায়', hours_note: 'সকালের সেশন অ্যাপয়েন্টমেন্ট সাপেক্ষে',
    contact_kicker: 'যোগাযোগ', contact_title: 'আমাদের ঠিকানা',
    cta_title: 'আজই আপনার সিরিয়াল নিশ্চিত করুন', cta_sub: 'অনলাইনে সময় বেছে নিন — লাইনে দাঁড়ানোর ঝামেলা নেই।',
    footer_rights: 'সর্বস্বত্ব সংরক্ষিত',
    book_title: 'অনলাইন অ্যাপয়েন্টমেন্ট', book_sub: 'তারিখ ও সময় বেছে নিন। একটি সময় একজনই বুক করতে পারবেন।',
    book_step1: 'তারিখ', book_step2: 'সময়', book_step3: 'আপনার তথ্য',
    morning: 'সকাল', evening: 'বিকাল / সন্ধ্যা', closed_day: 'বন্ধ', no_slots: 'এই দিনে কোনো খালি সময় নেই।',
    booked: 'বুকড', f_name: 'রোগীর নাম', f_phone: 'মোবাইল নম্বর', f_email: 'ইমেইল (ঐচ্ছিক)', f_age: 'বয়স', f_address: 'ঠিকানা', f_email_hint: 'ইমেইল দিলে বুকিং নম্বর ইমেইলে চলে যাবে।', f_service: 'কী সমস্যা / সেবা',
    f_note: 'সংক্ষেপে সমস্যা (ঐচ্ছিক)', f_submit: 'অ্যাপয়েন্টমেন্ট নিশ্চিত করুন', f_select_slot: 'আগে একটি সময় বেছে নিন',
    taken: 'দুঃখিত, এই সময়টি এইমাত্র অন্য কেউ বুক করেছেন। অন্য সময় বেছে নিন।',
    ok_title: 'অ্যাপয়েন্টমেন্ট নিশ্চিত হয়েছে!', ok_code: 'অ্যাপয়েন্টমেন্ট নম্বর',
    ok_note: 'নির্ধারিত সময়ের ১০ মিনিট আগে আসুন। এই নম্বরটি সংরক্ষণ করুন।',
    ok_wa: 'হোয়াটসঅ্যাপে কনফার্ম করুন', ok_cal: 'ক্যালেন্ডারে যোগ করুন', ok_new: 'আরেকটি বুক করুন',
    ok_email_sent: 'বুকিং নম্বর আপনার ইমেইলে পাঠানো হয়েছে', ok_email_off: 'বুকিং নম্বর এখনো ইমেইলে পাঠানো যাচ্ছে না। এই পেজের স্ক্রিনশট নিয়ে রাখুন। পরে "আজকের সিরিয়াল" পেজে মোবাইল নম্বর দিয়েও দেখতে পারবেন।', ok_no_email: 'ইমেইল না থাকায় বুকিং নম্বর ইমেইলে পাঠানো সম্ভব হয়নি। এই পেজের স্ক্রিনশট নিয়ে রাখুন। পরে "আজকের সিরিয়াল" পেজে মোবাইল নম্বর দিয়েও দেখতে পারবেন।', ok_email_failed: 'এই মুহূর্তে ইমেইল পাঠানো যায়নি। এই পেজের স্ক্রিনশট নিয়ে রাখুন।', ok_save_img: 'ছবি হিসেবে সেভ করুন', ok_sms_sent: 'কনফার্মেশন SMS পাঠানো হয়েছে',
    portal_title: 'আমার প্রেসক্রিপশন', portal_sub: 'পেশেন্ট আইডি ও মোবাইল নম্বর দিয়ে আপনার সব প্রেসক্রিপশন দেখুন ও ডাউনলোড করুন।',
    portal_id: 'পেশেন্ট আইডি (যেমন DRD-1001)', portal_phone: 'মোবাইল নম্বর', portal_go: 'দেখুন',
    portal_none: 'এই আইডি ও নম্বরে কোনো রেকর্ড পাওয়া যায়নি।', portal_rx: 'প্রেসক্রিপশনসমূহ',
    err_TOO_MANY_BOOKINGS: 'এই নম্বরে ইতিমধ্যে ৩টি অ্যাপয়েন্টমেন্ট আছে। প্রয়োজনে ফোন করুন।', err_CLOSED_DAY: 'এই দিনে চেম্বার বন্ধ।', err_PAST_TIME: 'এই সময় পার হয়ে গেছে।', err_INVALID_DATE: 'এই তারিখে বুকিং নেওয়া হচ্ছে না।', err_INVALID_TIME: 'সময়টি সঠিক নয়।', err_INVALID_PHONE: 'সঠিক মোবাইল নম্বর দিন।', err_INVALID_NAME: 'রোগীর নাম লিখুন।', err_INVALID_AGE: 'সঠিক বয়স লিখুন।', err_INVALID_ADDRESS: 'ঠিকানা লিখুন।', err_INVALID_EMAIL: 'ইমেইল ঠিক নেই।', err_RATE_LIMIT: 'এই সংযোগ থেকে অনেকবার বুকিং হয়েছে। একটু পরে আবার চেষ্টা করুন, বা ক্লিনিকে ফোন করুন।', err_NEEDS_LONGER: 'এই চিকিৎসায় বেশি সময় লাগে, কিন্তু এই সময়ের পরের স্লট খালি নেই। অন্য সময় বেছে নিন।',
    loading: 'লোড হচ্ছে…', demo_banner: 'ডেমো মোড: ডাটা শুধু এই ব্রাউজারে সংরক্ষিত হচ্ছে।',
  },
  en: {
    nav_home: 'Home', nav_services: 'Services', nav_doctors: 'Doctors', nav_stories: 'Before & After',
    nav_portal: 'My Prescriptions', nav_contact: 'Contact', nav_book: 'Book Appointment',
    hero_kicker: 'Motijheel, Dhaka · Modern dental care',
    hero_title_1: 'Specialist dental care',
    hero_title_2: 'for a beautiful smile',
    hero_sub: 'Implants, orthodontics, root canal, children’s dentistry and oral surgery — by experienced oral & dental surgeons, with care.',
    hero_cta: 'Book online', hero_cta2: 'Call us',
    chip_1: 'Online booking', chip_2: 'Digital prescriptions', chip_3: 'Kid friendly',
    services_kicker: 'Our services', services_title: 'Complete dental care under one roof',
    svc_checkup: 'Check-up & Consultation', svc_checkup_d: 'Full mouth examination and a clear treatment plan.',
    svc_scaling: 'Scaling & Polishing', svc_scaling_d: 'Removes stains, tartar and gum disease.',
    svc_rct: 'Root Canal Treatment', svc_rct_d: 'Save a painful or infected tooth instead of pulling it.',
    svc_implant: 'Dental Implants', svc_implant_d: 'A permanent, natural-looking replacement for missing teeth.',
    svc_ortho: 'Orthodontics (Braces)', svc_ortho_d: 'Straighten crooked teeth for a confident smile.',
    svc_kids: 'Children’s Dentistry', svc_kids_d: 'Gentle, fear-free care for little ones.',
    svc_surgery: 'Oral & Maxillofacial Surgery', svc_surgery_d: 'Wisdom teeth, cysts and complex oral surgery.',
    svc_filling: 'Fillings', svc_filling_d: 'Tooth-coloured fillings for cavities.',
    svc_crown: 'Crowns & Bridges', svc_crown_d: 'Strong caps for broken or weak teeth.',
    svc_whitening: 'Teeth Whitening', svc_whitening_d: 'A brighter smile, done safely.',
    band_title: 'Healthy teeth, confident smiles', band_sub: 'A spotless clinic, modern equipment and caring hands — we keep every treatment as comfortable and safe as possible.', band_p1: 'Sterilised instruments', band_p2: 'Digital prescriptions', band_p3: 'Online booking',
    kids_kicker: 'Kids corner', kids_title: 'Little teeth, big care',
    kids_sub: 'Children need regular check-ups from their very first tooth. We make visits playful and fear-free, so seeing the dentist becomes fun.',
    kids_t1: 'Brush twice a day', kids_t2: 'Less sugar, more water', kids_t3: 'Check-up every 6 months', kids_t4: 'Treat cavities early',
    doctors_kicker: 'Our specialists', doctors_title: 'Experienced oral & dental surgeons',
    stories_kicker: 'Before · After', stories_title: 'Before and after treatment',
    stories_sub: 'Drag the slider to compare before and after treatment.', stories_all: 'See all stories',
    before: 'Before', after: 'After', sample: 'Sample',
    hours_kicker: 'Visiting hours', hours_title: 'When to visit',
    hours_days: 'Saturday – Thursday', hours_morning: '10:00 AM – 1:00 PM', hours_evening: '5:30 PM – 10:00 PM',
    hours_friday: 'Friday on special consideration', hours_note: 'Morning session by appointment',
    contact_kicker: 'Contact', contact_title: 'Find us',
    cta_title: 'Reserve your slot today', cta_sub: 'Pick a time online — no more waiting in line.',
    footer_rights: 'All rights reserved',
    book_title: 'Online Appointment', book_sub: 'Choose a date and time. Each slot can be booked by one patient only.',
    book_step1: 'Date', book_step2: 'Time', book_step3: 'Your details',
    morning: 'Morning', evening: 'Evening', closed_day: 'Closed', no_slots: 'No free slots on this day.',
    booked: 'Booked', f_name: 'Patient name', f_phone: 'Mobile number', f_email: 'Email (optional)', f_age: 'Age', f_address: 'Address', f_email_hint: 'Add an email and we will send the booking number there.', f_service: 'Problem / service',
    f_note: 'Short note (optional)', f_submit: 'Confirm appointment', f_select_slot: 'Choose a time first',
    taken: 'Sorry, someone just booked this slot. Please choose another time.',
    ok_title: 'Appointment confirmed!', ok_code: 'Appointment no.',
    ok_note: 'Please arrive 10 minutes early and keep this number.',
    ok_wa: 'Confirm on WhatsApp', ok_cal: 'Add to calendar', ok_new: 'Book another',
    ok_email_sent: 'Your booking number has been emailed to you', ok_email_off: 'We cannot email booking numbers yet. Please take a screenshot of this page, or find it later on the "Today\'s queue" page with your mobile number.', ok_no_email: 'No email was given, so we could not email your booking number. Please take a screenshot of this page. You can also find it later on the "Today\'s queue" page with your mobile number.', ok_email_failed: 'We could not send the email right now. Please take a screenshot of this page.', ok_save_img: 'Save as image', ok_sms_sent: 'Confirmation SMS sent',
    portal_title: 'My Prescriptions', portal_sub: 'Enter your patient ID and mobile number to view and download your prescriptions.',
    portal_id: 'Patient ID (e.g. DRD-1001)', portal_phone: 'Mobile number', portal_go: 'View',
    portal_none: 'No record found for this ID and number.', portal_rx: 'Prescriptions',
    err_TOO_MANY_BOOKINGS: 'This number already has 3 upcoming appointments. Please call us.', err_CLOSED_DAY: 'The chamber is closed on this day.', err_PAST_TIME: 'This time has already passed.', err_INVALID_DATE: 'Bookings are not open for this date.', err_INVALID_TIME: 'This time is not valid.', err_INVALID_PHONE: 'Enter a valid mobile number.', err_INVALID_NAME: 'Please enter the patient name.', err_INVALID_AGE: 'Please enter a valid age.', err_INVALID_ADDRESS: 'Please enter the address.', err_INVALID_EMAIL: 'Email looks invalid.', err_RATE_LIMIT: 'Too many bookings from this connection. Please try again later or call the clinic.', err_NEEDS_LONGER: 'This treatment needs more time, but the slot after this one is taken. Please choose another time.',
    loading: 'Loading…', demo_banner: 'Demo mode: data is stored only in this browser.',
  },
}

const LangCtx = createContext(null)

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try { return localStorage.getItem('drd_lang') || 'bn' } catch { return 'bn' }
  })
  useEffect(() => {
    try { localStorage.setItem('drd_lang', lang) } catch { /* storage unavailable */ }
    document.documentElement.lang = lang
  }, [lang])
  const t = (k) => dict[lang][k] ?? dict.en[k] ?? k
  return <LangCtx.Provider value={{ lang, setLang, t }}>{children}</LangCtx.Provider>
}

export const useLang = () => useContext(LangCtx)

const bnDigits = '০১২৩৪৫৬৭৮৯'
export const toBnDigits = (s) => String(s).replace(/\d/g, (d) => bnDigits[d])
