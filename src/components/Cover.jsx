// Course covers are drawn: a covered notebook with a name label and one drawing for the subject.
// A course can instead have its own uploaded picture. Add a drawing here to offer it in the course editor.
const W = '#fffefb', D = 'rgb(0 0 0 / .2)', G = '#e3c98f', R = '#d99a84', B = '#bfd3da'
const line = { fill: 'none', stroke: W, strokeWidth: 4, strokeLinecap: 'round', strokeLinejoin: 'round' }

export const MOTIFS = {
  triangle: <><path d="M18 100 108 100 108 18Z" fill={W} opacity=".94" /><path d="M52 88h42V50Z" fill={D} /><path d="M94 100V86h14" fill="none" stroke="#b0524a" strokeWidth="3" /><g stroke="#8fa0a5" strokeWidth="2">{[30, 42, 54, 66, 78].map((x) => <path key={x} d={`M${x} 100v-6`} />)}</g><circle cx="36" cy="36" r="17" fill={R} /></>,
  pulley: <><path d="M20 8h90" {...line} strokeWidth="7" /><path d="M65 10v22" {...line} /><circle cx="65" cy="44" r="21" fill={W} /><circle cx="65" cy="44" r="13" fill={D} /><circle cx="65" cy="44" r="5" fill={W} /><path d="M44 44v34M86 44v14" {...line} strokeWidth="3" /><rect x="30" y="76" width="28" height="28" rx="3" fill={G} /><path d="M48 76h10v28H48z" fill={D} /><rect x="75" y="58" width="22" height="22" rx="3" fill={R} /><path d="M89 58h8v22h-8z" fill={D} /></>,
  cell: <><ellipse cx="68" cy="58" rx="52" ry="44" fill={W} opacity=".28" /><ellipse cx="68" cy="58" rx="52" ry="44" fill="none" stroke={W} strokeWidth="4" /><circle cx="80" cy="52" r="20" fill={G} /><circle cx="86" cy="56" r="8" fill={D} /><g fill={R}><rect x="30" y="40" width="24" height="12" rx="6" transform="rotate(-24 42 46)" /><rect x="40" y="74" width="24" height="12" rx="6" transform="rotate(18 52 80)" /></g><g fill={W}><circle cx="94" cy="82" r="5" /><circle cx="80" cy="88" r="3.5" /><circle cx="58" cy="28" r="4" /></g></>,
  flask: <><path d="M52 12h30M57 12v30L30 90a10 10 0 0 0 9 14h56a10 10 0 0 0 9-14L77 42V12" fill={W} fillOpacity=".25" stroke={W} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" /><path d="M44 72h46l11 20a7 7 0 0 1-6 10H39a7 7 0 0 1-6-10Z" fill={G} /><path d="M72 72h18l11 20a7 7 0 0 1-6 10H78Z" fill={D} /><g fill={W}><circle cx="56" cy="86" r="5" /><circle cx="70" cy="60" r="4" /><circle cx="62" cy="50" r="3" /></g></>,
  code: <><rect x="14" y="18" width="104" height="78" rx="9" fill={W} /><path d="M14 27a9 9 0 0 1 9-9h86a9 9 0 0 1 9 9v7H14Z" fill={D} /><circle cx="25" cy="26" r="3" fill={R} /><circle cx="35" cy="26" r="3" fill={G} /><g strokeWidth="5" strokeLinecap="round" fill="none"><path d="M28 48h26" stroke="#b0524a" /><path d="M62 48h30" stroke="#2c5d6e" /><path d="M38 62h40" stroke="#4f7168" /><path d="M38 76h22" stroke="#bca377" /><path d="M68 76h30" stroke="#bccaca" /></g></>,
  atom: <><g {...line}><ellipse cx="66" cy="58" rx="50" ry="19" /><ellipse cx="66" cy="58" rx="50" ry="19" transform="rotate(60 66 58)" /><ellipse cx="66" cy="58" rx="50" ry="19" transform="rotate(120 66 58)" /></g><circle cx="66" cy="58" r="9" fill={G} /><circle cx="114" cy="54" r="6" fill={R} /><circle cx="43" cy="16" r="6" fill={B} /></>,
  cylinder: <><path d="M26 24v66c0 8 18 14 40 14s40-6 40-14V24Z" fill={W} /><path d="M80 24v78c15-2 26-7 26-12V24Z" fill={D} /><ellipse cx="66" cy="24" rx="40" ry="14" fill={G} /><path d="M26 48c0 8 18 14 40 14s40-6 40-14M26 70c0 8 18 14 40 14s40-6 40-14" fill="none" stroke="#4f7168" strokeWidth="3" /></>,
  tree: <><path d="M66 24 38 56M66 24l28 32M38 56 22 88M38 56l16 32M94 56l16 32" {...line} /><g><circle cx="66" cy="22" r="13" fill={G} /><circle cx="38" cy="56" r="12" fill={W} /><circle cx="94" cy="56" r="12" fill={W} /><circle cx="22" cy="90" r="10" fill={R} /><circle cx="54" cy="90" r="10" fill={B} /><circle cx="110" cy="90" r="10" fill={R} /></g></>,
  bars: <><path d="M20 8v94h96" {...line} /><rect x="30" y="62" width="17" height="38" rx="3" fill={B} /><rect x="52" y="44" width="17" height="56" rx="3" fill={G} /><rect x="74" y="54" width="17" height="46" rx="3" fill={R} /><rect x="96" y="22" width="17" height="78" rx="3" fill={W} /></>,
  scatter: <><path d="M18 8v94h98" {...line} /><path d="M26 88C52 84 70 60 112 18" {...line} stroke={G} /><g fill={W}><circle cx="36" cy="76" r="5" /><circle cx="50" cy="86" r="5" /><circle cx="60" cy="60" r="5" /><circle cx="78" cy="62" r="5" /><circle cx="86" cy="36" r="5" /><circle cx="104" cy="40" r="5" /></g></>,
  speech: <><path d="M20 14h64a10 10 0 0 1 10 10v28a10 10 0 0 1-10 10H46L28 76V62h-8a10 10 0 0 1-10-10V24a10 10 0 0 1 10-10Z" fill={W} /><path d="M26 30h50M26 44h32" stroke="#b0524a" strokeWidth="5" strokeLinecap="round" /><path d="M62 72h46a9 9 0 0 1 9 9v10a9 9 0 0 1-9 9h-4v10L90 100H62a9 9 0 0 1-9-9V81a9 9 0 0 1 9-9Z" fill={G} /></>,
  ledger: <><rect x="22" y="12" width="88" height="92" rx="6" fill={W} /><path d="M66 12h38a6 6 0 0 1 6 6v80a6 6 0 0 1-6 6H66Z" fill={D} opacity=".5" /><path d="M66 12v92" stroke="#b0524a" strokeWidth="3" /><path d="M32 34h24M32 48h18M32 62h24M76 34h24M76 48h24M76 62h16M32 86h24M76 86h24" stroke="#2c5d6e" strokeWidth="4" strokeLinecap="round" /></>,
}
export const Motif = ({ name }) => <svg viewBox="0 0 126 112" aria-hidden>{MOTIFS[name] ?? MOTIFS.code}</svg>

