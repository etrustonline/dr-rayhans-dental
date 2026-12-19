// One-tap entries for the prescription, so the doctor rarely has to type (or wait for AI).
// Printed parts (C/C, treatment plan, treatment done, advice) are in Bangla; O/E and P/M/H use the
// short English terms doctors write on the pad. Advice and treatment-done carry an English line
// that prints only when "ইংরেজিও ছাপুন" is ticked.

export const CC_PRESETS = [
  'দাঁতে ব্যথা', 'রাতে ব্যথা বাড়ে', 'ঠান্ডা-গরমে শিরশির করে', 'মিষ্টি খেলে শিরশির করে', 'চিবাতে ব্যথা লাগে', 'দাঁতে গর্ত / কালো দাগ',
  'দাঁতে খাবার আটকে যায়', 'মাড়ি দিয়ে রক্ত পড়ে', 'মাড়ি ফুলে গেছে', 'গাল ফুলে গেছে', 'মুখে দুর্গন্ধ', 'দাঁত নড়ছে', 'দাঁত ভেঙে গেছে',
  'ফিলিং পড়ে গেছে', 'ক্যাপ খুলে গেছে', 'আক্কেল দাঁতে ব্যথা', 'মুখ খুলতে কষ্ট হয়', 'চোয়ালে ব্যথা', 'মুখে ঘা', 'পুঁজ বের হয়',
  'আঘাত লেগে দাঁতে ব্যথা', 'দাঁতে দাগ / হলুদ ভাব', 'দাঁত আঁকাবাঁকা', 'দাঁত পড়ে গেছে, নতুন দাঁত চান', 'নকল দাঁত ঢিলা / ব্যথা দেয়',
  'দাঁত পরিষ্কার করাতে চান', 'নিয়মিত চেকআপ', 'বাচ্চার দাঁতে পোকা', 'বাচ্চার দুধ দাঁত নড়ছে', 'ঘুমের মধ্যে দাঁত কিড়মিড় করেন', 'জিহ্বা / মুখে জ্বালাপোড়া',
]

export const OE_PRESETS = [
  'Deep caries', 'Dental caries', 'Tender on percussion (TOP +ve)', 'Not tender on percussion', 'Pulp exposure', 'Secondary caries',
  'Fractured tooth', 'Root stump', 'Faulty restoration', 'Previous RCT done', 'Mobility Grade I', 'Mobility Grade II', 'Mobility Grade III',
  'Calculus & stain present', 'Gingival bleeding on probing', 'Gingival swelling', 'Periodontal pocket', 'Gingival recession',
  'Intraoral swelling', 'Extraoral swelling', 'Sinus tract / pus discharge', 'Impacted third molar', 'Partially erupted third molar',
  'Pericoronitis', 'Missing tooth', 'Attrition / abrasion', 'Malocclusion / crowding', 'Ulcer present', 'Halitosis', 'Dry socket',
]

export const PMH_PRESETS = [
  'No known drug allergy', 'Diabetes mellitus', 'Hypertension', 'Heart disease', 'Asthma', 'Pregnant', 'Breastfeeding',
  'Penicillin allergy', 'Drug allergy', 'Bleeding disorder', 'On blood thinner (aspirin / clopidogrel / warfarin)', 'Kidney disease',
  'Liver disease', 'Thyroid disease', 'Epilepsy', 'Hepatitis B', 'Gastric ulcer', 'Smoker', 'Chews betel nut / zarda', 'Previous surgery',
]

export const PLAN_PRESETS = [
  'স্কেলিং ও পলিশিং', 'ফিলিং', 'রুট ক্যানাল', 'রুট ক্যানাল ও ক্যাপ (ক্রাউন)', 'ক্যাপ (ক্রাউন)', 'দাঁত তোলা', 'আক্কেল দাঁতের সার্জারি',
  'ইমপ্লান্ট', 'ব্রিজ', 'নকল দাঁত (ডেনচার)', 'ব্রেস (অর্থোডন্টিক চিকিৎসা)', 'মাড়ির চিকিৎসা', 'দাঁত সাদা করা (হোয়াইটেনিং)',
  'বাচ্চার দাঁতের ফিলিং / পালপোটমি', 'ফ্লুরাইড ও সিল্যান্ট', 'ওষুধ দিয়ে পর্যবেক্ষণ', 'এক্স-রে দেখে সিদ্ধান্ত', 'রিপোর্ট দেখে সিদ্ধান্ত', 'বিশেষজ্ঞের কাছে পাঠানো',
]

