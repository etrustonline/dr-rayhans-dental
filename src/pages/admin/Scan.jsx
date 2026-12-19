import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../../lib/db'

// What the QR holds: the patient's private link (…/p/<token>), an older portal link
// (…/portal?id=DRD-1042) or a bare patient ID.
function codeFromScan(text) {
  const t = String(text || '').trim()
  try {
    const u = new URL(t)
    const tok = u.pathname.match(/^\/p\/([0-9a-f]{32})$/i)
    if (tok) return `TOKEN:${tok[1].toLowerCase()}`
    const id = u.searchParams.get('id')
    if (id) return id.toUpperCase()
  } catch { /* not a link */ }
  const m = t.toUpperCase().match(/DRD-\d+/)
  return m ? m[0] : t.toUpperCase()
}

export default function Scan() {
  const nav = useNavigate()
  const video = useRef(null)
  const canvas = useRef(null)
  const [state, setState] = useState('idle') // idle | live | denied | none
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const stream = useRef(null)
  const busy = useRef(false)

  const open = async (raw) => {
    const c = codeFromScan(raw)
    if (!c || busy.current) return
    busy.current = true
    setErr('')
    try {
      const p = c.startsWith('TOKEN:') ? await db.getPatientByToken(c.slice(6)) : await db.getPatient(c)
      if (p) { stop(); nav(`/admin/patients/${p.id}`) } else setErr(c.startsWith('TOKEN:') ? 'এই QR আর চালু নেই (নতুন QR দেওয়া হয়েছে) বা রোগী পাওয়া যায়নি' : `${c} — এই আইডিতে কোনো রোগী পাওয়া যায়নি`)
    } catch (e) { setErr(e.message) } finally { busy.current = false }
  }

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null }

  const start = async () => {
    setErr('')
    if (!navigator.mediaDevices?.getUserMedia) { setState('none'); return }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      stream.current = s
      video.current.srcObject = s
      video.current.setAttribute('playsinline', 'true')
      await video.current.play()
      setState('live')
    } catch { setState('denied') }
  }

  useEffect(() => {
    if (state !== 'live') return undefined
    let raf
    let jsQR
    let stopped = false
    import('jsqr').then((m) => { jsQR = m.default })
    const tick = () => {
      if (stopped) return
      const v = video.current
      if (jsQR && v && v.readyState === v.HAVE_ENOUGH_DATA) {
        const w = 480
        const h = Math.round((v.videoHeight / v.videoWidth) * w) || 360
        const c = canvas.current
        c.width = w; c.height = h
        const ctx = c.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(v, 0, 0, w, h)
        const found = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
        if (found?.data) { open(found.data); return }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { stopped = true; cancelAnimationFrame(raf) }
  }, [state]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => stop, [])

  return (
    <div>
      <h1 className="admin-h1">QR স্ক্যান</h1>
      <p className="muted">রোগীর QR কার্ড ক্যামেরার সামনে ধরুন — পাওয়া গেলেই প্রোফাইল খুলে যাবে। আইডি আর QR কখনো বদলায় না।</p>
      <div className="dash-grid">
        <div className="panel">
          <div className="scan-box">
            <video ref={video} muted className={state === 'live' ? '' : 'hidden-video'} />
            <canvas ref={canvas} hidden />
            {state === 'live' && <span className="scan-frame" aria-hidden="true" />}
            {state !== 'live' && (
              <div className="scan-idle">
                {state === 'denied' && <p>ক্যামেরার অনুমতি পাওয়া যায়নি। ব্রাউজারের সেটিংস থেকে ক্যামেরা চালু করুন, বা নিচে আইডি লিখুন।</p>}
                {state === 'none' && <p>এই ব্রাউজারে ক্যামেরা চালানো যাচ্ছে না। নিচে আইডি লিখুন।</p>}
                <button className="btn btn-primary" onClick={start}>ক্যামেরা চালু করুন</button>
              </div>
            )}
          </div>
          {state === 'live' && <button className="btn btn-ghost btn-sm mt" onClick={() => { stop(); setState('idle') }}>ক্যামেরা বন্ধ করুন</button>}
        </div>
        <div className="panel">
          <h3>অথবা আইডি লিখুন</h3>
          <form className="scan-manual" onSubmit={(e) => { e.preventDefault(); open(code) }}>
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="DRD-1042" aria-label="পেশেন্ট আইডি" />
            <button className="btn btn-primary">খুঁজুন</button>
          </form>
          {err && <p className="err">{err}</p>}
          <p className="muted sm">কার্ড হারালে রোগীর তালিকা থেকে নাম বা মোবাইল নম্বর দিয়ে খুঁজে নতুন কার্ড প্রিন্ট করুন — আইডি একই থাকবে।</p>
        </div>
      </div>
    </div>
  )
}
