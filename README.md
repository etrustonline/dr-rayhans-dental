# Dr. Rayhan's Dental — ক্লিনিক ওয়েবসাইট ও ম্যানেজমেন্ট সিস্টেম

**সেবা নিন, সুস্থ থাকুন** · মতিঝিল, ঢাকা

## কী কী আছে

| অংশ | বিবরণ |
|---|---|
| পাবলিক ওয়েবসাইট | ৩ডি দাঁতের অ্যানিমেশন (Three.js), সেবাসমূহ, কিডস কর্নার, ডাক্তারদের প্রোফাইল, বিফোর-আফটার স্লাইডার, সময়সূচি, ম্যাপ। বাংলা/English দুই ভাষা। |
| অনলাইন অ্যাপয়েন্টমেন্ট | তারিখ → সময় → তথ্য। একটি স্লট একজনই নিতে পারবে (ডাটাবেস লেভেলে লক)। বুক হলে অ্যাপয়েন্টমেন্ট নম্বর, ইমেইল/SMS কনফার্মেশন, হোয়াটসঅ্যাপ ও ক্যালেন্ডার। |
| পেশেন্ট পোর্টাল | রোগী পেশেন্ট আইডি + মোবাইল নম্বর দিয়ে নিজের সব প্রেসক্রিপশন দেখে PDF নামাতে পারবে। |
| অ্যাডমিন প্যানেল (`/admin`) | ড্যাশবোর্ড, অ্যাপয়েন্টমেন্ট (স্ট্যাটাস, রিমাইন্ডার), পেশেন্ট (আইডি DRD-1001…), কেস (CS-…), প্রেসক্রিপশন (RX-…), বিফোর-আফটার আপলোড, বুকিং সেটিংস। |
| অনলাইন প্রেসক্রিপশন | ক্লিনিকের প্যাডের হুবহু ডিজাইনে A4। লাইভ প্রিভিউ, প্রিন্ট, PDF, মোবাইলে সরাসরি হোয়াটসঅ্যাপে PDF শেয়ার, ইমেইল, QR কোড। |

## টেকনোলজি (সব ফ্রি)

- **React + Vite** — দ্রুত, স্ট্যাটিক সাইট; যেকোনো ফ্রি হোস্টিংয়ে চলে।
- **Supabase (ফ্রি প্ল্যান)** — PostgreSQL ডাটাবেস + ডাক্তারের লগইন + ছবি স্টোরেজ। Row Level Security দিয়ে রোগীর তথ্য শুধু স্টাফরা দেখতে পারে।
- **Vercel / Netlify / Cloudflare Pages** — ফ্রি হোস্টিং।
- **EmailJS** — ফ্রি ইমেইল (ক্লিনিকের Gmail থেকে)। **WhatsApp** — wa.me লিংক, ফ্রি।
- **SMS** — বাংলাদেশে ফ্রি SMS নেই; BulkSMSBD-এর মতো গেটওয়ে লাগবে (প্রতি SMS-এ খরচ)। চাইলে পরে চালু করবেন।

> ⚠️ Supabase ফ্রি প্ল্যানে টানা ১ সপ্তাহ ডাটাবেসে কোনো কাজ না হলে প্রজেক্ট “pause” হয়ে যায় (ডাটা মুছে যায় না, ড্যাশবোর্ড থেকে Resume করলেই ফেরে)। নিয়মিত বুকিং/প্রেসক্রিপশন হলে সমস্যা নেই। ফ্রি প্ল্যানে অটো-ব্যাকআপ নেই — মাসে একবার ডাটা এক্সপোর্ট করে রাখুন।

---

## ধাপ ১ — ডেমো চালিয়ে দেখা (কোনো অ্যাকাউন্ট ছাড়া)

```bash
npm install
npm run dev
```
`.env` না থাকলে সাইট **ডেমো মোডে** চলে (ডাটা শুধু ব্রাউজারে)। অ্যাডমিন: `admin@demo.com` / `demo1234`

## ধাপ ২ — Supabase ডাটাবেস

1. supabase.com-এ ফ্রি অ্যাকাউন্ট → **New project** (Region: Singapore — বাংলাদেশের কাছে)।
2. **SQL Editor → New query** → `supabase/schema.sql` ফাইলের পুরোটা পেস্ট করে **Run**।
3. **Authentication → Users → Add user** — ডাক্তারের ইমেইল ও পাসওয়ার্ড দিয়ে ইউজার বানান।
4. আবার SQL Editor-এ (ইমেইল বদলে):
   ```sql
   insert into public.staff (user_id, name)
   select id, 'Dr. Md. Javed Rayhan' from auth.users where email = 'doctor@example.com';
   ```
   ডা. ইনসানা আমিনা বা রিসেপশনের জন্যও একইভাবে করুন।
5. **Authentication সেটিংসে নতুন sign-up বন্ধ করুন** (Allow new users to sign up → Off)। শুধু আপনার বানানো অ্যাকাউন্টগুলো লগইন করতে পারবে।
6. **Project Settings → API** থেকে *Project URL* ও *Publishable key* কপি করুন।

## ধাপ ৩ — .env

