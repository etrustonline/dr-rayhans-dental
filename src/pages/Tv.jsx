import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { db } from '../lib/db'
import { withEta } from '../lib/queue'
import { fmtTime, todayYmd, fmtDate } from '../lib/slots'
import { toBnDigits } from '../lib/i18n'
import { LOGO_SRC } from '../components/ui'
import { CLINIC } from '../lib/clinic'
import '../tv.css'

const N = (x) => toBnDigits(String(x))
// Walk-ins show their number with a small "সরাসরি" tag so the number stays big.
const label = (s) => (String(s).startsWith('W') ? <span className="tv-walk"><small>সরাসরি</small>{N(String(s).slice(1))}</span> : N(s))
const enLabel = (s) => (String(s).startsWith('W') ? `Walk-in ${String(s).slice(1)}` : String(s))

// Two-note "ding-dong" made in the browser, so no sound file is needed.
function chime(ctx) {
  if (!ctx) return
  const now = ctx.currentTime
  ;[[784, 0], [587, 0.45]].forEach(([f, at]) => {
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = f
    g.gain.setValueAtTime(0.0001, now + at)
    g.gain.exponentialRampToValueAtTime(0.5, now + at + 0.03)
    g.gain.exponentialRampToValueAtTime(0.0001, now + at + 1.2)
    o.connect(g).connect(ctx.destination); o.start(now + at); o.stop(now + at + 1.3)
  })
}

// Waiting-room screen: open drrayhansdental…/tv on any smart TV, tablet, phone or computer.
// No login. Shows only serial, name and times, like the public queue page.
export default function Tv() {
  const [raw, setRaw] = useState(null)
  const [offline, setOffline] = useState(false)
  const [clock, setClock] = useState(Date.now())
  const [flash, setFlash] = useState(false)
  const [sound, setSound] = useState(false)
  const [qr, setQr] = useState('')
  const audio = useRef(null)
  const last = useRef(null)

  useEffect(() => {
    document.title = `আজকের সিরিয়াল · ${CLINIC.name}`
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'
    document.head.appendChild(m)
    QRCode.toDataURL(`${window.location.origin}/queue`, { margin: 1, width: 360, color: { dark: '#0b1b3a', light: '#ffffff' } }).then(setQr).catch(() => {})
    return () => m.remove()
  }, [])

  // Fetch every 5 seconds; keep showing the last list if the internet drops.
  useEffect(() => {
    let stop = false
    const load = () => db.queueBoard().then((b) => { if (!stop) { setRaw(b); setOffline(false) } }).catch(() => !stop && setOffline(true))
    load()
    const id = setInterval(load, 5000)
    const tick = setInterval(() => setClock(Date.now()), 1000)
    // Reload once a day after midnight so the screen starts the new day fresh.
    const day = todayYmd()
    const daily = setInterval(() => { if (todayYmd() !== day) window.location.reload() }, 60000)
    return () => { stop = true; clearInterval(id); clearInterval(tick); clearInterval(daily) }
  }, [])

  // Keep the screen awake on phones and tablets.
  useEffect(() => {
    let lock = null
    const get = async () => { try { lock = await navigator.wakeLock?.request('screen') } catch { /* not supported */ } }
    get()
    const again = () => document.visibilityState === 'visible' && get()
    document.addEventListener('visibilitychange', again)
    return () => { document.removeEventListener('visibilitychange', again); lock?.release?.().catch(() => {}) }
  }, [])

  const board = raw ? withEta(raw, clock) : null
  const serving = board?.serving
  const sig = serving ? `${serving.serial}|${raw?.announce_at || ''}` : ''
  useEffect(() => {
    if (!raw) return
    if (last.current !== null && sig && sig !== last.current) {
      setFlash(true); chime(audio.current)
      const t = setTimeout(() => setFlash(false), 6000)
      last.current = sig
      return () => clearTimeout(t)
    }
    last.current = sig
  }, [sig, raw])

  const enableSound = async () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext
      audio.current ||= new Ctx()
      await audio.current.resume()
      chime(audio.current); setSound(true)
    } catch { /* no audio */ }
    try { await document.documentElement.requestFullscreen?.() } catch { /* not allowed */ }
  }

  const waiting = (board?.items || []).filter((i) => i.state === 'waiting')
  const next = waiting.slice(0, 5)
  const hhmm = new Date(clock + 6 * 3600e3).toISOString().slice(11, 16)

  return (
    <div className={`tv ${flash ? 'tv-flash' : ''} ${sound ? '' : 'tv-needs-tap'}`} onClick={sound ? undefined : enableSound}>
      <header className="tv-top">
        <div className="tv-brand"><img src={LOGO_SRC} alt="" /><div><b>{CLINIC.name}</b><span>আজকের সিরিয়াল · Today’s queue</span></div></div>
        <div className="tv-clock"><b>{fmtTime(hhmm, 'bn')}</b><span>{fmtDate(todayYmd(), 'bn', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
      </header>

      <main className="tv-main">
        <section className="tv-now" aria-live="assertive">
          <small>এখন চেম্বারে · Now</small>
          {serving ? (
            <>
              <div className="tv-serial">{label(serving.serial)}</div>
              <div className="tv-name">{serving.name}</div>
              <div className="tv-sub">Serial {enLabel(serving.serial)}{serving.phone_end ? ` · মোবাইল ••• ${N(serving.phone_end)}` : ''}</div>
            </>
          ) : (
            <div className="tv-idle">{board && board.items.length ? 'একটু অপেক্ষা করুন' : 'আজ এখনো কোনো সিরিয়াল নেই'}<span>{board && board.items.length ? 'Please wait' : 'No bookings yet today'}</span></div>
          )}
        </section>

        <section className="tv-next">
          <h2>পরের সিরিয়াল <span>Next</span></h2>
          {next.length === 0 && <p className="tv-empty">অপেক্ষায় কেউ নেই</p>}
          <ol>
            {next.map((i, k) => (
              <li key={i.serial} className={k === 0 ? 'tv-first' : ''}>
                <b>{label(i.serial)}</b>
                <span className="tv-n">{i.name}{i.phone_end && <small> ••• {N(i.phone_end)}</small>}</span>
                <span className="tv-t">{board.inUse && i.late >= 5 ? <>আনুমানিক<br />{fmtTime(i.etaTime, 'bn')}</> : fmtTime(i.time, 'bn')}</span>
              </li>
            ))}
          </ol>
          {waiting.length > next.length && <p className="tv-more">আরো {N(waiting.length - next.length)} জন অপেক্ষায়</p>}
        </section>
      </main>

      <footer className="tv-foot">
        <div className="tv-note">
          {board && board.delay >= 10
            ? <>⏳ ডাক্তার প্রায় {N(board.delay)} মিনিট দেরিতে চলছেন। ধৈর্য ধরার জন্য ধন্যবাদ। <span>The doctor is running about {board.delay} min late.</span></>
            : <>সিরিয়াল ডাকা হলে চেম্বারে আসুন। <span>Please come in when your serial is called.</span></>}
          {offline && <em className="tv-off">ইন্টারনেট নেই · শেষ তথ্য দেখানো হচ্ছে</em>}
        </div>
        {qr && <div className="tv-qr"><img src={qr} alt="" /><span>নিজের ফোনে লাইন দেখুন<br /><small>Scan to follow on your phone</small></span></div>}
      </footer>

      {!sound && <button className="tv-sound" onClick={(e) => { e.stopPropagation(); enableSound() }}>🔔 শব্দ চালু করতে স্ক্রিনে একবার চাপুন · Tap once for sound</button>}
    </div>
  )
}