// [বাংলা, English]
export const TREATMENT_PRESETS = [
  ['পরীক্ষা ও পরামর্শ দেওয়া হয়েছে', 'Check-up and advice given'],
  ['জরুরি চিকিৎসা: ব্যথা কমানো হয়েছে', 'Emergency pain relief given'],
  ['স্কেলিং ও পলিশিং করা হয়েছে', 'Scaling and polishing done'],
  ['মাড়ির গভীর পরিষ্কার (রুট প্ল্যানিং) করা হয়েছে', 'Root planing done'],
  ['ফিলিং করা হয়েছে', 'Filling done'],
  ['অস্থায়ী ফিলিং দেওয়া হয়েছে', 'Temporary filling placed'],
  ['ভাঙা দাঁত ঠিক করা হয়েছে', 'Broken tooth restored'],
  ['রুট ক্যানাল শুরু করা হয়েছে (অ্যাক্সেস ওপেনিং)', 'Root canal started (access opening)'],
  ['রুট ক্যানালের পরিষ্কার ও ড্রেসিং করা হয়েছে', 'Root canal cleaning and dressing done'],
  ['রুট ক্যানাল শেষ করা হয়েছে', 'Root canal completed'],
  ['ড্রেসিং দেওয়া হয়েছে', 'Dressing placed'],
  ['পুঁজ বের করে দেওয়া হয়েছে', 'Abscess drained'],
  ['দাঁত তোলা হয়েছে', 'Tooth extracted'],
  ['আক্কেল দাঁতের সার্জারি করা হয়েছে', 'Third molar surgery done'],
  ['সেলাই দেওয়া হয়েছে', 'Sutures placed'],
  ['সেলাই কাটা হয়েছে', 'Stitches removed'],
  ['ক্যাপের জন্য দাঁত তৈরি করা হয়েছে', 'Tooth prepared for crown'],
  ['ক্যাপের (ক্রাউন) মাপ নেওয়া হয়েছে', 'Impression taken for crown'],
  ['ক্যাপ (ক্রাউন) বসানো হয়েছে', 'Crown fitted'],
  ['ইমপ্লান্ট বসানো হয়েছে', 'Implant placed'],
  ['নকল দাঁতের মাপ নেওয়া হয়েছে', 'Impression taken for denture'],
  ['নকল দাঁত দেওয়া হয়েছে', 'Denture delivered'],
  ['ব্রেস লাগানো হয়েছে', 'Braces fitted'],
  ['ব্রেস টাইট / অ্যাডজাস্ট করা হয়েছে', 'Braces adjusted'],
  ['ফ্লুরাইড লাগানো হয়েছে', 'Fluoride applied'],
  ['পিট ও ফিশার সিল্যান্ট দেওয়া হয়েছে', 'Pit and fissure sealant placed'],
  ['বাচ্চার দাঁতের পালপোটমি করা হয়েছে', 'Pulpotomy done (child tooth)'],
  ['দাঁত সাদা করা হয়েছে', 'Teeth whitening done'],
  ['এক্স-রে করা হয়েছে', 'X-ray taken'],
]

// [বাংলা, English]
export const ADVICE_PRESETS = [
  ['খাবারের পরে ওষুধ খাবেন', 'Take the medicines after meals'],
  ['ওষুধের কোর্স পুরো শেষ করবেন', 'Finish the full course of medicine'],
  ['কুসুম গরম পানিতে লবণ দিয়ে দিনে ৩-৪ বার কুলি করবেন', 'Rinse with warm salt water 3–4 times a day'],
  ['২৪ ঘণ্টা গরম খাবার ও পানীয় এড়িয়ে চলবেন', 'Avoid hot food and drinks for 24 hours'],
  ['ওই পাশে শক্ত খাবার চিবাবেন না', 'Do not chew hard food on that side'],
  ['২৪ ঘণ্টা জোরে কুলি বা থুতু ফেলবেন না', 'Do not rinse hard or spit for 24 hours'],
  ['তুলা ৩০-৪৫ মিনিট কামড়ে রাখবেন', 'Bite on the cotton for 30–45 minutes'],
  ['অবশ ভাব না কাটা পর্যন্ত কিছু খাবেন না', 'Do not eat until the numbness wears off'],
  ['প্রথম দিন ঠান্ডা ও নরম খাবার খাবেন', 'Eat cold, soft food on the first day'],
  ['প্রথম দিন বাইরে থেকে গালে বরফ সেঁক দেবেন', 'Apply ice outside the cheek on the first day'],
  ['স্ট্র দিয়ে কিছু পান করবেন না', 'Do not drink through a straw'],
  ['ফিলিংয়ের পর ১ ঘণ্টা কিছু খাবেন না', 'Do not eat for 1 hour after the filling'],
  ['রুট ক্যানাল শেষ হলে ক্যাপ করিয়ে নেবেন', 'Get a crown after the root canal'],
  ['দিনে ২ বার নরম ব্রাশে দাঁত ব্রাশ করবেন', 'Brush twice a day with a soft brush'],
  ['প্রতিবার খাওয়ার পর কুলি করবেন', 'Rinse after every meal'],
  ['ফ্লস ব্যবহার করবেন', 'Use dental floss'],
  ['মিষ্টি ও চকলেট কম খাবেন', 'Eat fewer sweets and chocolates'],
  ['ধূমপান করবেন না', 'Do not smoke'],
  ['পান-জর্দা-গুল খাবেন না', 'Do not chew betel, zarda or gul'],
  ['নকল দাঁত রাতে খুলে পরিষ্কার পানিতে রাখবেন', 'Take the denture out at night and keep it in clean water'],
  ['ব্রেস থাকলে শক্ত ও আঠালো খাবার খাবেন না', 'Avoid hard and sticky food with braces'],
  ['রক্ত পড়া বন্ধ না হলে সাথে সাথে যোগাযোগ করবেন', 'Contact us at once if bleeding does not stop'],
  ['ফোলা বা জ্বর হলে সাথে সাথে যোগাযোগ করবেন', 'Contact us at once if swelling or fever appears'],
  ['রিপোর্ট নিয়ে আসবেন', 'Bring the test reports'],
  ['৩ দিন পর আবার দেখাবেন', 'Come back after 3 days'],
  ['৭ দিন পর আবার দেখাবেন', 'Come back after 7 days'],
  ['১ মাস পর আবার দেখাবেন', 'Come back after 1 month'],
  ['৬ মাস পর পর চেকআপ করাবেন', 'Check-up every 6 months'],
]
