import { useEffect, useId, useRef, useState } from 'react'

/* Disha, the help chat's guide: a drawn girl with a support headset, in the same style as the teacher portraits.
   She blinks, waves when pointed at, and her eyes follow the pointer (unless the visitor asks for less motion). */
const SKIN = '#e9b48c', HAIR = '#2a1d1b', INK = '#2a1712'

export function Guide({ size = 64, follow = false, className = '' }) {
  const ref = useRef(null), clip = useId().replace(/:/g, '')
  const [look, setLook] = useState({ x: 0, y: 0 })
  useEffect(() => {
    if (!follow || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    const move = (e) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect()
        if (!r) return
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.43), d = Math.hypot(dx, dy) || 1
        const k = Math.min(1, d / 260)
        setLook({ x: (dx / d) * 1.5 * k, y: (dy / d) * 1.3 * k })
      })
    }
    window.addEventListener('pointermove', move)
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame) }
  }, [follow])
  return (
    <svg ref={ref} className={`guide ${className}`} viewBox="0 0 120 120" width={size} height={size} aria-hidden>
      <defs><clipPath id={clip}><circle cx="60" cy="60" r="60" /></clipPath>
        <linearGradient id={`${clip}b`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#efe0bb" /><stop offset="1" stopColor="#c6d6d0" /></linearGradient></defs>
      <g clipPath={`url(#${clip})`}>
        <rect width="120" height="120" fill={`url(#${clip}b)`} />
        <circle cx="98" cy="22" r="26" fill="#fff" opacity=".35" />
        {/* long hair behind */}
        <path d="M31 104C22 60 31 18 60 18s38 42 29 86Z" fill={HAIR} />
        {/* shirt, collar, neck */}
        <path d="M12 126c0-27 20-38 48-38s48 11 48 38Z" fill="#2c5d6e" />
        <path d="M60 88c28 0 48 11 48 38H76c4-15 0-29-16-38Z" fill="#000" opacity=".13" />
        <path d="M51 66h18v20c0 6-4 9-9 9s-9-3-9-9Z" fill={SKIN} /><path d="M51 72c6 6 12 6 18 0v7c-6 5-12 5-18 0Z" fill="#000" opacity=".15" />
        <path d="M47 86 60 99l13-13 5 4-13 16h-10L42 90Z" fill="#fff" opacity=".95" />
        {/* face */}
        <path d="M41 48c0-16 8-24 19-24s19 8 19 24-8 28-19 28-19-12-19-28Z" fill={SKIN} />
        <g fill="none" stroke="#3a2018" strokeWidth="1.6" strokeLinecap="round"><path d="M47.5 45q3.5-2.6 7.5-.8M65 44.2q3.8-1.8 7.5.8" opacity=".8" /><path d="M60 54l-1.4 5.2q1.4 1.2 2.9.4" strokeWidth="1.2" opacity=".5" /></g>
        <g className="eyes">
          <ellipse cx="52" cy="52.5" rx="3.3" ry="3.6" fill="#fff" /><ellipse cx="68" cy="52.5" rx="3.3" ry="3.6" fill="#fff" />
          <g style={{ transform: `translate(${look.x}px, ${look.y}px)` }} className="pupils"><circle cx="52" cy="52.8" r="2.2" fill={INK} /><circle cx="68" cy="52.8" r="2.2" fill={INK} /><circle cx="52.8" cy="51.9" r=".7" fill="#fff" /><circle cx="68.8" cy="51.9" r=".7" fill="#fff" /></g>
          <g className="lids" fill={SKIN}><rect x="47.8" y="48" width="8.4" height="9" /><rect x="63.8" y="48" width="8.4" height="9" /></g>
        </g>
        <circle cx="48" cy="60" r="3.3" fill="#ef6a55" opacity=".28" /><circle cx="72" cy="60" r="3.3" fill="#ef6a55" opacity=".28" />
        <path className="smile" d="M54.5 65q5.5 4.6 11 0" fill="none" stroke="#a8433c" strokeWidth="1.8" strokeLinecap="round" />
        <path className="grin" d="M54 64.5q6 6.5 12 0Z" fill="#a8433c" />
        {/* fringe */}
        <path d="M40 51c-1-20 9-29 22-29s21 10 18 29c-7-3-15-10-19-18-4 9-12 15-21 18Z" fill={HAIR} />
        {/* headset */}
        <path d="M37 50c0-23 10-33 23-33s23 10 23 33" fill="none" stroke="#1d2f38" strokeWidth="3.2" strokeLinecap="round" />
        <rect x="33.5" y="45" width="7" height="13" rx="3.5" fill="#1d2f38" /><rect x="79.5" y="45" width="7" height="13" rx="3.5" fill="#1d2f38" />
        <path d="M37 57q1 11 13 12" fill="none" stroke="#1d2f38" strokeWidth="2.2" strokeLinecap="round" /><circle cx="51.5" cy="69" r="2.6" fill="#bca377" />
        {/* waving hand */}
        <g className="wave">
          <path d="M88 122 92 92l10 2-2 30Z" fill="#2c5d6e" /><path d="M92 92l10 2-1 6-10-2Z" fill="#000" opacity=".15" />
          <path d="M91 92c-3-6-2-14 1-18l2-9c.4-2 3-2 3 0l-.4 7 1.4-10c.3-2 3.2-2 3.2 .2l-.6 10 2-9c.5-2 3.4-1.6 3.2.6l-1.4 10 2.2-6c.7-2 3.4-1 3 1l-2.6 10c-1.6 6-3.4 10-6 15Z" fill={SKIN} />
        </g>
      </g>
      <circle cx="60" cy="60" r="58.5" fill="none" stroke="#fff" strokeWidth="3" />
    </svg>
  )
}
