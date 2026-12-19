import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { patientLink } from '../lib/config'
import { useLang } from '../lib/i18n'
import { LOGO_SRC } from '../components/ui'
import { SIcon } from './kit'

// The patient's permanent card: the QR holds their private link (/p/<random token>).
// Opening it still needs the last 4 digits of their mobile, or a staff login (admin).
export default function QrCard({ patient, actions = true }) {
  const { lang } = useLang()
  const [src, setSrc] = useState('')
  const card = useRef(null)
  useEffect(() => {
    QRCode.toDataURL(patientLink(patient), { margin: 0, width: 240, color: { dark: '#0f1e3d', light: '#ffffff' } }).then(setSrc).catch(() => setSrc(''))
  }, [patient.code, patient.qr_token]) // eslint-disable-line react-hooks/exhaustive-deps
  const phone = String(patient.phone || '').replace(/^\+?880/, '0')
  const masked = phone.length > 6 ? `${phone.slice(0, 5)}-XXX${phone.slice(-3)}` : phone
  const download = async () => {
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(card.current, { scale: 3, backgroundColor: null })
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `${patient.code}-card.png`
    a.click()
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <div ref={card} className="w-[340px] max-w-full overflow-hidden rounded-[20px] border border-[#e3e8f0] bg-white text-[#0f1e3d] shadow-[0_18px_40px_-24px_rgba(15,30,61,.45)]" style={{ colorScheme: 'light' }}>
        <div className="flex items-center gap-2.5 bg-[#0f1e3d] px-[18px] py-3.5 text-white">
          <img src={LOGO_SRC} alt="" className="h-8 w-8 rounded-lg bg-white p-[3px]" />
          <div className="leading-tight"><strong className="font-en text-[15px]">Dr. Rayhan's Dental</strong><div className="text-xs text-[#c9d4ea]">রোগীর কার্ড · Patient Card</div></div>
        </div>
        <div className="flex items-center gap-3.5 px-[18px] py-4">
          {src ? <img src={src} alt={lang === 'bn' ? 'রোগীর QR কোড' : 'Patient QR code'} className="h-[104px] w-[104px]" /> : <div className="h-[104px] w-[104px] bg-[#eaf2fd]" />}
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs text-[#4b5875]">পেশেন্ট আইডি · Patient ID</span>
            <strong className="font-en text-[22px]">{patient.code}</strong>
            <span className="truncate text-[14.5px] font-semibold">{patient.name}</span>
            {masked && <span className="font-en text-[12.5px] text-[#4b5875]">{masked}</span>}
          </div>
        </div>
        <div className="border-t border-dashed border-[#e3e8f0] px-[18px] py-2.5 text-xs text-[#4b5875]">প্রতিবার আসার সময় এই কার্ড বা QR দেখান · Show this card at every visit</div>
      </div>
      {actions && (
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={download} className="s-btn s-btn-ghost !min-h-10 text-sm"><SIcon name="arrow" size={16} />{lang === 'bn' ? 'কার্ড ডাউনলোড' : 'Download card'}</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(`${patient.name} · ${patient.code}\n${patientLink(patient)}\n(খুলতে মোবাইল নম্বরের শেষ ৪ অঙ্ক লাগবে)`)}`} target="_blank" rel="noreferrer" className="s-btn !min-h-10 bg-[#11804a] text-sm !text-white"><SIcon name="wa" size={16} />WhatsApp</a>
        </div>
      )}
    </div>
  )
}
