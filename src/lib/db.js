// One data API for the whole app. With Supabase keys configured it talks to Supabase;
// without them it runs in DEMO mode on the browser's localStorage, so the site can be
// previewed and tested before any account is set up.
import { createClient } from '@supabase/supabase-js'
import { CONFIG, DEMO } from './config'
import { DEFAULT_SETTINGS, normalizePhone, todayYmd } from './slots'
import { SAMPLE_STORIES } from './samples'
import { orderRows, queueState, slotMin } from './queue'
import { cleanReportImage, latestByPatient, pendingTests } from './reports'

// Read before the client starts: the client clears the recovery token from the URL.
const RECOVERY_LINK = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash)

const supabase = DEMO ? null : createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey)

// Supabase Auth errors in plain Bangla for the login screen.
function authMessage(error) {
  const code = error?.code || ''
  const msg = error?.message || String(error)
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'ইমেইল বা পাসওয়ার্ড মেলেনি। আবার দেখে লিখুন।'
  if (code === 'email_address_not_authorized') return 'রিসেট ইমেইল পাঠানো যায়নি: এই সার্ভারের ইমেইল সার্ভিস এখনো চালু করা হয়নি। ওয়েবসাইট টিমকে জানান।'
  if (code === 'over_email_send_rate_limit' || /rate limit/i.test(msg)) return 'অল্প সময়ে অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'
  if (code === 'weak_password') return 'পাসওয়ার্ড দুর্বল। আরও লম্বা ও কঠিন পাসওয়ার্ড দিন।'
  if (code === 'same_password') return 'নতুন পাসওয়ার্ড আগেরটার মতো হতে পারবে না।'
  if (/session/i.test(msg) && /missing|expired/i.test(msg)) return 'রিসেট লিংকের মেয়াদ শেষ। আবার "পাসওয়ার্ড ভুলে গেছেন?" থেকে নতুন লিংক নিন।'
  return msg
}

export const RESERVED_NAME = 'ডাক্তারের জন্য সংরক্ষিত'
const inLine = (list) => orderRows(list.filter((a) => a.status !== 'cancelled' && a.name !== RESERVED_NAME))
const ACTIVE = ['pending', 'confirmed', 'serving']

const mergeSettings = (s) => ({ ...DEFAULT_SETTINGS, ...(s || {}) })
const last10 = (p) => String(p || '').replace(/\D/g, '').slice(-10)
const fromMinutes = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

/* ------------------------------------------------------------------ */
/* Supabase backend                                                    */
/* ------------------------------------------------------------------ */
function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

