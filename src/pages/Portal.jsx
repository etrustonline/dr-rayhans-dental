import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useLang, toBnDigits } from '../lib/i18n'
import { db } from '../lib/db'
import { fmtDate } from '../lib/slots'
import { sheetToPdf, downloadBlob, sharePdf } from '../lib/pdf'
import PrescriptionSheet from '../components/PrescriptionSheet'
import { FitSheet } from '../components/ui'
import { Icon, ToothMascot } from '../components/Illustrations'
import QrCard from '../site/QrCard'
import { testsOf } from '../lib/reports'
import ReportPicker, { uploadEach } from '../components/ReportPicker'

// Tests the doctor asked for, one per line in the prescription ("OPG X-ray", "CBC"…).
const sameTest = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase()

// The patient's own page.
//   /p/<token>       the QR link on their card and prescriptions: + last 4 digits of the mobile
//   /portal?id=…     the older way: patient ID + full mobile number
export default function Portal() {
  const { t, lang } = useLang()
  const bn = lang === 'bn'
  const { token = '' } = useParams()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('id') || '')
  const [digits, setDigits] = useState(() => { try { return sessionStorage.getItem(`drd_p_${token}`) || '' } catch { return '' } })
  const [res, setRes] = useState(undefined)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null)

  const creds = token ? { token, digits } : { code, digits }
  const load = useCallback(async (e) => {
    e?.preventDefault(); setBusy(true); setErr('')
    try {
      const r = await db.patientPortal(creds)
      setRes(r)
      if (r && token) try { sessionStorage.setItem(`drd_p_${token}`, digits) } catch { /* private mode */ }
    } catch (ex) {
      setRes(undefined)
      setErr(ex.message === 'RATE_LIMIT' ? (bn ? 'অনেকবার ভুল হয়েছে। এক ঘণ্টা পরে আবার চেষ্টা করুন, বা ক্লিনিকে ফোন করুন।' : 'Too many wrong tries. Please try again in an hour, or call the clinic.') : (bn ? 'এখন খোলা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।' : 'Could not open right now. Please try again.'))
    } finally { setBusy(false) }
  }, [creds.token, creds.code, digits, bn]) // eslint-disable-line react-hooks/exhaustive-deps
  // Same tab, same link: open again without asking for the digits.
  useEffect(() => { if (token && digits.length === 4) load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const tests = res ? res.prescriptions.slice(0, 3).flatMap((rx) => testsOf(rx).map((name) => ({ name, rx }))) : []
  const N = (x) => (bn ? toBnDigits(String(x)) : String(x))

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap portal-hero">
          <div>
            <span className="kicker">{bn ? 'রোগীর পাতা' : 'Patient page'}</span>
            <h1>{bn ? 'আমার প্রেসক্রিপশন ও রিপোর্ট' : 'My prescriptions & reports'}</h1>
            <p className="muted">{token
              ? (bn ? 'আপনার কার্ডের QR থেকে এসেছেন। খুলতে আপনার মোবাইল নম্বরের শেষ ৪ অঙ্ক দিন।' : 'You came from your card. Enter the last 4 digits of your mobile number to open.')
              : t('portal_sub')}</p>
          </div>
          <ToothMascot size={110} prop="shield" />
        </div>
      </div>
      <div className="wrap section-sm">
        {!res && (
          <form className="portal-form book-card" onSubmit={load}>
            {!token && <label>{t('portal_id')}<input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="DRD-1001" /></label>}
            <label>{token ? (bn ? 'মোবাইল নম্বরের শেষ ৪ অঙ্ক' : 'Last 4 digits of your mobile') : t('portal_phone')}
              <input value={digits} onChange={(e) => setDigits(e.target.value.replace(/[^\d০-৯]/g, '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)))}
                required inputMode="numeric" autoComplete="off" maxLength={token ? 4 : 14} placeholder={token ? '••••' : '01XXXXXXXXX'} className={token ? 'digits4' : ''} />
            </label>
            <button className="btn btn-primary" disabled={busy || (token && digits.length !== 4)}><Icon name="search" size={18} /> {busy ? '…' : t('portal_go')}</button>
          </form>
        )}
        {err && <div className="err mt">{err}</div>}
        {res === null && <div className="err mt">{token ? (bn ? 'নম্বর মেলেনি। কার্ডে যে মোবাইল নম্বর দেওয়া আছে তার শেষ ৪ অঙ্ক দিন।' : 'That did not match. Use the last 4 digits of the mobile number on your card.') : t('portal_none')}</div>}

        {res && (
          <div className="portal-res">
            <div className="pt-card">
              <div className="pt-avatar">{res.patient.name[0]}</div>
              <div>
                <h3>{res.patient.name}</h3>
                <div className="muted">{[res.patient.code, res.patient.age && `${N(res.patient.age)} ${bn ? 'বছর' : 'y'}`, res.patient.sex].filter(Boolean).join(' · ')}</div>
              </div>
            </div>

            {tests.length > 0 && (
              <section className="portal-tests">
                <h3>{bn ? 'ডাক্তার যে পরীক্ষাগুলো দিয়েছেন' : 'Tests the doctor asked for'}</h3>
                <p className="muted sm">{bn ? 'পরীক্ষা করিয়ে রিপোর্টের ছবি বা PDF এখানে দিন, ডাক্তার পরের ভিজিটের আগেই দেখে নেবেন।' : 'Upload a photo or PDF of each report; the doctor sees it before your next visit.'}</p>
                <ul>
                  {tests.map(({ name, rx }) => {
                    const done = res.reports.some((r) => sameTest(r.test_name, name))
                    return (
                      <li key={`${rx.id}-${name}`} className={done ? 'done' : ''}>
                        <span><b>{name}</b><small>{fmtDate(rx.visit_date, lang)} · {rx.code}</small></span>
                        {done ? <span className="pill pill-ok"><Icon name="check" size={14} /> {bn ? 'রিপোর্ট দেওয়া হয়েছে' : 'Report sent'}</span>
                          : <ReportUpload creds={creds} testName={name} prescriptionId={rx.id} onDone={load} compact />}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            <section className="portal-reports">
              <div className="row-between"><h3>{bn ? 'টেস্ট রিপোর্ট' : 'Test reports'} ({N(res.reports.length)})</h3></div>
              {res.reports.length === 0 && <p className="muted">{bn ? 'এখনো কোনো রিপোর্ট নেই।' : 'No reports yet.'}</p>}
              <ReportGrid reports={res.reports} lang={lang} />
              <details className="portal-upload-other">
                <summary>{bn ? 'অন্য কোনো রিপোর্ট দিন' : 'Add another report'}</summary>
                <ReportUpload creds={creds} onDone={load} askName />
              </details>
            </section>

            <h3>{t('portal_rx')} ({N(res.prescriptions.length)})</h3>
            {res.prescriptions.length === 0 && <p className="muted">—</p>}
            {res.prescriptions.map((rx) => (
              <div key={rx.id} className="rx-row">
                <div>
                  <b>{rx.code}</b> · {fmtDate(rx.visit_date, lang)}
                  <div className="muted sm">{rx.case?.title || rx.cc?.split('\n')[0]}</div>
                  {rx.next_visit && <div className="sm next-visit"><Icon name="cal" size={14} /> {bn ? 'পরের ভিজিট' : 'Next visit'}: {fmtDate(rx.next_visit, lang)}</div>}
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => setOpen(open === rx.id ? null : rx.id)}>
                  {open === rx.id ? (bn ? 'বন্ধ করুন' : 'Hide') : (bn ? 'দেখুন' : 'View')}
                </button>
                {open === rx.id && <PortalSheet rx={rx} patient={res.patient} />}
              </div>
            ))}

            <div className="portal-actions">
              <Link to="/book" className="btn btn-primary"><Icon name="cal" size={18} /> {bn ? 'পরের সিরিয়াল নিন' : 'Book next visit'}</Link>
              <Link to="/my-booking" className="btn btn-outline">{bn ? 'আমার বুকিং বদলান / বাতিল' : 'Change or cancel my booking'}</Link>
            </div>

            {res.review_url && res.prescriptions.length > 0 && (
              <div className="review-card">
                <div><b>{bn ? 'আমাদের সেবা কেমন লাগলো?' : 'How was your visit?'}</b>
                  <p className="muted sm">{bn ? 'Google-এ একটা রিভিউ দিলে অন্য রোগীরা আমাদের খুঁজে পান। এক মিনিট লাগে।' : 'A Google review helps other patients find us. It takes a minute.'}</p></div>
                <a className="btn btn-primary" href={res.review_url} target="_blank" rel="noreferrer">⭐ {bn ? 'Google-এ রিভিউ দিন' : 'Review on Google'}</a>
              </div>
            )}

            <div style={{ margin: '1.6rem 0 .6rem' }}><QrCard patient={res.patient} /></div>
          </div>
        )}
      </div>
    </div>
  )
}

function ReportGrid({ reports, lang }) {
  const bn = lang === 'bn'
  if (!reports.length) return null
  return (
    <ul className="report-grid">
      {reports.map((r) => (
        <li key={r.id}>
          <a href={r.url || '#'} target="_blank" rel="noreferrer" className="report-thumb" aria-label={r.test_name || (bn ? 'রিপোর্ট দেখুন' : 'Open report')}>
            {r.mime === 'application/pdf' ? <span className="report-pdf">PDF</span> : r.url ? <img src={r.url} alt="" loading="lazy" /> : <span className="report-pdf">?</span>}
          </a>
          <div className="report-meta">
            <b>{r.test_name || (bn ? 'রিপোর্ট' : 'Report')}</b>
            <small>{fmtDate(String(r.created_at).slice(0, 10), lang)} · {r.source === 'patient' ? (bn ? 'রোগী দিয়েছেন' : 'from patient') : (bn ? 'ক্লিনিক' : 'clinic')}</small>
            {r.note && <small>{r.note}</small>}
            {(r.reviewed || r.reviewed_at) && <small className="report-ok">{bn ? 'ডাক্তার দেখেছেন ✓' : 'Seen by the doctor ✓'}</small>}
          </div>
        </li>
      ))}
    </ul>
  )
}

// Take a photo with the camera, or choose photos / PDFs (several at once), up to 10 MB each.
// Photos are cleaned up a little and shrunk before upload.
function ReportUpload({ creds, testName = '', prescriptionId = '', onDone, compact = false, askName = false }) {
  const { lang } = useLang()
  const bn = lang === 'bn'
  const num = (n) => (bn ? String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]) : String(n))
  const [name, setName] = useState(testName)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [msg, setMsg] = useState('')
  const ERR = { TOO_BIG: bn ? 'ফাইল ১০ MB-এর বেশি।' : 'File is over 10 MB.', BAD_TYPE: bn ? 'শুধু ছবি বা PDF দেওয়া যাবে।' : 'Only photos or PDF.', RATE_LIMIT: bn ? 'আজ আর রিপোর্ট দেওয়া যাবে না, কাল আবার চেষ্টা করুন।' : 'Daily limit reached, try tomorrow.' }
  const send = async (files) => {
    if (askName && !name.trim()) { setMsg(bn ? 'কোন পরীক্ষার রিপোর্ট, আগে লিখুন।' : 'Write which test this is first.'); return }
    setBusy(true); setMsg('')
    const { done, failed } = await uploadEach(files, (file) => db.uploadReportAsPatient({ ...creds, file, testName: name.trim(), prescriptionId }),
      (i, n) => setProgress(n > 1 ? (bn ? `${num(n)}টার ${num(i)} নম্বর পাঠানো হচ্ছে…` : `Sending ${i} of ${n}…`) : (bn ? 'পাঠানো হচ্ছে…' : 'Sending…')))
    setBusy(false); setProgress('')
    if (failed.length) setMsg((done.length ? (bn ? `${num(done.length)}টা পাঠানো হয়েছে। ` : `${done.length} sent. `) : '') + (ERR[failed[0].error] || (bn ? 'কিছু ফাইল পাঠানো যায়নি, আবার চেষ্টা করুন।' : 'Some files could not be sent, please try again.')))
    else setMsg(bn ? `${num(done.length)}টা রিপোর্ট পাঠানো হয়েছে। ধন্যবাদ!` : `${done.length} report(s) sent. Thank you!`)
    if (done.length) onDone?.()
  }
  return (
    <div className={compact ? 'report-up compact' : 'report-up'}>
      {askName && <label>{bn ? 'কোন পরীক্ষা' : 'Which test'}<input value={name} onChange={(e) => setName(e.target.value)} placeholder={bn ? 'যেমন: OPG X-ray' : 'e.g. OPG X-ray'} maxLength={120} /></label>}
      <ReportPicker onFiles={send} busy={busy} progress={progress} bn={bn} />
      {msg && <small className="report-msg" role="status">{msg}</small>}
    </div>
  )
}

function PortalSheet({ rx, patient }) {
  const ref = useRef(null)
  const [busy, setBusy] = useState(false)
  const pdf = async (share) => {
    setBusy(true)
    try {
      const blob = await sheetToPdf(ref.current)
      const name = `${patient.code}-${rx.code}.pdf`
      if (!(share && (await sharePdf(blob, name, rx.code)))) downloadBlob(blob, name)
    } finally { setBusy(false) }
  }
  return (
    <div className="portal-sheet">
      <div className="sheet-actions">
        <button className="btn btn-primary btn-sm" onClick={() => pdf(false)} disabled={busy}><Icon name="download" size={16} /> PDF</button>
        <button className="btn btn-glass btn-sm" onClick={() => pdf(true)} disabled={busy}><Icon name="share" size={16} /> Share</button>
        <button className="btn btn-glass btn-sm" onClick={() => window.print()}><Icon name="print" size={16} /> Print</button>
      </div>
      <FitSheet><div className="print-area"><PrescriptionSheet ref={ref} rx={rx} patient={patient} /></div></FitSheet>
    </div>
  )
}
