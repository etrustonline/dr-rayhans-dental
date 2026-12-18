// Date and slot helpers. All clinic times are Dhaka time (UTC+6, no DST).

export const DEFAULT_SETTINGS = {
  slotMinutes: 30,
  sessions: [
    { key: 'morning', start: '10:00', end: '13:00', enabled: true },
    { key: 'evening', start: '17:30', end: '22:00', enabled: true },
  ],
  closedWeekdays: [5], // 0 = Sunday … 5 = Friday
  holidays: [],
  bookingDaysAhead: 21,
  clinicWhatsapp: '8801927873271',
  notice: '',
  // Treatments that need more than one slot (minutes). Others take one slot.
  serviceMinutes: { rct: 60, implant: 60, surgery: 60 },
}

function dhakaNow() {
  const now = new Date()
  return new Date(now.getTime() + (now.getTimezoneOffset() + 360) * 60000)
}

const pad2 = (n) => String(n).padStart(2, '0')
export const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
export const todayYmd = () => ymd(dhakaNow())

export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const fromMin = (m) => `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`

export function fmtTime(hhmm, lang = 'en') {
  const [h, m] = hhmm.split(':').map(Number)
  const h12 = ((h + 11) % 12) + 1
  if (lang === 'bn') {
    const part = h < 12 ? 'সকাল' : h < 15 ? 'দুপুর' : h < 18 ? 'বিকাল' : h < 20 ? 'সন্ধ্যা' : 'রাত'
    return `${part} ${h12}:${pad2(m)}`.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])
  }
  return `${h12}:${pad2(m)} ${h < 12 ? 'AM' : 'PM'}`
}

export function fmtDate(s, lang = 'en', opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!s) return ''
  const d = parseYmd(s.slice(0, 10))
  return d.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', opts)
}

// Settings from the database merged over the defaults, so missing keys never break slot maths.
export const mergeSettingsSafe = (x) => ({ ...DEFAULT_SETTINGS, ...(x || {}) })

function isClosed(dateStr, settings) {
  const d = parseYmd(dateStr)
  return settings.closedWeekdays.includes(d.getDay()) || settings.holidays.includes(dateStr)
}

export function bookableDates(settings) {
  const out = []
  const start = parseYmd(todayYmd())
  for (let i = 0; i < settings.bookingDaysAhead; i++) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const s = ymd(d)
    out.push({ date: s, closed: isClosed(s, settings) })
  }
  return out
}

// Returns [{ key, slots: ['10:00', …] }] with past slots for today removed.
export function slotsForDate(dateStr, settings) {
  if (isClosed(dateStr, settings)) return []
  const now = dhakaNow()
  const isToday = dateStr === ymd(now)
  const nowMin = now.getHours() * 60 + now.getMinutes() + 15
  return settings.sessions
    .filter((s) => s.enabled)
    .map((s) => {
      const slots = []
      for (let m = toMin(s.start); m + settings.slotMinutes <= toMin(s.end); m += settings.slotMinutes) {
        if (isToday && m < nowMin) continue
        slots.push(fromMin(m))
      }
      return { key: s.key, slots }
    })
}

export function normalizePhone(p) {
  const digits = String(p || '').replace(/\D/g, '')
  if (digits.startsWith('880')) return '+' + digits
  if (digits.startsWith('0') && digits.length === 11) return '+88' + digits
  return digits ? '+' + digits : ''
}
export const phoneValid = (p) => /^\+8801[3-9]\d{8}$/.test(normalizePhone(p))
export const waNumber = (p) => normalizePhone(p).replace('+', '')

export function icsFile({ title, date, time, minutes, location, description }) {
  const [y, mo, d] = date.split('-')
  const start = toMin(time)
  const s = `${y}${mo}${d}T${time.replace(':', '')}00`
  const e = `${y}${mo}${d}T${fromMin(start + minutes).replace(':', '')}00`
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DrRayhansDental//Booking//EN',
    'BEGIN:VTIMEZONE', 'TZID:Asia/Dhaka', 'BEGIN:STANDARD', 'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0600', 'TZOFFSETTO:+0600', 'END:STANDARD', 'END:VTIMEZONE',
    'BEGIN:VEVENT', `UID:${Date.now()}@drrayhansdental`, `DTSTART;TZID=Asia/Dhaka:${s}`,
    `DTEND;TZID=Asia/Dhaka:${e}`, `SUMMARY:${title}`, `LOCATION:${location}`,
    `DESCRIPTION:${description}`, 'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
}
