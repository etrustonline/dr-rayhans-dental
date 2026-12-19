// Medicines a dentist commonly prescribes in Bangladesh, for the prescription search.
// Generic entries are listed with their usual strengths. Brand entries are a starting
// set only: the doctor should confirm them, and can add his own from the editor
// (saved in clinic settings as custom_medicines).

const G = (form, generic, strength, group) => ({ form, generic, strength, group, brand: '', company: '' })
const B = (form, brand, generic, strength, company, group) => ({ form, generic, strength, group, brand, company })

export const MEDICINES = [
  // Antibiotics
  G('Cap.', 'Amoxicillin', '250 mg', 'antibiotic'),
  G('Cap.', 'Amoxicillin', '500 mg', 'antibiotic'),
  B('Cap.', 'Moxacil', 'Amoxicillin', '500 mg', 'Square', 'antibiotic'),
  G('Tab.', 'Amoxicillin + Clavulanic Acid', '625 mg', 'antibiotic'),
  G('Tab.', 'Metronidazole', '400 mg', 'antibiotic'),
  B('Tab.', 'Flagyl', 'Metronidazole', '400 mg', 'Sanofi', 'antibiotic'),
  B('Tab.', 'Filmet', 'Metronidazole', '400 mg', 'Beximco', 'antibiotic'),
  B('Tab.', 'Amodis', 'Metronidazole', '400 mg', 'Square', 'antibiotic'),
  G('Tab.', 'Cefuroxime', '250 mg', 'antibiotic'),
  G('Tab.', 'Cefuroxime', '500 mg', 'antibiotic'),
  G('Cap.', 'Cephradine', '500 mg', 'antibiotic'),
  G('Tab.', 'Azithromycin', '500 mg', 'antibiotic'),
  B('Tab.', 'Zimax', 'Azithromycin', '500 mg', 'Square', 'antibiotic'),
  G('Cap.', 'Clindamycin', '300 mg', 'antibiotic'),
  G('Cap.', 'Doxycycline', '100 mg', 'antibiotic'),
  // Pain relief
  G('Tab.', 'Paracetamol', '500 mg', 'pain'),
  G('Tab.', 'Paracetamol', '665 mg ER', 'pain'),
  B('Tab.', 'Napa', 'Paracetamol', '500 mg', 'Beximco', 'pain'),
  B('Tab.', 'Ace', 'Paracetamol', '500 mg', 'Square', 'pain'),
  G('Tab.', 'Ibuprofen', '400 mg', 'pain'),
  G('Tab.', 'Naproxen', '500 mg', 'pain'),
  G('Tab.', 'Aceclofenac', '100 mg', 'pain'),
  G('Tab.', 'Diclofenac Sodium', '50 mg', 'pain'),
  B('Tab.', 'Clofenac', 'Diclofenac Sodium', '50 mg', 'Square', 'pain'),
  G('Tab.', 'Ketorolac Tromethamine', '10 mg', 'pain'),
  B('Tab.', 'Rolac', 'Ketorolac Tromethamine', '10 mg', 'Renata', 'pain'),
  G('Tab.', 'Etoricoxib', '90 mg', 'pain'),
  G('Tab.', 'Tramadol', '50 mg', 'pain'),
  // Stomach protection
  G('Cap.', 'Omeprazole', '20 mg', 'stomach'),
  B('Cap.', 'Seclo', 'Omeprazole', '20 mg', 'Square', 'stomach'),
  B('Cap.', 'Losectil', 'Omeprazole', '20 mg', 'Eskayef', 'stomach'),
  G('Cap.', 'Esomeprazole', '20 mg', 'stomach'),
  G('Tab.', 'Esomeprazole', '20 mg', 'stomach'),
  B('Tab.', 'Maxpro', 'Esomeprazole', '20 mg', 'Renata', 'stomach'),
  B('Cap.', 'Sergel', 'Esomeprazole', '20 mg', 'Healthcare', 'stomach'),
  G('Tab.', 'Pantoprazole', '20 mg', 'stomach'),
  // Mouth and gums
  G('Mouthwash', 'Chlorhexidine Gluconate', '0.2%', 'mouth'),
  G('Mouthwash', 'Chlorhexidine Gluconate', '0.12%', 'mouth'),
  G('Gargle', 'Povidone-Iodine', '1%', 'mouth'),
  G('Oral Paste', 'Triamcinolone Acetonide', '0.1%', 'mouth'),
  G('Oral Gel', 'Choline Salicylate + Benzalkonium', '', 'mouth'),
  G('Oral Gel', 'Lidocaine', '2%', 'mouth'),
  G('Oral Gel', 'Miconazole', '2%', 'mouth'),
  G('Suspension', 'Nystatin', '100,000 IU/ml', 'mouth'),
  G('Toothpaste', 'Potassium Nitrate (desensitising)', '5%', 'mouth'),
  // Antifungal, antiviral, allergy
  G('Cap.', 'Fluconazole', '50 mg', 'other'),
  G('Tab.', 'Acyclovir', '400 mg', 'other'),
  G('Tab.', 'Fexofenadine', '120 mg', 'other'),
  // Vitamins
  G('Tab.', 'Vitamin B Complex', '', 'vitamin'),
  G('Tab.', 'Vitamin C (Ascorbic Acid)', '250 mg', 'vitamin'),
  G('Tab.', 'Calcium + Vitamin D3', '500 mg + 200 IU', 'vitamin'),
  G('Tab.', 'Zinc Sulphate', '20 mg', 'vitamin'),
  // Children
  G('Syrup', 'Paracetamol', '120 mg/5 ml', 'kids'),
  G('Suspension', 'Amoxicillin', '125 mg/5 ml', 'kids'),
  G('Suspension', 'Metronidazole', '200 mg/5 ml', 'kids'),
  G('Suspension', 'Ibuprofen', '100 mg/5 ml', 'kids'),
]

