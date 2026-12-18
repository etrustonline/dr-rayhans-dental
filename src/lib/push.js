// Patient turns on phone reminders for one booking (web push, no login).
import { DEMO } from './config'
import { db } from './db'

const VAPID_PUBLIC_KEY = 'BMtPOeOqDWnGeAX0WN5u-5VUuyXr7uyAtyMX_ipj5_X-QyqiZR9y_1H-PV3PAhAcclE7xWTUHTgbys1D0oE3_2A'

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

// 'ok' | 'ios-install' (iPhone must open the site from the Home Screen first) | 'unsupported' | 'denied'
export function pushState() {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!supported) return isIos() && !isStandalone() ? 'ios-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  return 'ok'
}

const toKey = (b64) => {
  const s = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
}

export async function enableReminders(code, phone) {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed')
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const timeout = new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))
  const sub = (await reg.pushManager.getSubscription())
    || await Promise.race([reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(VAPID_PUBLIC_KEY) }), timeout])
  const j = sub.toJSON()
  if (!DEMO) await db.savePushSubscription(code, phone, j.endpoint, j.keys.p256dh, j.keys.auth)
  // A confirmation right away, so the patient sees what the reminders will look like.
  reg.showNotification("Dr. Rayhan's Dental", {
    body: 'রিমাইন্ডার চালু হয়েছে। অ্যাপয়েন্টমেন্টের ৬০, ৪৫, ৩০, ১৫ মিনিট আগে এবং ঠিক সময়ে, মোট ৫ বার জানাব।',
    icon: '/icon-192.png', tag: `appt-${code}-on`,
  })
  return true
}