/* Plain notebooks fill a picture while there are fewer courses than it needs. The courses given first end up in front. */
const PLAIN = [['#2c5d6e', 'triangle'], ['#4f7168', 'atom'], ['#94544d', 'flask'], ['#3f5a66', 'bars']].map(([color, motif]) => ({ id: `plain-${motif}`, color, motif, plain: true }))
export const fillCovers = (courses, n) => [...PLAIN.slice(0, Math.max(0, n - courses.length)), ...[...courses].reverse()]

export const Cover = ({ course }) => (
  <div className={`cover ${course.image?.url ? 'pic' : ''}`} style={{ '--c': course.color }} aria-hidden>
    {course.image?.url ? <img src={course.image.url} alt="" loading="lazy" /> : <Motif name={course.motif} />}
    {!course.image?.url && !course.plain && <div className="tag"><b>{course.title || 'Course title'}</b><i /><i /></div>}
  </div>
)
export const Pen = () => <svg className="pen" viewBox="0 0 320 70"><g transform="rotate(-7 160 35)"><path d="M12 35 52 24v22Z" fill="#f3d9b1" /><path d="M12 35l13-3.6v7.2Z" fill="#1d2f38" /><rect x="52" y="24" width="214" height="22" fill="#bca377" /><rect x="52" y="24" width="214" height="7" fill="#d3bd93" /><rect x="52" y="39" width="214" height="7" fill="#9c8256" /><rect x="266" y="23" width="18" height="24" fill="#d5dddf" /><path d="M284 24h14a11 11 0 0 1 0 22h-14Z" fill="#b0524a" /></g></svg>
export const Desk = ({ courses }) => (
  <div className="desk" aria-hidden>
    {fillCovers(courses, 3).map((c) => <Cover key={c.id} course={c} />)}
    <Pen />
  </div>
)
