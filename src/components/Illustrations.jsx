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
    camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
    spark: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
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
    tv: <><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M8 21h8M12 17v4" /></>,
    next: <path d="M5 5l9 7-9 7zM18 5v14" />,
    up: <path d="m6 15 6-6 6 6" />,
    down: <path d="m6 9 6 6 6-6" />,
    redo: <path d="M20 8a8 8 0 1 0 1 6M20 3v5h-5" />,
    hourglass: <path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" />,
    upload: <path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />,
    lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}