// Readable message from a failed server-function call.
async function fnError(error) {
  try { const j = await error.context?.json?.(); if (j?.error) return j.error } catch { /* keep message */ }
  return error.message
}
const rpcErr = ({ data, error }) => {
  if (error) { const m = error.message.match(/SLOT_TAKEN|NEEDS_LONGER|NOT_FOUND|NOT_CHANGEABLE|RATE_LIMIT|INVALID_[A-Z]+|CLOSED_DAY|PAST_TIME/); throw new Error(m ? m[0] : error.message) }
  return data
}
// Reports: photos are shrunk to ~1800 px JPEG before upload (keeps text readable, saves space); PDFs go as they are.
async function reportFile(file) {
  if (file.type === 'application/pdf') { if (file.size > 10 * 1024 * 1024) throw new Error('TOO_BIG'); return file }
  if (!/^image\//.test(file.type)) throw new Error('BAD_TYPE')
  const blob = await cleanReportImage(file)
  return new File([blob], 'report.jpg', { type: 'image/jpeg' })
}

// Report files left behind by a delete: removed from the private bucket 100 at a time.
// A file that fails to go stays private and is picked up by the next "delete all test data".
async function removeReportFiles(paths) {
  for (let i = 0; i < paths.length; i += 100) await supabase.storage.from('reports').remove(paths.slice(i, i + 100))
}

const remote = {
  async getSettings() {
    const data = check(await supabase.from('clinic_settings').select('data').eq('id', 1).maybeSingle())
    return mergeSettings(data?.data)
  },
  async saveSettings(s) {
    check(await supabase.from('clinic_settings').upsert({ id: 1, data: s }))
    return s
  },
  async getBookedSlots(date) {
    const rows = check(await supabase.rpc('get_booked_slots', { p_date: date })) || []
    return rows.map((r) => (typeof r === 'string' ? r : r.appt_time))
  },
  async bookAppointment(a) {
    const { data, error } = await supabase.rpc('book_appointment', {
      p_name: a.name, p_phone: normalizePhone(a.phone), p_email: a.email || null,
      p_date: a.date, p_time: a.time, p_service: a.service || null, p_note: a.note || null,
      p_age: Number(a.age), p_address: a.address,
    })
    if (error) {
      const m = error.message.match(/SLOT_TAKEN|NEEDS_LONGER|INVALID_[A-Z]+|CLOSED_DAY|PAST_TIME|TOO_MANY_BOOKINGS/)
      throw new Error(m ? m[0] : error.message)
    }
    return data
  },
  async listAppointments({ from, to } = {}) {
    let q = supabase.from('appointments').select('*').order('appt_date').order('appt_time')
    if (from) q = q.gte('appt_date', from)
    if (to) q = q.lte('appt_date', to)
    return check(await q)
  },
  // Staff reserve slots ahead (phone bookings, or simply keep a time free of online bookings).
  async reserveSlots(date, times, { name = '', phone = '', note = '' } = {}) {
    const done = [], taken = []
    for (const t of times) {
      const { data, error } = await supabase.from('appointments').insert({
        name: name.trim() || RESERVED_NAME, phone: phone ? normalizePhone(phone) : '—', appt_date: date, appt_time: t,
        status: 'confirmed', note: note.trim() || (name.trim() ? 'ফোনে বুকিং' : 'reserved'),
      }).select().single()
      if (error) { if (error.code === '23505') taken.push(t); else throw new Error(error.message) } else done.push(data)
    }
    return { done, taken }
  },
  async updateAppointment(id, patch) {
    return check(await supabase.from('appointments').update(patch).eq('id', id).select().single())
  },
  async listPatients(q = '') {
    let query = supabase.from('patients').select('*').order('created_at', { ascending: false }).limit(100)
    const s = q.trim().replace(/[%,()]/g, '')
    if (s) query = query.or(`name.ilike.%${s}%,phone.ilike.%${s}%,code.ilike.%${s}%`)
    return check(await query)
  },
  async getPatient(idOrCode) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrCode)
    const q = supabase.from('patients').select('*')
    return check(await (isUuid ? q.eq('id', idOrCode) : q.eq('code', String(idOrCode).trim().toUpperCase())).maybeSingle())
  },
  async findPatientByPhone(phone) {
    const rows = check(await supabase.from('patients').select('*').ilike('phone', `%${last10(phone)}`).limit(1))
    return rows[0] || null
  },
  async savePatient(p) {
    const row = { ...p, phone: normalizePhone(p.phone) }
    if (row.id) return check(await supabase.from('patients').update(row).eq('id', row.id).select().single())
    delete row.id
    return check(await supabase.from('patients').insert(row).select().single())
  },
  async listCases(patientId) {
    return check(await supabase.from('cases').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }))
  },
  async saveCase(c) {
    if (c.id) return check(await supabase.from('cases').update(c).eq('id', c.id).select().single())
    const row = { ...c }; delete row.id
    return check(await supabase.from('cases').insert(row).select().single())
  },
  async listPrescriptions({ patientId, limit = 100 } = {}) {
    let q = supabase.from('prescriptions').select('*, patient:patients(id,code,name,phone)').order('created_at', { ascending: false }).limit(limit)
    if (patientId) q = q.eq('patient_id', patientId)
    return check(await q)
  },
  async getPrescription(id) {
    return check(await supabase.from('prescriptions').select('*, patient:patients(*), case:cases(*)').eq('id', id).single())
  },
  async savePrescription(rx) {
    const row = { ...rx }
    delete row.patient; delete row.case
    if (row.id) return check(await supabase.from('prescriptions').update(row).eq('id', row.id).select().single())
    delete row.id
    return check(await supabase.from('prescriptions').insert(row).select().single())
  },
  async listStories({ all = false } = {}) {
    let q = supabase.from('stories').select('*').order('created_at', { ascending: false })
    if (!all) q = q.eq('published', true)
    return check(await q)
  },
  async getStory(id) {
    return check(await supabase.from('stories').select('*').eq('id', id).maybeSingle())
  },
  async saveStory(s) {
    if (s.id) return check(await supabase.from('stories').update(s).eq('id', s.id).select().single())
    const row = { ...s }; delete row.id
    return check(await supabase.from('stories').insert(row).select().single())
  },
  async deleteStory(id) {
    check(await supabase.from('stories').delete().eq('id', id))
  },
  async uploadImage(file, folder = 'stories') {
    const blob = await compressImage(file)
    const path = `${folder}/${crypto.randomUUID()}.jpg`
    check(await supabase.storage.from('media').upload(path, blob, { contentType: 'image/jpeg', upsert: false }))
    return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
  },
  async portalLookup(code, phone) { return remote.patientPortal({ code, digits: phone }) },
  // Public: today's line for the queue page, TV screen and site strip (no age, address or full number).
  async queueBoard() {
    const { data, error } = await supabase.rpc('queue_board')
    if (error) throw new Error(error.message)
    return data
  },
  async queueDay(day) { return check(await supabase.from('queue_days').select('*').eq('day', day).maybeSingle()) },
  async queueNext(absent = false) { return check(await supabase.rpc('queue_next', { p_absent: absent })) },
  async queueRecall() { check(await supabase.rpc('queue_recall')) },
  async queueMoreTime(minutes) { return check(await supabase.rpc('queue_more_time', { p_minutes: minutes })) },
  async queueMove(id, dir) { check(await supabase.rpc('queue_move', { p_id: id, p_dir: dir })) },
  async addWalkIn({ name, phone = '', note = '' }) {
    const { data, error } = await supabase.rpc('queue_add_walkin', { p_name: name, p_phone: phone ? normalizePhone(phone) : '', p_note: note })
    if (error) { const m = error.message.match(/INVALID_[A-Z]+/); throw new Error(m ? m[0] : error.message) }
    return data
  },
  async mySerial(phone) {
    const { data, error } = await supabase.rpc('my_serial', { p_phone: normalizePhone(phone) })
    if (error) { const m = error.message.match(/INVALID_PHONE/); throw new Error(m ? m[0] : error.message) }
    return data || []
  },
  async callPatient(id) { check(await supabase.rpc('call_patient', { p_id: id })) },
  async listBilling(patientId) {
    const bills = check(await supabase.from('bills').select('*, installments(*)').eq('patient_id', patientId).order('created_at', { ascending: false }))
    const payments = check(await supabase.from('payments').select('*').eq('patient_id', patientId).order('paid_at', { ascending: false }))
    return { bills, payments }
  },
  async listAllBilling() {
    const bills = check(await supabase.from('bills').select('*, installments(*), patient:patients(id,code,name,phone)').neq('status', 'cancelled').order('created_at', { ascending: false }).limit(3000))
    const payments = check(await supabase.from('payments').select('id, code, bill_id, patient_id, amount, method, paid_at, note, created_at, patient:patients(id,code,name,phone)').order('paid_at', { ascending: false }).limit(10000))
    return { bills, payments }
  },
  async saveBill(bill, installments) {
    const row = { ...bill }; delete row.installments; delete row.patient
    let saved
    if (row.id) saved = check(await supabase.from('bills').update(row).eq('id', row.id).select().single())
    else { delete row.id; saved = check(await supabase.from('bills').insert(row).select().single()) }
    check(await supabase.from('installments').delete().eq('bill_id', saved.id))
    if (installments?.length) check(await supabase.from('installments').insert(installments.map((it, i) => ({ bill_id: saved.id, seq: i + 1, amount: it.amount, due_date: it.due_date || null, due_label: it.due_label || '' }))))
    return saved
  },
  async addPayment(p) {
    const row = { ...p }; delete row.id
    return check(await supabase.from('payments').insert(row).select().single())
  },
  async deletePayment(id) { check(await supabase.from('payments').delete().eq('id', id)) },
  // ---- delete tools (doctor only; checked again in the database)
  async deletePrescription(id) { return check(await supabase.rpc('delete_prescription', { p_id: id })) },
  async deleteAppointment(id) { return check(await supabase.rpc('delete_appointment', { p_id: id })) },
  async deleteBill(id) { return check(await supabase.rpc('delete_bill', { p_id: id })) },
  async deletePatient(id) {
    const paths = check(await supabase.rpc('delete_patient', { p_id: id })) || []
    await removeReportFiles(paths)
    return true
  },
  async wipeTestData(confirm) {
    const paths = check(await supabase.rpc('wipe_test_data', { p_confirm: confirm })) || []
    await removeReportFiles(paths)
    return paths.length
  },
  async banglishAI(text, draft, kind = 'advice') {
    const { data, error } = await supabase.functions.invoke('visit-notes', { body: { text, draft, kind } })
    if (error) throw new Error(error.message)
    return data
  },
  async extractComplaints(blob) {
    const { data, error } = await supabase.functions.invoke('visit-notes', { body: blob, headers: { 'Content-Type': blob.type || 'audio/webm' } })
    if (error) {
      let msg = error.message
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* keep message */ }
      throw new Error(msg)
    }
    return data
  },
  async savePushSubscription(code, phone, endpoint, p256dh, auth) {
    const { error } = await supabase.rpc('save_push_subscription', { p_code: code, p_phone: normalizePhone(phone), p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth })
    if (error) throw new Error(error.message)
  },
  async sendSms(appointmentCode) {
    // Publishable keys go on the apikey header only (they are not JWTs).
    const r = await fetch(`${CONFIG.supabaseUrl}/functions/v1/send-sms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseKey },
      body: JSON.stringify({ appointment_code: appointmentCode }),
    })
    if (!r.ok) throw new Error(`SMS failed (${r.status})`)
  },
  // ---- medicine list (staff only)
  async listMedicines() {
    const all = []
    for (let from = 0; ; from += 1000) {
      const rows = check(await supabase.from('medicines').select('*').order('brand').order('generic').range(from, from + 999))
      all.push(...rows)
      if (rows.length < 1000) break
    }
    return all
  },
  async saveMedicine(m) {
    const row = { form: m.form || '', brand: m.brand || '', generic: m.generic || '', strength: m.strength || '', company: m.company || '',
      favorite: !!m.favorite, hidden: !!m.hidden, dose: m.dose || '', timing: m.timing || '', duration: m.duration || '', updated_at: new Date().toISOString() }
    if (m.id) return check(await supabase.from('medicines').update(row).eq('id', m.id).select().single())
    return check(await supabase.from('medicines').insert({ ...row, source: m.source || 'custom' }).select().single())
  },
  async deleteMedicine(id) { check(await supabase.from('medicines').delete().eq('id', id)) },
  async addMedicines(rows) {
    const out = []
    for (let i = 0; i < rows.length; i += 500) out.push(...check(await supabase.from('medicines').insert(rows.slice(i, i + 500)).select()))
    return out
  },
  // ---- auth
  // ---- roles: doctor (everything) or reception (no prescription/medicine/settings writes)
  async myRole() {
    const { data } = await supabase.auth.getSession()
    if (!data.session) return null
    const row = check(await supabase.from('staff').select('role').eq('user_id', data.session.user.id).maybeSingle())
    return row?.role || null
  },
  async staffAdmin(action, payload = {}) {
    const { data, error } = await supabase.functions.invoke('staff-admin', { body: { action, origin: window.location.origin, ...payload } })
    if (error) throw new Error(await fnError(error))
    return data
  },
  async listAudit({ limit = 200, table = '' } = {}) {
    let q = supabase.from('audit_log').select('*').order('id', { ascending: false }).limit(limit)
    if (table) q = q.eq('table_name', table)
    return check(await q)
  },
  // ---- the patient's own page (QR link + last 4 digits, or ID + mobile), through the patient-portal function
  async patientPortal({ token = '', code = '', digits = '' }) {
    const { data, error } = await supabase.functions.invoke('patient-portal', { body: { token, code: code.trim().toUpperCase(), digits } })
    if (error) {
      const status = error.context?.status
      if (status === 404) return null
      throw new Error(status === 429 ? 'RATE_LIMIT' : await fnError(error))
    }
    return data
  },
  async uploadReportAsPatient({ token = '', code = '', digits = '', file, testName = '', prescriptionId = '', note = '' }) {
    const f = await reportFile(file)
    const form = new FormData()
    Object.entries({ token, code, digits, test_name: testName, prescription_id: prescriptionId || '', note }).forEach(([k, v]) => form.append(k, v))
    form.append('file', f, f.name)
    const { error } = await supabase.functions.invoke('patient-portal', { body: form })
    if (error) throw new Error(error.context?.status === 429 ? 'RATE_LIMIT' : await fnError(error))
    return true
  },
  // ---- test reports (staff)
  async listReports(patientId) {
    const rows = check(await supabase.from('test_reports').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }))
    if (!rows.length) return rows
    const { data } = await supabase.storage.from('reports').createSignedUrls(rows.map((r) => r.file_path), 3600)
    const byPath = new Map((data || []).map((x) => [x.path, x.signedUrl]))
    return rows.map((r) => ({ ...r, url: byPath.get(r.file_path) || null }))
  },
  async uploadReport({ patientId, file, testName = '', prescriptionId = null, note = '' }) {
    const f = await reportFile(file)
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[f.type]
    if (!ext) throw new Error('BAD_TYPE')
    const path = `${patientId}/${crypto.randomUUID()}.${ext}`
    check(await supabase.storage.from('reports').upload(path, f, { contentType: f.type, upsert: false }))
    return check(await supabase.from('test_reports').insert({ patient_id: patientId, prescription_id: prescriptionId || null, test_name: testName.slice(0, 120), note, file_path: path, mime: f.type, size_bytes: f.size, source: 'staff' }).select().single())
  },
  async deleteReport(r) {
    check(await supabase.from('test_reports').delete().eq('id', r.id))
    await supabase.storage.from('reports').remove([r.file_path])
  },
  async markReportsSeen(patientId) {
    check(await supabase.from('test_reports').update({ seen_at: new Date().toISOString() }).eq('patient_id', patientId).is('seen_at', null).eq('source', 'patient'))
  },
  // Reports the doctor has not ticked yet (dashboard list)
  async unseenReports() {
    return check(await supabase.from('test_reports').select('id, test_name, created_at, source, ai_kind, patient:patients(id, code, name)').is('reviewed_at', null).order('created_at', { ascending: false }).limit(30))
  },
  async reviewReport(id, done, note = null, marks = null) { return check(await supabase.rpc('report_review', { p_id: id, p_done: done, p_note: note, p_marks: marks })) },
  async analyzeReport(id, force = false) {
    const { data, error } = await supabase.functions.invoke('report-ai', { body: { id, force } })
    if (error) throw new Error(error.context?.status === 503 ? 'NOT_CONFIGURED' : error.context?.status === 429 ? 'RATE_LIMIT' : await fnError(error))
    return data
  },
  // For today's line: which tests from each patient's last prescription still have no report.
  async pendingReports(appts) {
    const phones = [...new Set(appts.filter((a) => !a.patient_id && a.phone).map((a) => normalizePhone(a.phone)))]
    const pts = phones.length ? check(await supabase.from('patients').select('id, phone').in('phone', phones)) : []
    const byPhone = new Map(pts.map((p) => [last10(p.phone), p.id]))
    const pidOf = (a) => a.patient_id || byPhone.get(last10(a.phone || ''))
    const ids = [...new Set(appts.map(pidOf).filter(Boolean))]
    if (!ids.length) return {}
    const [rxs, reps] = await Promise.all([
      supabase.from('prescriptions').select('id, patient_id, investigations, visit_date, created_at').in('patient_id', ids).order('visit_date', { ascending: false }).order('created_at', { ascending: false }).then(check),
      supabase.from('test_reports').select('patient_id, test_name, created_at, prescription_id').in('patient_id', ids).then(check),
    ])
    const latest = latestByPatient(rxs)
    return Object.fromEntries(appts.map((a) => { const pid = pidOf(a); return [a.id, pid ? pendingTests(latest.get(pid), reps.filter((r) => r.patient_id === pid)) : []] }))
  },
  async patientNewQr(id) { return check(await supabase.rpc('patient_new_qr', { p_id: id })) },
  async getPatientByToken(token) { return check(await supabase.from('patients').select('*').eq('qr_token', token).maybeSingle()) },
  // ---- patients managing their own booking (booking number + mobile)
  async myBooking(code, phone) { return rpcErr(await supabase.rpc('my_booking', { p_code: code.trim().toUpperCase(), p_phone: normalizePhone(phone) })) },
  async cancelBooking(code, phone) { return rpcErr(await supabase.rpc('cancel_booking', { p_code: code.trim().toUpperCase(), p_phone: normalizePhone(phone) })) },
  async rescheduleBooking(code, phone, date, time) {
    return rpcErr(await supabase.rpc('reschedule_booking', { p_code: code.trim().toUpperCase(), p_phone: normalizePhone(phone), p_date: date, p_time: time }))
  },
  // ---- follow-ups: next visit due or missed, not yet booked
  async followups(days = 3) { return check(await supabase.rpc('followups', { p_days: days })) },
  async logFollowupCall(row) { return check(await supabase.from('followup_calls').insert(row).select().single()) },
  async signIn(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw new Error(authMessage(error))
    const ok = check(await supabase.rpc('is_staff'))
    if (!ok) { await supabase.auth.signOut(); throw new Error('এই অ্যাকাউন্টটি ক্লিনিক স্টাফ হিসেবে যুক্ত নয়।') }
  },
  async requestPasswordReset(email) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin` })
    if (error) throw new Error(authMessage(error))
  },
  async setNewPassword(password) {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(authMessage(error))
  },
  isRecoveryLink() { return RECOVERY_LINK },
  onPasswordRecovery(cb) {
    const { data } = supabase.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') cb() })
    return () => data.subscription.unsubscribe()
  },
  async signOut() { await supabase.auth.signOut() },
  async currentUser() {
    const { data } = await supabase.auth.getSession()
    if (!data.session) return null
    const ok = check(await supabase.rpc('is_staff'))
    return ok ? data.session.user : null
  },
}

