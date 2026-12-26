/* The drawings of the home slider, one for each slide. Everything is drawn in its finished state;
   the styles only animate towards it, so the pictures are complete when motion is turned off. */
import { Cover, Pen } from './Cover'

const at = (s) => ({ '--at': `${s}s` })

/* Notebooks. Plain ones fill the stack while there are fewer than three courses. */
const PLAIN = [{ id: 'plain-1', color: '#2c5d6e', motif: 'triangle' }, { id: 'plain-2', color: '#4f7168', motif: 'atom' }]
const Books = ({ courses }) => (
  <>{[...PLAIN.slice(0, Math.max(0, 3 - courses.length)), ...[...courses].reverse()].map((c) => <Cover key={c.id} course={c} plain={c.id.startsWith('plain-')} />)}</>
)

const Head = ({ x, y, r = 1, hair, top }) => (
  <g transform={`translate(${x} ${y}) scale(${r})`}><path d="M-30 46c0-20 12-30 30-30s30 10 30 30Z" fill={top} /><rect x="-7" y="6" width="14" height="16" rx="6" fill="#d9a987" /><circle r="15" cy="-4" fill="#e8bd9b" /><path d="M-16-3c-2-15 7-20 16-20s18 5 16 20c-4-8-10-11-16-11S-13-10-16-3Z" fill={hair} /></g>
)
const Lesson = () => (
  <svg className="art" viewBox="0 0 520 390" aria-hidden>
    <rect x="10" y="10" width="500" height="370" rx="24" fill="#fffefb" />
    <g fill="#d5dedc"><circle cx="38" cy="34" r="5" /><circle cx="54" cy="34" r="5" /><circle cx="70" cy="34" r="5" /></g>
    <g className="show" style={at(0.7)}><rect x="424" y="22" width="66" height="25" rx="12.5" fill="#b4443f" /><circle className="blink" cx="439" cy="34.500" r="4" fill="#fff" /><text x="449" y="39.500" fill="#fff" fontSize="14" fontWeight="650">LIVE</text></g>
    <rect x="28" y="58" width="464" height="222" rx="14" fill="#20383f" /><rect x="28" y="58" width="464" height="222" rx="14" fill="none" stroke="#bca377" strokeWidth="4" />
    <g fill="none" stroke="#f4f7f5" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <path className="ink" style={at(0.6)} pathLength="1" d="M70 236H232V108Z" /><path className="ink" style={at(1.5)} pathLength="1" d="M214 236v-18h18" strokeWidth="3" />
      <path className="ink" style={at(1.8)} pathLength="1" d="M108 236a38 38 0 0 0-8-23" stroke="#dcc79c" strokeWidth="3" />
      <path className="ink" style={at(2.700)} pathLength="1" d="M262 176c30 6 74-6 114 0" stroke="#d98a7e" />
    </g>
    <g fill="#dcc79c" fontFamily="var(--display)" fontStyle="italic" fontSize="24"><text className="show" style={at(1.9)} x="145" y="264">b</text><text className="show" style={at(2)} x="243" y="180">a</text><text className="show" style={at(2.1)} x="128" y="166">c</text></g>
    <text className="show" style={at(2.3)} x="262" y="158" fill="#fff" fontFamily="var(--display)" fontSize="29">a² + b² = c²</text>
    <Head x={436} y={218} r={1.3} hair="#1d2f38" top="#68847d" />
    {[['#eaf1f1', '#5b3a2b', '#2c5d6e'], ['#f6f0e2', '#1d2f38', '#b0524a'], ['#e4ece8', '#3c2a20', '#bca377'], ['#f9ecea', '#1d2f38', '#4f7168']].map(([bg, hair, top], i) => (
      <g key={i} className="show" style={at(0.8 + i * 0.12)}><clipPath id={`seat-${i}`}><rect x={28 + i * 118} y="294" width="110" height="72" rx="12" /></clipPath><g clipPath={`url(#seat-${i})`}><rect x={28 + i * 118} y="294" width="110" height="72" fill={bg} /><Head x={83 + i * 118} y={332} hair={hair} top={top} /></g></g>))}
    <g className="hand" style={at(2.900)}><circle cx="252" cy="304" r="15" fill="#bca377" /><path d="M247 311v-10M250.500 309v-13M254 309v-12M257.500 311v-8" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" /></g>
  </svg>
)

