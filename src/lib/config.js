// All keys here are public (safe in the browser). Secrets (SMS API key, service role key)
// live only in Supabase Edge Function secrets — never put them in .env of the website.
const env = import.meta.env

export const CONFIG = {
  supabaseUrl: env.VITE_SUPABASE_URL || '',
  supabaseKey: env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY || '',
  emailjs: {
    publicKey: env.VITE_EMAILJS_PUBLIC_KEY || '',
    serviceId: env.VITE_EMAILJS_SERVICE_ID || '',
    bookingTemplate: env.VITE_EMAILJS_BOOKING_TEMPLATE || '',
    rxTemplate: env.VITE_EMAILJS_RX_TEMPLATE || '',
  },
  smsEnabled: env.VITE_SMS_ENABLED === 'true',
  siteUrl: env.VITE_SITE_URL || '',
}

export const DEMO = !(CONFIG.supabaseUrl && CONFIG.supabaseKey)

function siteBase() {
  if (CONFIG.siteUrl) return CONFIG.siteUrl.replace(/\/$/, '')
  return window.location.origin
}
// The patient's own page. With the patient's QR token it is their permanent private link
// (opened with the last 4 digits of their mobile); otherwise the older ID + mobile page.
export const patientLink = (p) => (p?.qr_token ? `${siteBase()}/p/${p.qr_token}` : `${siteBase()}/portal?id=${encodeURIComponent(p?.code || '')}`)
