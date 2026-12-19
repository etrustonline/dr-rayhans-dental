import emailjs from '@emailjs/browser'
import { CONFIG, DEMO, patientLink } from './config'
import { CLINIC } from './clinic'
import { fmtDate, fmtTime, waNumber } from './slots'
import { db } from './db'

const ej = CONFIG.emailjs
export const emailReady = (template) => !DEMO && !!(ej.publicKey && ej.serviceId && template)
export const bookingEmailReady = () => emailReady(ej.bookingTemplate)

export async function sendBookingEmail(a) {
  if (!a.email || !emailReady(ej.bookingTemplate)) return false
  await emailjs.send(ej.serviceId, ej.bookingTemplate, {
    to_email: a.email,
    to_name: a.name,
    appt_code: a.code,
    appt_date: fmtDate(a.date, 'bn'),
    appt_time: `${fmtTime(a.time, 'bn')} (${fmtTime(a.time, 'en')})`,
    clinic_name: CLINIC.name,
    clinic_phone: CLINIC.phones.join(', '),
    clinic_address: CLINIC.address,
  }, { publicKey: ej.publicKey })
  return true
}

export async function sendBookingSms(code) {
  if (DEMO || !CONFIG.smsEnabled) return false
  await db.sendSms(code)
  return true
}

export async function sendRxEmail(rx, patient) {
  if (!patient?.email || !emailReady(ej.rxTemplate)) return false
  await emailjs.send(ej.serviceId, ej.rxTemplate, {
    to_email: patient.email,
    to_name: patient.name,
    patient_code: patient.code,
    rx_code: rx.code,
    rx_date: fmtDate(rx.visit_date, 'en'),
    portal_link: patientLink(patient),
    clinic_name: CLINIC.name,
    clinic_phone: CLINIC.phones.join(', '),
  }, { publicKey: ej.publicKey })
  return true
}

export function waLink(phone, text) {
  const n = phone ? waNumber(phone) : ''
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`
}

export function rxWhatsAppText(rx, patient) {
  return `আসসালামু আলাইকুম ${patient.name},\n${CLINIC.name} থেকে আপনার প্রেসক্রিপশন (${rx.code}, ${fmtDate(rx.visit_date, 'bn')})।\n\nপেশেন্ট আইডি: ${patient.code}\nঅনলাইনে প্রেসক্রিপশন ও টেস্ট রিপোর্ট: ${patientLink(patient)}\n(খুলতে আপনার মোবাইল নম্বরের শেষ ৪ অঙ্ক লাগবে)\n\n${CLINIC.taglineBn}\n${CLINIC.phones[0]}`
}
