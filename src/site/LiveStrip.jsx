import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { db } from '../lib/db'
import { withEta } from '../lib/queue'
import { useLang, toBnDigits } from '../lib/i18n'

// A thin "now serving" line on every public page while the chamber is running, so patients
// find today's queue without opening the menu. Hidden when nobody is in the chamber.
export default function LiveStrip() {
  const { lang } = useLang()
  const bn = lang === 'bn'
  const { pathname } = useLocation()
  const [board, setBoard] = useState(null)
  useEffect(() => {
    let stop = false
    const load = () => document.visibilityState !== 'hidden' && db.queueBoard().then((b) => !stop && setBoard(withEta(b))).catch(() => {})
    load()
    const id = setInterval(load, 60000)
    return () => { stop = true; clearInterval(id) }
  }, [])
  if (pathname === '/queue' || !board?.serving) return null
  const N = (x) => (bn ? toBnDigits(String(x)) : String(x))
  const s = String(board.serving.serial)
  const serial = s.startsWith('W') ? (bn ? `সরাসরি-${N(s.slice(1))}` : `Walk-in ${s.slice(1)}`) : N(s)
  const waiting = board.items.filter((i) => i.state === 'waiting').length
  return (
    <Link to="/queue" className="live-strip">
      <span className="live-dot" aria-hidden="true" />
      <b>{bn ? `এখন চেম্বারে: সিরিয়াল ${serial}` : `Now in the chamber: serial ${serial}`}</b>
      <span>{bn ? `অপেক্ষায় ${N(waiting)} জন` : `${waiting} waiting`}{board.delay >= 10 ? (bn ? ` · প্রায় ${N(board.delay)} মিনিট দেরি` : ` · about ${board.delay} min late`) : ''}</span>
      <span className="live-go">{bn ? 'আজকের সিরিয়াল দেখুন →' : "See today's queue →"}</span>
    </Link>
  )
}
