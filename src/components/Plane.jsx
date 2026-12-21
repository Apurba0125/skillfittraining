import { useEffect, useId, useRef, useState } from 'react'

/* The paper plane seen across the site. It flies along its dotted trail once, when it first comes into view.
   `className` places it, `light` recolours it for pale backgrounds, `long` gives it a longer flight. */
const SHORT = { d: 'M4 62C46 66 84 54 96 38s-10-26-18-15 18 26 58 5', w: 190, h: 70, end: 'translate(136 28) rotate(-27.7)' }
const LONG = { d: 'M6 100C90 124 190 112 236 70 262 46 244 14 220 24 196 34 214 74 262 78 350 85 500 72 572 34', w: 630, h: 124, end: 'translate(572 34) rotate(-27.7)' }

export function Plane({ className = '', light, long }) {
  const { d, w, h, end } = long ? LONG : SHORT
  const ref = useRef(null), id = useId(), [seen, setSeen] = useState(false)
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); o.disconnect() } }, { threshold: 0.6 })
    o.observe(ref.current)
    return () => o.disconnect()
  }, [])
  const cls = ['plane', light && 'light', long && 'long', seen && 'seen', className].filter(Boolean).join(' ')
  return (
    <svg ref={ref} className={cls} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <mask id={id} maskUnits="userSpaceOnUse" x="-10" y="-10" width={w + 20} height={h + 20}><path className="draw" d={d} pathLength="1" fill="none" stroke="#fff" strokeWidth="9" /></mask>
      <path className="trail" d={d} mask={`url(#${id})`} />
      <g className="flyer" transform={end} style={{ offsetPath: `path("${d}")` }}><g transform="rotate(27.7) translate(-136 -28)"><path className="wing" d="M142 28 184 6 168 44 158 33Z" /><path className="fold" d="M184 6 158 33l-1 13-3-15Z" /></g></g>
    </svg>
  )
}