const MARKS = [1, 1, 1, 0, 1, 1]
const Test = () => (
  <svg className="art tall" viewBox="0 0 400 440" aria-hidden>
    <rect x="34" y="22" width="336" height="400" rx="10" fill="#c9d6d3" transform="rotate(5 200 220)" /><rect x="28" y="18" width="336" height="402" rx="10" fill="#fffefb" />
    <path d="M70 18v402" stroke="#d99a84" strokeWidth="1.500" /><g stroke="#e3eae8" strokeWidth="1.500">{MARKS.map((_, i) => <path key={i} d={`M28 ${152 + i * 46}h336`} />)}</g>
    <text x="86" y="62" fill="#1d2f38" fontFamily="var(--display)" fontSize="29">Weekly test</text><path d="M86 82h108" stroke="#c5d2d2" strokeWidth="7" strokeLinecap="round" />
    {MARKS.map((ok, i) => { const y = 129 + i * 46, pick = [1, 3, 0, 2, 1, 2][i]; return (
      <g key={i}><text x="42" y={y + 6} fill="#5c6b72" fontSize="17" fontWeight="600">{i + 1}</text>
        {[0, 1, 2, 3].map((k) => <circle key={k} cx={98 + k * 38} cy={y} r="11" fill="none" stroke="#a9bab8" strokeWidth="2" />)}
        <circle className="spot" style={at(0.5 + i * 0.16)} cx={98 + pick * 38} cy={y} r="11" fill="#2c5d6e" />
        <path className="ink" style={at(1.5 + i * 0.2)} pathLength="1" d={ok ? `M270 ${y}l8 9 17-20` : `M272 ${y - 9}l18 18M290 ${y - 9}l-18 18`} fill="none" stroke={ok ? '#17694d' : '#b4443f'} strokeWidth="4.500" strokeLinecap="round" strokeLinejoin="round" /></g>) })}
    <g transform="rotate(-8 306 66)"><path className="ink" style={at(2.900)} pathLength="1" d="M340 52c-14-24-66-20-72 10-5 28 36 40 62 24 24-15 20-42-8-46" fill="none" stroke="#b4443f" strokeWidth="4" strokeLinecap="round" /><text className="show" style={at(2.700)} x="306" y="76" textAnchor="middle" fill="#b4443f" fontFamily="var(--display)" fontStyle="italic" fontSize="33">5/6</text></g>
  </svg>
)

const CORNER = 'M34 74V34h40M42 66V42h24'
const Certificate = () => (
  <svg className="art" viewBox="0 0 520 372" aria-hidden>
    <defs>
      <linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e2cd9f" /><stop offset=".5" stopColor="#b4965f" /><stop offset="1" stopColor="#dcc79c" /></linearGradient>
      <linearGradient id="glint"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <clipPath id="sheet"><rect x="8" y="8" width="504" height="356" rx="8" /></clipPath>
    </defs>
    <rect x="8" y="8" width="504" height="356" rx="8" fill="#fffdf7" /><rect x="22" y="22" width="476" height="328" fill="none" stroke="url(#foil)" strokeWidth="5" />
    {['', 'translate(520 0) scale(-1 1)', 'translate(0 372) scale(1 -1)', 'translate(520 372) scale(-1 -1)'].map((t, i) => <path key={i} className="ink" style={at(0.5)} pathLength="1" transform={t} d={CORNER} fill="none" stroke="#bca377" strokeWidth="2.500" />)}
    <g transform="translate(232 40)"><path d="M0 16 26 25v31L0 46Z" fill="#293f4b" /><path d="M56 16 30 25v31l26-10Z" fill="#68847d" /><path d="M8 10 26 16 46 2v9L26 21 8 15Z" fill="#bca377" /></g>
    <text x="260" y="142" textAnchor="middle" fill="#1d2f38" fontFamily="var(--display)" fontSize="34">Certificate of completion</text>
    <path d="M176 170h168" stroke="#c5d2d2" strokeWidth="6" strokeLinecap="round" />
    <path className="ink slow" style={at(0.9)} pathLength="1" d="M136 232c14-34 30-44 34-30s-20 38-8 34 20-30 28-28-6 26 4 24 14-20 22-20-4 20 6 18 12-40 22-42-8 42 4 42 16-22 24-20-6 20 4 20 16-18 24-18 2 18 14 14 22-22 44-24" fill="none" stroke="#2c5d6e" strokeWidth="4" strokeLinecap="round" />
    <path d="M124 252h272" stroke="#bca377" strokeWidth="1.500" /><path d="M190 278h140M212 296h96" stroke="#dbe3e1" strokeWidth="6" strokeLinecap="round" />
    <path d="M58 318h96" stroke="#a9bab8" strokeWidth="1.500" /><path d="M66 332h64" stroke="#dbe3e1" strokeWidth="5" strokeLinecap="round" />
    <g className="stamp" style={at(1.9)}><path d="M410 306l-15 46 19-7 11 15 11-38ZM446 306l15 46-19-7-11 15-11-38Z" fill="#b4443f" />
      <path d={`M${Array.from({ length: 36 }, (_, i) => { const r = i % 2 ? 37 : 42, a = i * Math.PI / 18; return `${(428 + r * Math.cos(a)).toFixed(1)} ${(286 + r * Math.sin(a)).toFixed(1)}` }).join('L')}Z`} fill="url(#foil)" /><circle cx="428" cy="286" r="29" fill="none" stroke="#fffdf7" strokeWidth="2" /><path d="M415 287l9 10 18-21" fill="none" stroke="#fffdf7" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></g>
    <g clipPath="url(#sheet)"><rect className="glint" x="-170" y="-40" width="120" height="460" fill="url(#glint)" transform="skewX(-16)" /></g>
  </svg>
)

export const Scene = ({ id, courses }) => (
  <div className="desk" aria-hidden>{id === 'live' ? <Lesson /> : id === 'tests' ? <Test /> : id === 'certs' ? <Certificate /> : <Books courses={courses} />}<Pen /></div>
)
