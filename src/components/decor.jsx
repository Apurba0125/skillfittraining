import { useStore } from '../store'
import { Motif } from './Cover'
import { Plane } from './Plane'

/* A teacher's own photo, or a drawn portrait when they have none. The drawn look is picked from the person's id, so it never changes. */
const SKIN = ['#e9b48c', '#c98d63', '#f0c5a0', '#b67a52', '#dca57b']
const HAIR = ['#2a1d1b', '#1c1a26', '#3b2620', '#241a2e', '#4a3027']
const WEAR = ['#2c5d6e', '#7d4047', '#4f7168', '#b06a4a', '#5d5a7d']
const BACK = ['#e6d6b0', '#c6d6da', '#e6cdbf', '#cbdad4', '#d8d5df']
const BEHIND = {
  1: <path d="M33 92C26 52 34 17 60 17s34 35 27 75Z" />,
  3: <path d="M36 74C28 44 36 18 60 18s32 26 24 56Z" />,
  4: <circle cx="60" cy="15" r="10" />,
}
const FRONT = {
  0: <path d="M40 48C36 25 48 19 61 19s24 8 19 29c-2-10-7-14-18-13-11 0-19 2-22 13Z" />,
  1: <path d="M40 50c-1-19 9-28 22-28s20 10 18 28c-7-3-15-9-19-17-4 8-12 14-21 17Z" />,
  2: <path d="M39 47c-5-8 0-15 5-17 1-8 10-12 17-9 8-4 17 1 18 9 5 3 6 10 2 17-2-7-5-10-9-11-8 3-17 3-24 0-5 1-8 5-9 11Z" />,
  3: <path d="M40 50c-3-20 8-29 20-29s23 9 20 29c-3-9-6-15-11-18-9 6-21 6-29 18Z" />,
  4: <path d="M40 47c-1-17 8-25 20-25s21 8 20 25c-4-9-11-14-20-14s-16 5-20 14Z" />,
}
const LOOK = { t1: 1, t2: 0, t3: 2, t4: 3, t5: 4 } // chosen looks; everyone else gets one from their id
export function Portrait({ id = 'x', size = 56, tall }) {
  const photo = useStore().person(id)?.photo?.url
  if (photo) return <img className={tall ? 'portrait tall' : 'portrait'} src={photo} alt="" loading="lazy" style={tall ? undefined : { width: size, height: size }} />
  const n = [...id].reduce((a, c) => a + c.charCodeAt(0), 0), i = LOOK[id] ?? n % 5
  const skin = SKIN[(n + 1) % 5], hair = HAIR[i], wear = WEAR[(n + 2) % 5]
  return (
    <svg className={tall ? 'portrait tall' : 'portrait'} viewBox={tall ? '0 0 120 112' : '6 2 108 108'} style={tall ? { background: BACK[i] } : { width: size, height: size, background: BACK[i] }} aria-hidden preserveAspectRatio="xMidYMax slice">
      <circle cx="96" cy="26" r="30" fill="#fff" opacity=".35" />
      <g fill={hair}>{BEHIND[i]}</g>
      <path d="M12 122c0-26 20-37 48-37s48 11 48 37Z" fill={wear} /><path d="M60 85c28 0 48 11 48 37H74c4-14 0-28-14-37Z" fill="#000" opacity=".13" />
      <path d="M51 64h18v20c0 6-4 9-9 9s-9-3-9-9Z" fill={skin} /><path d="M51 70c6 6 12 6 18 0v7c-6 5-12 5-18 0Z" fill="#000" opacity=".15" />
      <path d="M41 47c0-16 8-24 19-24s19 8 19 24-8 28-19 28-19-12-19-28Z" fill={skin} />
      <g fill="none" stroke="#3a2018" strokeWidth="1.6" strokeLinecap="round"><path d="M48.500 46q3.500-2.500 7-.6M64.500 45.400q3.500-1.900 7 .6" opacity=".75" /><path d="M60 53l-1.500 5.500q1.500 1.300 3 .4" strokeWidth="1.200" opacity=".5" /><path d="M54.500 64.500q5.500 4.500 11 0" stroke="#a8433c" strokeWidth="1.700" /></g>
      <circle cx="52" cy="52" r="1.900" fill="#2a1712" /><circle cx="68" cy="52" r="1.900" fill="#2a1712" /><circle cx="48.500" cy="59.500" r="3.200" fill="#ef6a55" opacity=".24" /><circle cx="71.500" cy="59.500" r="3.200" fill="#ef6a55" opacity=".24" />
      <path d="M47 83 60 97l13-14 5 4-13 17h-10L42 87Z" fill="#fff" opacity=".92" />
      <g fill={hair}>{FRONT[i]}</g>
      {i % 2 === 0 && <g fill="none" stroke="#1d2f38" strokeWidth="1.7"><circle cx="52" cy="52" r="5.5" /><circle cx="68" cy="52" r="5.5" /><path d="M57.5 52h5" /></g>}
    </svg>
  )
}

export function Ring({ value, size = 104, label = 'Progress', children }) {
  const r = 44, len = 2 * Math.PI * r
  return (
    <div className="ring" style={{ width: size, height: size }} role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r={r} /><circle className="on" cx="50" cy="50" r={r} strokeDasharray={`${(len * value) / 100} ${len}`} /></svg>
      <b>{children ?? `${value}%`}</b>
    </div>
  )
}

/* The coloured heading at the top of public pages. */
export const PageHead = ({ title, text, color = '#2c5d6e', motifs = [], children }) => (
  <section className="phead" style={{ '--c': color }}><div className="wrap">
    <div className="stack"><h1>{title}</h1>{text && <p className="lead">{text}</p>}{children}</div>
    <div className="art" aria-hidden>{motifs.map((m) => <span key={m}><Motif name={m} /></span>)}</div>
    <Plane />
  </div></section>
)
