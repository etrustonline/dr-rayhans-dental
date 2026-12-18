// Original vector illustrations for the site (no stock images needed).

export function ToothMascot({ mood = 'happy', color = '#ffffff', accent = '#2B8EE8', cheek = '#FF8FC4', size = 160, prop }) {
  return (
    <svg viewBox="0 0 200 220" width={size} height={size * 1.1} aria-hidden="true">
      <defs>
        <radialGradient id={`tm-${mood}`} cx="35%" cy="25%" r="80%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor={color === '#ffffff' ? '#dbeeff' : color} />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="210" rx="56" ry="7" fill="#1c6fd1" opacity=".12" />
      <path
        d="M100 38 C76 18 34 20 28 62 C24 92 34 118 42 140 C50 162 52 196 66 198 C82 200 80 160 100 158 C120 160 118 200 134 198 C148 196 150 162 158 140 C166 118 176 92 172 62 C166 20 124 18 100 38Z"
        fill={`url(#tm-${mood})`} stroke={accent} strokeWidth="5" strokeLinejoin="round"
      />
      <path d="M48 58 C52 42 66 36 78 38" stroke="#fff" strokeWidth="8" strokeLinecap="round" fill="none" opacity=".9" />
      {/* eyes */}
      {mood === 'wink' ? (
        <>
          <path d="M66 96 q10 -8 20 0" stroke="#24305e" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="128" cy="94" r="9" fill="#24305e" /><circle cx="131" cy="91" r="3" fill="#fff" />
        </>
      ) : (
        <>
          <circle cx="74" cy="94" r="9" fill="#24305e" /><circle cx="77" cy="91" r="3" fill="#fff" />
          <circle cx="126" cy="94" r="9" fill="#24305e" /><circle cx="129" cy="91" r="3" fill="#fff" />
        </>
      )}
      <ellipse cx="60" cy="114" rx="10" ry="6" fill={cheek} opacity=".7" />
      <ellipse cx="140" cy="114" rx="10" ry="6" fill={cheek} opacity=".7" />
      <path d="M80 114 Q100 138 120 114 Q100 124 80 114Z" fill="#d6106f" stroke="#24305e" strokeWidth="3" strokeLinejoin="round" />
      {prop === 'brush' && (
        <g transform="rotate(-28 170 120)">
          <rect x="160" y="70" width="12" height="90" rx="6" fill="#ff4fa3" />
          <rect x="156" y="56" width="20" height="20" rx="4" fill="#fff" stroke="#2B8EE8" strokeWidth="3" />
          <path d="M158 56 v-10 M164 56 v-12 M170 56 v-12 M176 56 v-10" stroke="#3FA9F5" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {prop === 'star' && <path d="M170 30 l6 16 16 6 -16 6 -6 16 -6 -16 -16 -6 16 -6z" fill="#FFC93C" />}
      {prop === 'shield' && (
        <g transform="translate(150 120)">
          <path d="M20 0 L40 8 V26 C40 40 30 48 20 52 C10 48 0 40 0 26 V8Z" fill="#2B8EE8" />
          <path d="M11 26 l7 7 13 -14" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </svg>
  )
}

export function KidSmile({ size = 260 }) {
  // A cheerful child brushing, drawn as simple flat shapes.
  return (
    <svg viewBox="0 0 300 300" width={size} height={size} aria-hidden="true">
      <circle cx="150" cy="150" r="140" fill="#e8f4ff" />
      <circle cx="150" cy="150" r="140" fill="url(#kidglow)" />
      <defs>
        <radialGradient id="kidglow" cx="50%" cy="40%" r="60%">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* shirt */}
      <path d="M70 300 C70 236 104 214 150 214 C196 214 230 236 230 300Z" fill="#ff4fa3" />
      <path d="M126 216 L150 244 L174 216" fill="#fff" opacity=".9" />
      {/* neck + face */}
      <rect x="134" y="190" width="32" height="30" rx="10" fill="#c98a5c" />
      <circle cx="150" cy="140" r="64" fill="#d99b6c" />
      <circle cx="88" cy="146" r="13" fill="#d99b6c" /><circle cx="212" cy="146" r="13" fill="#d99b6c" />
      {/* hair */}
      <path d="M86 132 C80 80 120 62 152 66 C192 66 222 90 214 134 C204 110 186 100 170 98 C162 110 138 112 118 104 C104 110 92 120 86 132Z" fill="#2a1d1a" />
      {/* eyes */}
      <path d="M116 138 q10 -10 20 0" stroke="#2a1d1a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M164 138 q10 -10 20 0" stroke="#2a1d1a" strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx="112" cy="162" rx="11" ry="7" fill="#ff7fb6" opacity=".55" />
      <ellipse cx="188" cy="162" rx="11" ry="7" fill="#ff7fb6" opacity=".55" />
      {/* big smile with teeth */}
      <path d="M118 166 Q150 204 182 166 Z" fill="#7a1840" />
      <path d="M122 168 H178 Q176 178 170 182 H130 Q124 178 122 168Z" fill="#fff" />
      <path d="M134 168 v12 M146 168 v14 M158 168 v14 M170 168 v12" stroke="#e3eef9" strokeWidth="2" />
      {/* toothbrush */}
      <g transform="rotate(-35 236 200)">
        <rect x="226" y="160" width="14" height="110" rx="7" fill="#2B8EE8" />
        <rect x="222" y="140" width="22" height="26" rx="5" fill="#fff" stroke="#2B8EE8" strokeWidth="3" />
        <path d="M225 140 v-12 M231 140 v-14 M237 140 v-14 M243 140 v-12" stroke="#7cc4ff" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <circle cx="236" cy="210" r="16" fill="#d99b6c" />
      {/* bubbles */}
      <circle cx="74" cy="72" r="10" fill="#fff" stroke="#9fd4ff" strokeWidth="3" />
      <circle cx="54" cy="104" r="6" fill="#fff" stroke="#ffb3d6" strokeWidth="3" />
      <circle cx="244" cy="76" r="8" fill="#fff" stroke="#9fd4ff" strokeWidth="3" />
      <path d="M256 112 l4 11 11 4 -11 4 -4 11 -4 -11 -11 -4 11 -4z" fill="#FFC93C" />
    </svg>
  )
}

const ICONS = {
  checkup: <><circle cx="22" cy="22" r="11" /><path d="M30 30 l10 10" /><path d="M18 22 h8 M22 18 v8" /></>,
  sparkle: <><path d="M24 6 l4 12 12 4 -12 4 -4 12 -4 -12 -12 -4 12 -4z" /><path d="M38 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" /></>,
  root: <><path d="M24 8 C18 4 8 5 8 15 C8 24 13 28 15 40 C17 46 21 40 22 32 L24 28 L26 32 C27 40 31 46 33 40 C35 28 40 24 40 15 C40 5 30 4 24 8Z" /><path d="M24 18 v14" /></>,
  implant: <><path d="M14 6 h20 v8 C34 18 30 20 24 20 C18 20 14 18 14 14Z" /><path d="M20 20 v4 h8 v-4 M19 26 h10 M20 30 h8 M21 34 h6 M22 38 h4 M24 38 v4" /></>,
  braces: <><path d="M6 20 C14 30 34 30 42 20" /><rect x="10" y="20" width="6" height="6" rx="1" /><rect x="21" y="23" width="6" height="6" rx="1" /><rect x="32" y="20" width="6" height="6" rx="1" /><path d="M6 23 C14 33 34 33 42 23" /></>,
  kid: <><circle cx="24" cy="22" r="13" /><path d="M18 26 q6 6 12 0" /><circle cx="19" cy="20" r="1.5" /><circle cx="29" cy="20" r="1.5" /><path d="M16 11 q8 -6 16 0" /></>,
  surgery: <><path d="M10 38 L32 16" /><path d="M32 16 l6 -6 l2 2 l-6 6z" /><path d="M12 30 l6 6" /><circle cx="36" cy="36" r="5" /></>,
  filling: <><path d="M24 8 C18 4 8 5 8 15 C8 25 14 30 16 42 C20 42 22 34 24 30 C26 34 28 42 32 42 C34 30 40 25 40 15 C40 5 30 4 24 8Z" /><circle cx="24" cy="17" r="4" /></>,
  crown: <><path d="M8 34 L12 14 L20 24 L24 10 L28 24 L36 14 L40 34Z" /><path d="M8 40 h32" /></>,
  whiten: <><path d="M24 8 C18 4 8 5 8 15 C8 25 14 30 16 42 C20 42 22 34 24 30 C26 34 28 42 32 42 C34 30 40 25 40 15 C40 5 30 4 24 8Z" /><path d="M40 4 v8 M36 8 h8" /></>,
}

export function ServiceIcon({ name, size = 44 }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name] || ICONS.checkup}
    </svg>
  )
}