/* ------------------------------------------------------------------ */
/* Demo backend (localStorage)                                          */
/* ------------------------------------------------------------------ */
const KEY = 'drd_demo_v1'
let mem = null
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()))
const nowIso = () => new Date().toISOString()
const newToken = () => uid().replace(/-/g, '')
const ensureTokens = (d) => { let changed = false; d.patients.forEach((p) => { if (!p.qr_token) { p.qr_token = newToken(); changed = true } }); if (changed) save() }

function seed() {
  const today = todayYmd()
  const p1 = { id: uid(), code: 'DRD-1001', name: 'Rahima Akter', age: 34, sex: 'F', phone: '+8801711000001', email: '', address: 'Motijheel, Dhaka', blood_group: 'B+', medical_history: 'No known drug allergy', notes: '', created_at: nowIso() }
  const p2 = { id: uid(), code: 'DRD-1002', name: 'Arian Hossain', age: 9, sex: 'M', phone: '+8801811000002', email: '', address: 'Shantinagar, Dhaka', blood_group: '', medical_history: '', notes: '', created_at: nowIso() }
  const c1 = { id: uid(), code: 'CS-2001', patient_id: p1.id, title: 'Lower right molar pain', chief_complaint: 'Pain in lower right back tooth for 5 days', status: 'ongoing', notes: '', created_at: nowIso() }
  const rx1 = {
    id: uid(), code: 'RX-3001', patient_id: p1.id, case_id: c1.id, doctor: 'rayhan', visit_date: today,
    cc: 'Pain in lower right back tooth for 5 days', oe: 'Deep caries in 46\nTender on percussion', pmh: 'Nothing significant',
    treatment_plan: 'RCT followed by crown in 46', advice: 'Soft diet for 2 days\nAvoid chewing on the right side',
    treatment_done: 'Access opening done in 46',
    medicines: [
      { name: 'Cap. Amoxicillin 500 mg', dose: '1+1+1', timing: 'খাবারের পরে', duration: '৫ দিন' },
      { name: 'Tab. Ketorolac 10 mg', dose: '1+0+1', timing: 'খাবারের পরে', duration: '৩ দিন' },
    ],
    next_visit: '', created_at: nowIso(),
  }
  return {
    settings: DEFAULT_SETTINGS,
    seq: { patient: 1002, case: 2001, rx: 3001, appt: 4001 },
    patients: [p1, p2],
    cases: [c1],
    prescriptions: [rx1],
    appointments: [
      { id: uid(), code: 'AP-4001', patient_id: p1.id, name: p1.name, phone: p1.phone, email: '', appt_date: today, appt_time: '18:00', service: 'rct', note: 'Follow-up', status: 'confirmed', created_at: nowIso() },
    ],
    stories: SAMPLE_STORIES.map((s) => ({ ...s, id: uid(), created_at: nowIso() })),
  }
}

