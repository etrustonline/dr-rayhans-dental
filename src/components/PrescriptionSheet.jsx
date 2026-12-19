import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { CLINIC, DOCTORS, PAD_HOURS, PAD_WARNING } from '../lib/clinic'
import { fmtDate } from '../lib/slots'
import { patientLink } from '../lib/config'
import { printedParts } from '../lib/bilingual'

const LOGO = `${import.meta.env.BASE_URL}logo-mark.svg`

function DoctorBlock({ d, align }) {
  return (
    <div className={`rx-doc rx-doc-${align}`}>
      <div className="rx-doc-name">{d.name.replace('Dr. ', 'Dr.')}</div>
      {d.lines.map((l, i) => (
        <div key={i} className={`${l.b ? 'b' : ''} ${l.c ? 'c' : ''} ${l.big ? 'big' : ''}`}>{l.t}</div>
      ))}
    </div>
  )
}

const Field = ({ label, children, en = '' }) => (
  <div className={`rx-side-sec ${String(children ?? '').trim() || en ? 'has' : ''}`}>
    <div className="rx-side-label">{label}</div>
    <div className="rx-side-text">{children}</div>
    {en && <div className="rx-side-text rx-side-en" lang="en">{en}</div>}
  </div>
)

// An A4 sheet (794 × 1123 px) that mirrors the clinic's printed prescription pad.
const PrescriptionSheet = forwardRef(function PrescriptionSheet({ rx, patient }, ref) {
  const [qr, setQr] = useState('')
  const doctor = DOCTORS.find((d) => d.id === rx.doctor) || DOCTORS[0]
  useEffect(() => {
    if (!patient?.code) return
    QRCode.toDataURL(patientLink(patient), { margin: 0, width: 160, color: { dark: '#2d2a7a', light: '#ffffff00' } })
      .then(setQr).catch(() => setQr(''))
  }, [patient?.code, patient?.qr_token]) // eslint-disable-line react-hooks/exhaustive-deps

  // Fit the left column: shrink its text a little if needed, and as a last resort drop the hours box,
  // so long advice is never cut off.
  const side = useRef(null)
  const sideText = [rx.cc, rx.oe, rx.pmh, patient?.medical_history, rx.investigations, rx.treatment_plan, rx.advice, rx.treatment_done, rx.print_en].join('|')
  useLayoutEffect(() => {
    const el = side.current
    if (!el) return
    const fit = () => {
      el.classList.remove('rx-tight')
      let fs = 11.2
      el.style.setProperty('--side-fs', `${fs}px`)
      const over = () => el.scrollHeight > el.clientHeight + 1
      while (over() && fs > 9) { fs -= 0.4; el.style.setProperty('--side-fs', `${fs}px`) }
      if (over()) el.classList.add('rx-tight')
      while (over() && fs > 7.6) { fs -= 0.4; el.style.setProperty('--side-fs', `${fs}px`) }
    }
    fit()
    document.fonts?.ready?.then(fit)
  }, [sideText])

  const meds = (rx.medicines || []).filter((m) => m.name?.trim())
  const advice = printedParts(rx.advice, rx.print_en)
  const done = printedParts(rx.treatment_done, rx.print_en)
  const sexLabel = patient?.sex === 'F' ? 'F' : patient?.sex === 'M' ? 'M' : patient?.sex || ''

  return (
    <div className="rx-sheet" ref={ref}>
      <header className="rx-head">
        <DoctorBlock d={DOCTORS[0]} align="left" />
        <div className="rx-center">
          <div className="rx-logo-card">
            <img src={LOGO} alt="" />
            <div>
              <div className="rx-brand">Dr. Rayhan’s Dental</div>
              <div className="rx-tag">{CLINIC.taglineBn}</div>
            </div>
          </div>
          <div className="rx-address">
            <div>Address: 3rd Floor, Baitul Mamur Jame Masjid market</div>
            <div>Motijheel, AGB colony, Dhaka-1000</div>
            <div>Cell: {CLINIC.phones.join(', ')}</div>
            <div>E-mail: {CLINIC.email}</div>
          </div>
        </div>
        <DoctorBlock d={DOCTORS[1]} align="right" />
      </header>

      <div className="rx-body">
        <aside className="rx-side" ref={side}>
          <Field label="C/C:">{rx.cc}</Field>
          <Field label="O/E:">{rx.oe}</Field>
          <Field label="P/M/H:">{rx.pmh || patient?.medical_history}</Field>
          {String(rx.investigations || '').trim() && <Field label="Investigation:">{rx.investigations}</Field>}
          <Field label="চিকিৎসা পরিকল্পনা:">{rx.treatment_plan}</Field>
          <Field label="পরামর্শ:" en={advice.en}>{advice.bn}</Field>
          <Field label="যা করা হয়েছে:" en={done.en}>{done.bn}</Field>
          <div className="rx-hours">
            <div className="rx-hours-title">{PAD_HOURS.title}</div>
            <div className="rx-hours-box">
              {PAD_HOURS.lines.map((l, i) => <div key={i} className={i % 2 ? 'b' : ''}>{l}</div>)}
            </div>
          </div>
        </aside>

        <main className="rx-main">
          <img className="rx-watermark" src={LOGO} alt="" />
          <div className="rx-line">
            <span className="rx-k">Name :</span><span className="rx-v grow">{patient?.name}</span>
            <span className="rx-k">Age:</span><span className="rx-v w60">{patient?.age}</span>
            <span className="rx-k">Sex: {sexLabel ? '' : 'F / M'}</span><span className="rx-v w30">{sexLabel}</span>
            <span className="rx-k">Date:</span><span className="rx-v w100">{fmtDate(rx.visit_date, 'en', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
          </div>
          <div className="rx-ids">
            <span>Patient ID: <b>{patient?.code}</b></span>
            {rx.case?.code && <span>Case: <b>{rx.case.code}</b>{rx.case.title ? ` · ${rx.case.title}` : ''}</span>}
            {rx.code && <span>Rx No: <b>{rx.code}</b></span>}
            {patient?.phone && <span>Mobile: {patient.phone}</span>}
          </div>

          <div className="rx-symbol">℞</div>
          <ol className="rx-meds">
            {meds.map((m, i) => (
              <li key={i}>
                <div className="rx-med-name">{m.name}</div>
                <div className="rx-med-sig">
                  {[m.dose, m.timing, m.duration].filter(Boolean).join('  —  ')}
                </div>
                {m.note && <div className="rx-med-note">{m.note}</div>}
              </li>
            ))}
          </ol>

          <div className="rx-foot">
            <div className="rx-qr">
              {qr && <img src={qr} alt="" />}
              <span>Scan to view online</span>
            </div>
            <div className="rx-sign">
              {rx.next_visit && <div className="rx-next">পরবর্তী সাক্ষাৎ: <b>{fmtDate(rx.next_visit, 'bn')}</b></div>}
              <div className="rx-sign-line" />
              <div className="rx-sign-name">{doctor.name}</div>
              <div className="rx-sign-sub">{doctor.short.split(' · ')[0]}</div>
            </div>
          </div>
        </main>
      </div>

      <footer className="rx-warn">
        <span className="rx-warn-k">সতর্কতা:</span>
        <span>{PAD_WARNING}</span>
      </footer>
    </div>
  )
})

export default PrescriptionSheet
