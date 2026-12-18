import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLang } from '../lib/i18n'
import { db } from '../lib/db'
import { fmtDate } from '../lib/slots'
import { sheetToPdf, downloadBlob, sharePdf } from '../lib/pdf'
import PrescriptionSheet from '../components/PrescriptionSheet'
import { FitSheet } from '../components/ui'
import { Icon, ToothMascot } from '../components/Illustrations'
import QrCard from '../site/QrCard'

export default function Portal() {
  const { t, lang } = useLang()
  const [params] = useSearchParams()
  const [code, setCode] = useState(params.get('id') || '')
  const [phone, setPhone] = useState('')
  const [res, setRes] = useState(undefined)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(null)

  const go = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { setRes(await db.portalLookup(code, phone)) } catch { setRes(null) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <div className="page-hero">
        <div className="wrap portal-hero">
          <div>
            <span className="kicker">Patient portal</span>
            <h1>{t('portal_title')}</h1>
            <p className="muted">{t('portal_sub')}</p>
          </div>
          <ToothMascot size={110} prop="shield" />
        </div>
      </div>
      <div className="wrap section-sm">
        <form className="portal-form book-card" onSubmit={go}>
          <label>{t('portal_id')}<input value={code} onChange={(e) => setCode(e.target.value)} required placeholder="DRD-1001" /></label>
          <label>{t('portal_phone')}<input value={phone} onChange={(e) => setPhone(e.target.value)} required inputMode="tel" placeholder="01XXXXXXXXX" /></label>
          <button className="btn btn-primary" disabled={busy}><Icon name="search" size={18} /> {busy ? '…' : t('portal_go')}</button>
        </form>

        {res === null && <div className="err mt">{t('portal_none')}</div>}
        {res && (
          <div className="portal-res">
            <div className="pt-card">
              <div className="pt-avatar">{res.patient.name[0]}</div>
              <div>
                <h3>{res.patient.name}</h3>
                <div className="muted">{[res.patient.code, res.patient.age && `${res.patient.age} y`, res.patient.sex].filter(Boolean).join(' · ')}</div>
              </div>
            </div>
            <div style={{ margin: '1.2rem 0 1.6rem' }}><QrCard patient={res.patient} /></div>
            <h3>{t('portal_rx')} ({res.prescriptions.length})</h3>
            {res.prescriptions.length === 0 && <p className="muted">—</p>}
            {res.prescriptions.map((rx) => (
              <div key={rx.id} className="rx-row">
                <div>
                  <b>{rx.code}</b> · {fmtDate(rx.visit_date, lang)}
                  <div className="muted sm">{rx.case?.title || rx.cc?.split('\n')[0]}</div>
                </div>
                <button className="btn btn-outline btn-sm" onClick={() => setOpen(open === rx.id ? null : rx.id)}>
                  {open === rx.id ? 'Hide' : 'View'}
                </button>
                {open === rx.id && <PortalSheet rx={rx} patient={res.patient} />}
              </div>
            ))}
          </div>
        )}
      </div>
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