// "Tab. Napa 500 mg (Paracetamol)" or "Tab. Paracetamol 500 mg"
export function medLabel(m) {
  const name = m.brand ? `${m.form} ${m.brand} ${m.strength}` : `${m.form} ${m.generic} ${m.strength}`
  return (m.brand && m.generic ? `${name} (${m.generic})` : name).replace(/\s+/g, ' ').trim()
}

// Bilingual advice the doctor adds in one click
export const ADVICE_PRESETS = [
  ['খাবারের পরে ওষুধ খাবেন', 'Take the medicines after meals'],
  ['কুসুম গরম পানিতে লবণ দিয়ে দিনে ৩-৪ বার কুলি করবেন', 'Rinse with warm salt water 3–4 times a day'],
  ['২৪ ঘণ্টা গরম খাবার ও পানীয় এড়িয়ে চলবেন', 'Avoid hot food and drinks for 24 hours'],
  ['ওই পাশে শক্ত খাবার চিবাবেন না', 'Do not chew hard food on that side'],
  ['২৪ ঘণ্টা জোরে কুলি বা থুতু ফেলবেন না', 'Do not rinse hard or spit for 24 hours'],
  ['দিনে ২ বার নরম ব্রাশে দাঁত ব্রাশ করবেন', 'Brush twice a day with a soft brush'],
  ['ধূমপান করবেন না', 'Do not smoke'],
  ['ফোলা বা জ্বর হলে সাথে সাথে যোগাযোগ করবেন', 'Contact us at once if swelling or fever appears'],
  ['৭ দিন পর আবার দেখাবেন', 'Come back after 7 days'],
]

// What was done today, in one click (add the tooth number after it, e.g. "… ৪৬ নম্বর দাঁতে")
export const TREATMENT_PRESETS = [
  ['পরীক্ষা ও পরামর্শ দেওয়া হয়েছে', 'Check-up and advice given'],
  ['স্কেলিং ও পলিশিং করা হয়েছে', 'Scaling and polishing done'],
  ['ফিলিং করা হয়েছে', 'Filling done'],
  ['রুট ক্যানাল শুরু করা হয়েছে (অ্যাক্সেস ওপেনিং)', 'Root canal started (access opening)'],
  ['রুট ক্যানালের পরিষ্কার ও ড্রেসিং করা হয়েছে', 'Root canal cleaning and dressing done'],
  ['রুট ক্যানাল শেষ করা হয়েছে', 'Root canal completed'],
  ['দাঁত তোলা হয়েছে', 'Tooth extracted'],
  ['সেলাই কাটা হয়েছে', 'Stitches removed'],
  ['ক্যাপের (ক্রাউন) মাপ নেওয়া হয়েছে', 'Impression taken for crown'],
  ['ক্যাপ (ক্রাউন) বসানো হয়েছে', 'Crown fitted'],
  ['এক্স-রে করা হয়েছে', 'X-ray taken'],
]

export const TIMING_OPTIONS = [['খাবারের পরে', 'After meals'], ['খাবারের আগে', 'Before meals'], ['খাবারের সাথে', 'With meals'], ['ঘুমানোর আগে', 'At bedtime'], ['প্রয়োজনে', 'When needed']]
export const DURATION_OPTIONS = ['৩ দিন', '৫ দিন', '৭ দিন', '১০ দিন', '১৪ দিন', '১ মাস', 'চলবে']