export function Sparkle({ size = 20, color = 'currentColor', style }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} style={style} aria-hidden="true">
      <path d="M12 0 L14.5 9.5 L24 12 L14.5 14.5 L12 24 L9.5 14.5 L0 12 L9.5 9.5Z" fill={color} />
    </svg>
  )
}

export function Icon({ name, size = 20 }) {
  const paths = {
    phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    pin: <><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    cal: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
    wa: <path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 20zM9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-1 1a5 5 0 0 1-2.4-2.4l1-1-1-2Z" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    x: <path d="M6 6l12 12M18 6 6 18" />,
    arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
    print: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>,
    wallet: <><path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7Zm0 0 2.5-3h10V7" /><path d="M16 13.5h.5" /></>,
    bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />,
    check: <path d="m5 12 5 5 9-10" />,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></>,
    download: <path d="M12 3v12m-5-5 5 5 5-5M4 21h16" />,
    share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
    trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
    logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
    image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    rx: <path d="M6 20V4h6a4 4 0 0 1 0 8H6m5 0 8 8m0-6-6 6" />,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
    shield: <path d="M12 3l8 3v6c0 4.4-3.4 8.2-8 9-4.6-.8-8-4.6-8-9V6zM8.5 12l2.5 2.5 4.5-5" />,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}