`.env.example` কপি করে `.env` নাম দিন:
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
VITE_SITE_URL=https://your-site.netlify.app
```
`npm run dev` দিয়ে চেক করুন — উপরের হলুদ “ডেমো মোড” বার আর থাকবে না।

## ধাপ ৪ — ফ্রি হোস্টিং

**Vercel (সবচেয়ে সহজ):** কোড GitHub-এ পুশ → vercel.com → *Add New Project* → রিপো বেছে নিন → Framework: Vite → *Environment Variables*-এ `.env`-এর সব লাইন দিন → Deploy।

**Netlify:** একই ভাবে GitHub থেকে, Build command `npm run build`, Publish directory `dist`। অথবা `npm run build` করে `dist` ফোল্ডার app.netlify.com/drop-এ ড্র্যাগ করুন।

লিংকগুলো পরিষ্কার (`/admin`, `/book`, `/portal`)। `public/_redirects` ফাইল Netlify-কে বলে দেয় যে যেকোনো পেজ রিফ্রেশ করলেও সাইটটাই খুলবে — এটা মুছবেন না। Cloudflare Pages-এও এই ফাইল একইভাবে কাজ করে। নিজের ডোমেইন (যেমন drrayhansdental.com) হোস্টিংয়ের Domain সেটিংসে যুক্ত করা যায়।

## ধাপ ৫ — ইমেইল কনফার্মেশন (EmailJS, ফ্রি)

1. emailjs.com → ফ্রি অ্যাকাউন্ট → **Email Services → Add → Gmail** (drrayhansdental11121@gmail.com)।
2. **Email Templates** → দুটো টেমপ্লেট। দুটোতেই *To Email* ঘরে লিখুন `{{to_email}}`।
   - **বুকিং:** Subject `অ্যাপয়েন্টমেন্ট নিশ্চিত — {{appt_code}}`; Body:
     `প্রিয় {{to_name}}, {{clinic_name}}-এ আপনার অ্যাপয়েন্টমেন্ট {{appt_code}} নিশ্চিত হয়েছে। তারিখ: {{appt_date}}, সময়: {{appt_time}}। ঠিকানা: {{clinic_address}}। ফোন: {{clinic_phone}}`
   - **প্রেসক্রিপশন:** Subject `আপনার প্রেসক্রিপশন {{rx_code}}`; Body:
     `প্রিয় {{to_name}}, আপনার প্রেসক্রিপশন ({{rx_code}}, {{rx_date}}) দেখুন ও ডাউনলোড করুন: {{portal_link}} — পেশেন্ট আইডি {{patient_code}} ও আপনার মোবাইল নম্বর দিয়ে খুলবে।`
3. Public key, Service ID, দুটো Template ID `.env`/হোস্টিংয়ের env-এ দিন।
4. EmailJS Account → Security-তে শুধু আপনার ডোমেইন allow করুন।

## ধাপ ৬ — SMS (ঐচ্ছিক, খরচ আছে)

1. bulksmsbd.net-এ অ্যাকাউন্ট, ব্যালেন্স রিচার্জ, Sender ID অনুমোদন, IP whitelist বন্ধ।
2. কম্পিউটারে:
   ```bash
   npx supabase login
   npx supabase link --project-ref <আপনার-project-ref>
   npx supabase secrets set BULKSMSBD_API_KEY=xxxx BULKSMSBD_SENDER_ID=xxxx
   npx supabase functions deploy send-sms --no-verify-jwt
   ```
3. env-এ `VITE_SMS_ENABLED=true` দিয়ে আবার deploy।

ফাংশনটি শুধু গত ১০ মিনিটে হওয়া বুকিংয়ের নম্বরে একবার SMS পাঠায় — তাই কেউ এটা দিয়ে অন্যকে স্প্যাম করতে পারবে না।

---

## দৈনন্দিন ব্যবহার (ডাক্তার/রিসেপশন)

1. `আপনার-সাইট/admin` → লগইন।
2. **Appointments** — আজকের রোগী, স্ট্যাটাস বদলান, 🟢 বাটনে হোয়াটসঅ্যাপ রিমাইন্ডার।
3. রোগী এলে **Rx** বাটন → আগের রোগী হলে মোবাইল নম্বর মিলিয়ে নিজে থেকেই যুক্ত হবে, নতুন হলে পেশেন্ট আইডি তৈরি হবে।
4. প্রেসক্রিপশন লিখুন (ডানে লাইভ প্রিভিউ) → Save → **Print / Download PDF / WhatsApp / Email**।
   - ফোন থেকে **Share PDF** চাপলে সরাসরি হোয়াটসঅ্যাপে PDF পাঠানো যায়।
5. **Patients** — পেশেন্ট আইডি দিয়ে খুঁজলে সব কেস, অ্যাসেসমেন্ট ও প্রেসক্রিপশন একসাথে।
6. **Before / After** — দুটো ছবি আপলোড করলেই ওয়েবসাইটে স্লাইডারসহ দেখা যাবে। ছবি প্রকাশের আগে রোগীর অনুমতি নিন। “Sample” লেখা নমুনাগুলো আসল কেস দিয়ে বদলে দিন।
7. **Settings** — স্লট কত মিনিট, সকাল/বিকালের সময়, কোন দিন বন্ধ, ছুটির দিন, নোটিশ।

## ফাইল বদলানো

- লোগো: `public/logo-mark.svg` (প্যাড থেকে ভেক্টরে আঁকা; আসল লোগো ফাইল থাকলে এটা বদলে দিন)
- ডাক্তারের ছবি: `public/dr-rayhan.jpg`। ডা. ইনসানা আমিনার ছবি দিতে `public/`-এ রেখে `src/lib/clinic.js`-এ `photo` লিখুন।
- ঠিকানা, ফোন, ডিগ্রি, প্যাডের লেখা: `src/lib/clinic.js`
- ওয়েবসাইটের লেখা (বাংলা/ইংরেজি): `src/lib/i18n.jsx`

## নিরাপত্তা

- রোগীর তথ্য (patients, cases, prescriptions, appointments) শুধু `staff` টেবিলে থাকা লগইন দেখতে পারে।
- পাবলিক সাইট শুধু খালি/বুকড সময় দেখে — কারো নাম বা নম্বর না।
- Secret key বা SMS API key কখনো `.env`/ওয়েবসাইটে দেবেন না; শুধু Supabase secrets-এ।