function load() {
  if (mem) return mem
  try { mem = JSON.parse(localStorage.getItem(KEY)) } catch { mem = null }
  if (!mem) { mem = seed(); save() }
  ensureTokens(mem)
  return mem
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* storage may be full or blocked */ }
}
const nextCode = (kind, prefix) => { const d = load(); d.seq[kind] += 1; return `${prefix}-${d.seq[kind]}` }
const wait = (v) => new Promise((r) => setTimeout(() => r(structuredClone(v)), 120))

function upsert(table, row, kind, prefix) {
  const d = load()
  if (row.id) {
    const i = d[table].findIndex((r) => r.id === row.id)
    d[table][i] = { ...d[table][i], ...row }
    save(); return wait(d[table][i])
  }
  const r = { ...row, id: uid(), code: nextCode(kind, prefix), created_at: nowIso() }
  d[table].unshift(r); save(); return wait(r)
}

const local = {
  async getSettings() { return wait(mergeSettings(load().settings)) },
  async saveSettings(s) { load().settings = s; save(); return wait(s) },
  async getBookedSlots(date) {
    const slot = mergeSettings(load().settings).slotMinutes
    const out = new Set()
    for (const a of load().appointments.filter((x) => x.appt_date === date && x.status !== 'cancelled' && !x.walk_in)) {
      for (let m = 0; m < Math.max(a.duration_min || slot, slot); m += slot) out.add(fromMinutes(slotMin(a.appt_time) + m))
    }
    return wait([...out])
  },
  async reserveSlots(date, times, { name = '', phone = '', note = '' } = {}) {
    const d = load(); const done = [], taken = []
    for (const t of times) {
      if (d.appointments.some((x) => x.appt_date === date && x.appt_time === t && x.status !== 'cancelled')) { taken.push(t); continue }
      const row = { id: uid(), code: nextCode('appt', 'AP'), patient_id: null, name: name.trim() || RESERVED_NAME, phone: phone ? normalizePhone(phone) : '—', email: '', appt_date: date, appt_time: t, service: '', note: note.trim() || (name.trim() ? 'ফোনে বুকিং' : 'reserved'), status: 'confirmed', created_at: nowIso() }
      d.appointments.push(row); done.push(row)
    }
    save(); return wait({ done, taken })
  },
  async bookAppointment(a) {
    const d = load()
    const st = mergeSettings(d.settings), slot = st.slotMinutes
    const dur = Math.max(slot, Number(st.serviceMinutes?.[a.service]) || slot)
    const t = slotMin(a.time)
    const held = d.appointments.filter((x) => x.appt_date === a.date && x.status !== 'cancelled' && !x.walk_in)
      .map((x) => [slotMin(x.appt_time), slotMin(x.appt_time) + (x.duration_min || slot)])
    if (held.some(([s0, e0]) => s0 <= t && e0 > t)) throw new Error('SLOT_TAKEN')
    const session = st.sessions.find((x) => x.enabled && t >= slotMin(x.start) && t + slot <= slotMin(x.end))
    if (!session || t + dur > slotMin(session.end) || held.some(([s0, e0]) => s0 < t + dur && e0 > t)) throw new Error('NEEDS_LONGER')
    const phone = normalizePhone(a.phone)
    const pt = d.patients.find((p) => last10(p.phone) === last10(phone))
    const row = { id: uid(), code: nextCode('appt', 'AP'), patient_id: pt?.id || null, name: a.name, phone, email: a.email || '', age: Number(a.age) || null, address: a.address || '', appt_date: a.date, appt_time: a.time, service: a.service || '', note: a.note || '', status: 'pending', duration_min: dur > slot ? dur : null, created_at: nowIso() }
    d.appointments.push(row); save()
    return wait({ code: row.code, date: row.appt_date, time: row.appt_time, patient_code: pt?.code || null, minutes: dur })
  },
  async listBilling(patientId) {
    const d = load(); d.bills ||= []; d.installments ||= []; d.payments ||= []
    const bills = d.bills.filter((b) => b.patient_id === patientId).map((b) => ({ ...b, installments: d.installments.filter((i) => i.bill_id === b.id) }))
    return wait({ bills, payments: d.payments.filter((p) => p.patient_id === patientId).sort((a, b) => b.paid_at.localeCompare(a.paid_at)) })
  },
  async listAllBilling() {
    const d = load(); d.bills ||= []; d.installments ||= []; d.payments ||= []
    const pt = (id) => { const p = d.patients.find((x) => x.id === id); return p && { id: p.id, code: p.code, name: p.name, phone: p.phone } }
    return wait({ bills: d.bills.filter((b) => b.status !== 'cancelled').map((b) => ({ ...b, installments: d.installments.filter((i) => i.bill_id === b.id), patient: pt(b.patient_id) })), payments: [...d.payments].sort((a, b) => b.paid_at.localeCompare(a.paid_at)).map((p) => ({ ...p, patient: pt(p.patient_id) })) })
  },
  async saveBill(bill, installments) {
    const d = load(); d.bills ||= []; d.installments ||= []; d.seq.bill ||= 5000
    const row = { ...bill }; delete row.installments; delete row.patient
    let saved
    if (row.id) { const i = d.bills.findIndex((b) => b.id === row.id); d.bills[i] = saved = { ...d.bills[i], ...row } }
    else { d.seq.bill += 1; saved = { status: 'open', discount: 0, ...row, id: uid(), code: `BL-${d.seq.bill}`, created_at: nowIso() }; d.bills.unshift(saved) }
    d.installments = d.installments.filter((i) => i.bill_id !== saved.id).concat((installments || []).map((it, i) => ({ id: uid(), bill_id: saved.id, seq: i + 1, amount: it.amount, due_date: it.due_date || null, due_label: it.due_label || '' })))
    save(); return wait(saved)
  },
  async addPayment(p) {
    const d = load(); d.payments ||= []; d.seq.pay ||= 7000; d.seq.pay += 1
    const r = { ...p, id: uid(), code: `MR-${d.seq.pay}`, created_at: nowIso() }
    d.payments.unshift(r); save(); return wait(r)
  },
  async deletePayment(id) { const d = load(); d.payments = (d.payments || []).filter((p) => p.id !== id); save(); return wait(true) },
  async deletePrescription(id) { const d = load(); d.prescriptions = d.prescriptions.filter((r) => r.id !== id); (d.reports || []).forEach((r) => { if (r.prescription_id === id) r.prescription_id = null }); save(); return wait(true) },
  async deleteAppointment(id) { const d = load(); d.appointments = d.appointments.filter((a) => a.id !== id); save(); return wait(true) },
  async deleteBill(id) {
    const d = load()
    d.bills = (d.bills || []).filter((b) => b.id !== id); d.installments = (d.installments || []).filter((i) => i.bill_id !== id)
    d.payments = (d.payments || []).filter((p) => p.bill_id !== id); save(); return wait(true)
  },
  async deletePatient(id) {
    const d = load()
    if (!d.patients.some((p) => p.id === id)) throw new Error('NOT_FOUND')
    const billIds = new Set((d.bills || []).filter((b) => b.patient_id === id).map((b) => b.id))
    d.patients = d.patients.filter((p) => p.id !== id)
    for (const k of ['cases', 'prescriptions', 'bills', 'payments', 'reports', 'followupCalls']) d[k] = (d[k] || []).filter((r) => r.patient_id !== id)
    d.installments = (d.installments || []).filter((i) => !billIds.has(i.bill_id))
    d.appointments = d.appointments.filter((a) => a.patient_id !== id)
    save(); return wait(true)
  },
  async wipeTestData(confirm) {
    if (confirm !== 'DELETE') throw new Error('CONFIRM')
    const d = load(); const files = (d.reports || []).length
    Object.assign(d, { seq: { patient: 1000, case: 2000, rx: 3000, appt: 4000, bill: 5000, pay: 7000 }, patients: [], cases: [], prescriptions: [], appointments: [], bills: [], installments: [], payments: [], reports: [], followupCalls: [], queueDays: {}, audit: [] })
    save(); return wait(files)
  },
  async banglishAI(text, draft) {
    await new Promise((r) => setTimeout(r, 400))
    return { bn: draft, en: '(demo) English line from AI' }
  },
  async extractComplaints() {
    await new Promise((r) => setTimeout(r, 900))
    return { problems: ['নিচের বাঁ দিকের মাড়ির দাঁতে ৩ দিন ধরে ব্যথা', 'ঠান্ডা পানি খেলে শিরশির করে', 'রাতে ব্যথা বাড়ে, ঘুমাতে কষ্ট হয়'], transcript: '(ডেমো) রোগী বলেছেন: তিন দিন ধরে নিচের বাঁ দিকে ব্যথা, ঠান্ডা লাগলে শিরশির করে, রাতে ব্যথা বেশি।' }
  },
  async queueBoard() {
    mem = null // re-read storage: in the demo, the TV tab must see what the reception tab changed
    const d = load(), day = todayYmd(), q = (d.queueDays ||= {})[day] || {}
    return wait({
      day, now: nowIso(), slot: mergeSettings(d.settings).slotMinutes, busy_until: q.busy_until || null, announce_at: q.announce_at || null,
      items: inLine(d.appointments.filter((a) => a.appt_date === day)).map((a) => ({
        serial: a.serial, name: a.name, phone_end: /\d{3}$/.test(a.phone) ? a.phone.slice(-3) : '', time: a.appt_time, walk_in: !!a.walk_in,
        state: queueState(a.status), called_at: a.called_at || null, done_at: a.done_at || null, dur: a.duration_min || null,
      })),
    })
  },
  async mySerial(phone) {
    if (!/^1[3-9]\d{8}$/.test(last10(normalizePhone(phone)))) throw new Error('INVALID_PHONE')
    const today = todayYmd(), all = load().appointments.filter((a) => a.appt_date >= today)
    const out = []
    for (const date of [...new Set(all.map((a) => a.appt_date))].sort()) {
      const rows = inLine(all.filter((a) => a.appt_date === date))
      rows.forEach((a, i) => {
        if (last10(a.phone) !== last10(normalizePhone(phone)) || !ACTIVE.includes(a.status)) return
        out.push({ code: a.code, date, time: a.appt_time, serial: a.serial, state: a.status === 'serving' ? 'serving' : 'waiting',
          ahead: rows.slice(0, i).filter((r) => ACTIVE.includes(r.status)).length })
      })
    }
    return wait(out)
  },
  async queueDay(day) { return wait(((load().queueDays ||= {})[day]) || null) },
  async callPatient(id) {
    const d = load(); const a = d.appointments.find((x) => x.id === id); const now = nowIso()
    d.appointments.forEach((x) => { if (x.appt_date === a.appt_date && x.status === 'serving' && x.id !== id) { x.status = 'completed'; x.done_at = now } })
    Object.assign(a, { status: 'serving', called_at: now, done_at: null })
    Object.assign(((d.queueDays ||= {})[a.appt_date] ||= {}), { busy_until: null, announce_at: now })
    save(); return wait(true)
  },
  async queueNext(absent = false) {
    const d = load(), day = todayYmd(), now = nowIso()
    d.appointments.forEach((x) => { if (x.appt_date === day && x.status === 'serving') { x.status = absent ? 'no-show' : 'completed'; x.done_at = now } })
    const q = ((d.queueDays ||= {})[day] ||= {}); q.busy_until = null
    const next = inLine(d.appointments.filter((a) => a.appt_date === day)).find((a) => ['pending', 'confirmed'].includes(a.status))
    if (!next) { save(); return wait(null) }
    Object.assign(d.appointments.find((x) => x.id === next.id), { status: 'serving', called_at: now, done_at: null })
    q.announce_at = now; save()
    return wait({ id: next.id, serial: next.serial, name: next.name })
  },
  async queueRecall() { const d = load(); ((d.queueDays ||= {})[todayYmd()] ||= {}).announce_at = nowIso(); save(); return wait(true) },
  async queueMoreTime(minutes) {
    const d = load(); const until = minutes ? new Date(Date.now() + minutes * 60000).toISOString() : null
    ;((d.queueDays ||= {})[todayYmd()] ||= {}).busy_until = until; save(); return wait(until)
  },
  async queueMove(id, dir) {
    const d = load(), day = todayYmd()
    const rows = inLine(d.appointments.filter((a) => a.appt_date === day)).filter((a) => ['pending', 'confirmed'].includes(a.status))
    const i = rows.findIndex((a) => a.id === id), j = i + Math.sign(dir)
    if (i < 0 || j < 0 || j >= rows.length) return wait(true)
    const keys = rows.map((a) => a.key);
    [rows[i], rows[j]] = [rows[j], rows[i]]
    rows.forEach((a, k) => { d.appointments.find((x) => x.id === a.id).queue_key = keys[k] + (k + 1) * 0.001 })
    save(); return wait(true)
  },
  async addWalkIn({ name, phone = '', note = '' }) {
    if (String(name).trim().length < 2) throw new Error('INVALID_NAME')
    const ph = phone ? normalizePhone(phone) : ''
    if (ph && !/^1[3-9]\d{8}$/.test(last10(ph))) throw new Error('INVALID_PHONE')
    const d = load(), day = todayYmd()
    const dn = new Date(Date.now() + 6 * 3600e3), hh = String(dn.getUTCHours()).padStart(2, '0'), mm = String(dn.getUTCMinutes()).padStart(2, '0')
    const pt = ph && d.patients.find((p) => last10(p.phone) === last10(ph))
    const row = { id: uid(), code: nextCode('appt', 'AP'), patient_id: pt?.id || null, name: name.trim(), phone: ph || '—', email: '', appt_date: day, appt_time: `${hh}:${mm}`,
      service: '', note: note.trim() || 'সরাসরি এসেছেন', status: 'confirmed', walk_in: true, queue_key: dn.getUTCHours() * 60 + dn.getUTCMinutes() + 0.5, created_at: nowIso() }
    d.appointments.push(row); save()
    return wait({ id: row.id, code: row.code, serial: inLine(d.appointments.filter((a) => a.appt_date === day)).find((a) => a.id === row.id).serial })
  },
  async listAppointments({ from, to } = {}) {
    return wait(load().appointments
      .filter((a) => (!from || a.appt_date >= from) && (!to || a.appt_date <= to))
      .sort((x, y) => (x.appt_date + x.appt_time).localeCompare(y.appt_date + y.appt_time)))
  },
  async updateAppointment(id, patch) {
    const d = load(); const a = d.appointments.find((x) => x.id === id); Object.assign(a, patch); save(); return wait(a)
  },
  async listPatients(q = '') {
    const s = q.trim().toLowerCase()
    return wait(load().patients.filter((p) => !s || p.name.toLowerCase().includes(s) || p.phone.includes(s) || p.code.toLowerCase().includes(s)))
  },
  async getPatient(idOrCode) {
    const k = String(idOrCode).toUpperCase()
    return wait(load().patients.find((p) => p.id === idOrCode || p.code === k) || null)
  },
  async findPatientByPhone(phone) {
    return wait(load().patients.find((p) => last10(p.phone) === last10(phone)) || null)
  },
  async savePatient(p) { return upsert('patients', { ...p, phone: normalizePhone(p.phone), qr_token: p.qr_token || newToken() }, 'patient', 'DRD') },
  async listCases(patientId) { return wait(load().cases.filter((c) => c.patient_id === patientId)) },
  async saveCase(c) { return upsert('cases', c, 'case', 'CS') },
  async listPrescriptions({ patientId, limit = 100 } = {}) {
    const d = load()
    return wait(d.prescriptions.filter((r) => !patientId || r.patient_id === patientId).slice(0, limit)
      .map((r) => ({ ...r, patient: d.patients.find((p) => p.id === r.patient_id) })))
  },
  async getPrescription(id) {
    const d = load(); const r = d.prescriptions.find((x) => x.id === id)
    if (!r) throw new Error('Prescription not found')
    return wait({ ...r, patient: d.patients.find((p) => p.id === r.patient_id), case: d.cases.find((c) => c.id === r.case_id) || null })
  },
  async savePrescription(rx) {
    const row = { ...rx }; delete row.patient; delete row.case
    return upsert('prescriptions', row, 'rx', 'RX')
  },
  async listStories({ all = false } = {}) { return wait(load().stories.filter((s) => all || s.published)) },
  async getStory(id) { return wait(load().stories.find((s) => s.id === id) || null) },
  async saveStory(s) {
    const d = load()
    if (s.id) { const i = d.stories.findIndex((x) => x.id === s.id); d.stories[i] = { ...d.stories[i], ...s }; save(); return wait(d.stories[i]) }
    const r = { ...s, id: uid(), created_at: nowIso() }; d.stories.unshift(r); save(); return wait(r)
  },
  async deleteStory(id) { const d = load(); d.stories = d.stories.filter((s) => s.id !== id); save() },
  async uploadImage(file) {
    const blob = await compressImage(file, 900)
    return new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob) })
  },
  async portalLookup(code, phone) { return local.patientPortal({ code, digits: phone }) },
  async myRole() { try { return sessionStorage.getItem('drd_demo_auth') === 'reception' ? 'reception' : sessionStorage.getItem('drd_demo_auth') ? 'doctor' : null } catch { return null } },
  async staffAdmin(action, payload = {}) {
    const d = load()
    d.staff ||= [{ user_id: 'demo-doctor', name: 'Dr. Rayhan', role: 'doctor', email: 'admin@demo.com', active: true, me: true }, { user_id: 'demo-reception', name: 'Reception', role: 'reception', email: 'reception@demo.com', active: true }]
    if (action === 'add') {
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(payload.email || '')) throw new Error('INVALID_EMAIL')
      d.staff.push({ user_id: uid(), name: payload.name || '', role: payload.role, email: payload.email, active: true })
    }
    if (action === 'update') Object.assign(d.staff.find((x) => x.user_id === payload.user_id), payload)
    save()
    return wait(action === 'list' ? { staff: d.staff } : { ok: true, link: action === 'add' || action === 'link' ? `${window.location.origin}/admin#type=recovery&demo=1` : undefined })
  },
  async listAudit() { return wait((load().audit || []).slice().reverse()) },
  async patientPortal({ token = '', code = '', digits = '' }) {
    const d = load(); ensureTokens(d)
    const dg = String(digits).replace(/\D/g, '')
    const p = token ? d.patients.find((x) => x.qr_token === token && dg.length === 4 && last10(x.phone).endsWith(dg))
      : d.patients.find((x) => x.code === code.trim().toUpperCase() && dg.length >= 10 && last10(x.phone) === dg.slice(-10))
    if (!p) return wait(null)
    return wait({
      patient: p,
      prescriptions: d.prescriptions.filter((r) => r.patient_id === p.id).map((r) => ({ ...r, case: d.cases.find((c) => c.id === r.case_id) || null })),
      reports: (d.reports || []).filter((r) => r.patient_id === p.id).map((r) => ({ ...r, url: r.data })),
      review_url: mergeSettings(d.settings).googleReviewUrl || null,
    })
  },
  async uploadReportAsPatient({ token = '', code = '', digits = '', file, testName = '', prescriptionId = '', note = '' }) {
    const res = await local.patientPortal({ token, code, digits })
    if (!res) throw new Error('NOT_FOUND')
    return local.uploadReport({ patientId: res.patient.id, file, testName, prescriptionId, note, source: 'patient' })
  },
  async listReports(patientId) { return wait((load().reports || []).filter((r) => r.patient_id === patientId).map((r) => ({ ...r, url: r.data }))) },
  async uploadReport({ patientId, file, testName = '', prescriptionId = null, note = '', source = 'staff' }) {
    const f = await reportFile(file)
    const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(f) })
    const d = load()
    const row = { id: uid(), patient_id: patientId, prescription_id: prescriptionId || null, test_name: testName, note, mime: f.type, size_bytes: f.size, source, data, created_at: nowIso(), seen_at: null }
    ;(d.reports ||= []).unshift(row); save(); return wait(row)
  },
  async deleteReport(r) { const d = load(); d.reports = (d.reports || []).filter((x) => x.id !== r.id); save(); return wait(true) },
  async markReportsSeen(patientId) { const d = load(); (d.reports || []).forEach((r) => { if (r.patient_id === patientId && r.source === 'patient' && !r.seen_at) r.seen_at = nowIso() }); save(); return wait(true) },
  async unseenReports() {
    const d = load()
    return wait((d.reports || []).filter((r) => !r.reviewed_at).map((r) => ({ id: r.id, test_name: r.test_name, created_at: r.created_at, source: r.source, ai_kind: r.ai_kind, patient: d.patients.find((p) => p.id === r.patient_id) })))
  },
  async reviewReport(id, done, note = null, marks = null) {
    const d = load(); const r = (d.reports || []).find((x) => x.id === id)
    Object.assign(r, { reviewed_at: done ? nowIso() : null, reviewed_by: done ? 'demo' : null, doctor_note: note ?? r.doctor_note ?? '', doctor_marks: marks ?? r.doctor_marks ?? {}, seen_at: r.seen_at || nowIso() }); save(); return wait(r)
  },
  // Demo: no AI here, so a clearly marked sample draft shows what the doctor will see on the real site.
  async analyzeReport(id) {
    const d = load(); const r = (d.reports || []).find((x) => x.id === id)
    const xray = /x-?ray|opg|iopa|cbct|এক্স/i.test(r.test_name || '')
    Object.assign(r, xray
      ? { ai_kind: 'xray', ai_quality: 'good', ai_summary: '(ডেমো) ৪৬ নম্বর দাঁতের গোড়ায় কালো দাগ মনে হচ্ছে, সম্ভাব্য সংক্রমণ।\nনিশ্চিত হতে ডাক্তার নিজে এক্স-রে দেখবেন।', ai_findings: [{ name: '46', value: '', unit: '', range: '', flag: 'abnormal', note: 'গোড়ায় কালো দাগ, সম্ভাব্য' }] }
      : { ai_kind: 'lab', ai_quality: 'good', ai_summary: '(ডেমো) রক্তে সুগার বেশি: RBS 11.2 mmol/L (স্বাভাবিক < 7.8)।\nবাকি সব স্বাভাবিক।', ai_findings: [{ name: 'RBS', value: '11.2', unit: 'mmol/L', range: '< 7.8', flag: 'high', note: 'বেশি' }, { name: 'Hb', value: '13.1', unit: 'g/dL', range: '12–16', flag: 'normal', note: '' }] },
      { ai_at: nowIso(), ai_error: null })
    save(); await wait(true)
    return { kind: r.ai_kind, quality: r.ai_quality, summary: r.ai_summary, findings: r.ai_findings, at: r.ai_at }
  },
  async pendingReports(appts) {
    const d = load()
    const latest = latestByPatient([...d.prescriptions].sort((a, b) => String(b.visit_date).localeCompare(String(a.visit_date))))
    const pidOf = (a) => a.patient_id || d.patients.find((p) => last10(p.phone) === last10(a.phone || ''))?.id
    return wait(Object.fromEntries(appts.map((a) => { const pid = pidOf(a); return [a.id, pid ? pendingTests(latest.get(pid), (d.reports || []).filter((r) => r.patient_id === pid)) : []] })))
  },
  async patientNewQr(id) { const d = load(); const p = d.patients.find((x) => x.id === id); p.qr_token = newToken(); save(); return wait(p.qr_token) },
  async getPatientByToken(token) { const d = load(); ensureTokens(d); return wait(d.patients.find((p) => p.qr_token === token) || null) },
  async myBooking(code, phone) {
    const a = load().appointments.find((x) => x.code === code.trim().toUpperCase() && last10(x.phone) === last10(normalizePhone(phone)) && !x.walk_in && x.name !== RESERVED_NAME)
    if (!a) return wait(null)
    const start = Date.parse(`${a.appt_date}T${a.appt_time}:00+06:00`)
    return wait({ code: a.code, name: a.name, date: a.appt_date, time: a.appt_time, service: a.service, status: a.status, changeable: ['pending', 'confirmed'].includes(a.status) && start > Date.now() })
  },
  async cancelBooking(code, phone) {
    const b = await local.myBooking(code, phone)
    if (!b) throw new Error('NOT_FOUND')
    if (!b.changeable) throw new Error('NOT_CHANGEABLE')
    const d = load(); d.appointments.find((x) => x.code === b.code).status = 'cancelled'; save(); return wait(true)
  },
  async rescheduleBooking(code, phone, date, time) {
    const b = await local.myBooking(code, phone)
    if (!b) throw new Error('NOT_FOUND')
    if (!b.changeable) throw new Error('NOT_CHANGEABLE')
    const d = load(); const a = d.appointments.find((x) => x.code === b.code)
    const old = { ...a }; a.status = 'cancelled'
    try {
      await local.bookAppointment({ name: a.name, phone: a.phone, email: a.email, age: a.age, address: a.address, date, time, service: a.service, note: a.note })
    } catch (e) { Object.assign(a, old); save(); throw e }
    const made = d.appointments.pop(); d.seq.appt -= 1
    Object.assign(a, { appt_date: date, appt_time: time, status: 'pending', duration_min: made.duration_min, queue_key: null }); save()
    return wait({ code: a.code, date, time })
  },
  async followups(days = 3) {
    const d = load(), today = todayYmd(), lim = new Date(Date.parse(today) + days * 864e5).toISOString().slice(0, 10)
    const out = []
    for (const p of d.patients) {
      const r = d.prescriptions.filter((x) => x.patient_id === p.id).sort((x, y) => (y.visit_date + y.created_at).localeCompare(x.visit_date + x.created_at))[0]
      if (!r?.next_visit || r.next_visit > lim) continue
      const from = new Date(Date.parse(r.next_visit) - 3 * 864e5).toISOString().slice(0, 10)
      if (d.appointments.some((a) => a.status !== 'cancelled' && a.appt_date >= from && (a.patient_id === p.id || last10(a.phone) === last10(p.phone)))) continue
      const last = (d.followupCalls || []).filter((f) => f.patient_id === p.id && f.at > r.created_at).sort((x, y) => y.at.localeCompare(x.at))[0]
      out.push({ patient_id: p.id, code: p.code, name: p.name, phone: p.phone, prescription_id: r.id, rx_code: r.code, next_visit: r.next_visit,
        days_late: Math.round((Date.parse(today) - Date.parse(r.next_visit)) / 864e5), last_call: last ? { outcome: last.outcome, note: last.note, at: last.at } : null })
    }
    return wait(out.sort((x, y) => x.next_visit.localeCompare(y.next_visit)))
  },
  async logFollowupCall(row) { const d = load(); const r = { ...row, id: uid(), at: nowIso() }; (d.followupCalls ||= []).push(r); save(); return wait(r) },
  async sendSms() { /* demo: nothing is sent */ },
  async signIn(email, password) {
    const who = { 'admin@demo.com': 'doctor', 'reception@demo.com': 'reception' }[email.trim().toLowerCase()]
    if (!who || password !== 'demo1234') throw new Error('ডেমো লগইন: admin@demo.com (ডাক্তার) বা reception@demo.com (রিসেপশন), পাসওয়ার্ড demo1234')
    try { sessionStorage.setItem('drd_demo_auth', who) } catch { /* storage blocked */ }
  },
  async requestPasswordReset() { /* demo: nothing is sent */ },
  async setNewPassword() { /* demo: nothing to change */ },
  isRecoveryLink() { return /type=recovery/.test(window.location.hash) },
  onPasswordRecovery() { return () => {} },
  async signOut() { try { sessionStorage.removeItem('drd_demo_auth') } catch { /* storage blocked */ } },
  async currentUser() {
    try { const w = sessionStorage.getItem('drd_demo_auth'); return w ? { email: w === 'reception' ? 'reception@demo.com' : 'admin@demo.com' } : null } catch { return null }
  },
  async listMedicines() { return wait([...(load().medicines || [])]) },
  async saveMedicine(m) {
    const d = load(); d.medicines = d.medicines || []
    if (m.id) { d.medicines = d.medicines.map((x) => (x.id === m.id ? { ...x, ...m } : x)); save(); return wait(d.medicines.find((x) => x.id === m.id)) }
    const row = { source: 'custom', favorite: false, hidden: false, dose: '', timing: '', duration: '', ...m, id: crypto.randomUUID() }
    d.medicines.unshift(row); save(); return wait(row)
  },
  async deleteMedicine(id) { const d = load(); d.medicines = (d.medicines || []).filter((x) => x.id !== id); save() },
  async addMedicines(rows) {
    const d = load(); d.medicines = d.medicines || []
    const added = rows.map((r) => ({ favorite: false, hidden: false, dose: '', timing: '', duration: '', ...r, id: crypto.randomUUID() }))
    d.medicines.push(...added); save(); return wait(added)
  },
  resetDemo() { mem = seed(); save() },
}

export const db = DEMO ? local : remote

/* ------------------------------------------------------------------ */
async function compressImage(file, maxSide = 1400) {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url })
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale)
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85))
  } finally { URL.revokeObjectURL(url) }
}
