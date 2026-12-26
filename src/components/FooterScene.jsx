import { Plane } from './Plane'

/* The footer picture: the platform's name as standing letters, with students reading and writing around it. */

const limb = (d, stroke, width) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
const thin = (d, stroke, width = 1.6, opacity = 1) => <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />

// An open book held up to read, seen from the outside, with fingers around its edges
const HeldBook = ({ cover, shade, skin }) => (
  <g>
    <path d="M-42-24C-28-29-10-26 0-17 10-26 28-29 42-24V-17H-42Z" fill="#fffdf6" />
    {thin('M-39-22.500C-26-26-10-23 0-14.500 10-23 26-26 39-22.500', '#d9d4c3', 1.2)}
    <path d="M-44-20C-28-24-10-21 0-12V24C-10 15-28 12-44 16Z" fill={cover} /><path d="M44-20C28-24 10-21 0-12V24C10 15 28 12 44 16Z" fill={shade} />
    {thin('M0-12V24', '#000', 2.4, 0.18)}
    <path d="M-34-11C-26-12.500-17-11-11-8V4C-17 1-26-.500-34 1Z" fill="#fffdf6" />{thin('M-30-6.500C-25-7.500-19-6.500-15-4.500', '#a8564a', 1.6)}{thin('M-30-2.500C-26-3-22-2.500-19-1.500', '#b9c6ca', 1.4)}
    {thin('M39-13C28-16 14-14 6-8M39 9C28 7 14 9 6 14', '#fff', 1.2, 0.35)}
    <g fill={skin}>{[-6, -0.5, 5, 10.5].map((y, i) => <g key={y}><rect x={-47 + i * 0.6} y={y} width="12" height="5.200" rx="2.600" /><rect x={35 - i * 0.6} y={y} width="12" height="5.200" rx="2.600" /></g>)}</g>
  </g>
)

// Eyes lowered to the page, centred on 0,0
const Face = ({ line = '#4a2a1e' }) => (
  <g>
    {thin('M-15.500 1.500q5 4 10 .5M5.500 2q5 3.500 10-.5', line, 1.9)}
    {thin('M-16-6.500q5.500-3.500 11-.8M5-7.300q5.500-2.700 11 .8', line, 1.9, 0.75)}
    {thin('M0 1.500-2 9.500q2 1.800 4.200.6', line, 1.4, 0.55)}{thin('M-5 15.500q5 4 10 0', '#a8433c', 1.9)}
    <circle cx="-13" cy="9.500" r="4.200" fill="#ef6a55" opacity=".26" /><circle cx="13" cy="9.500" r="4.200" fill="#ef6a55" opacity=".26" />
  </g>
)

// Sits on a letter: the seat is at y = 130, the legs hang below it
const Percher = () => (
  <svg className="percher" viewBox="0 0 160 214">
    {limb('M70 126 63 144 66 178', '#5f8290', 19)}{thin('M58 148c5 2 9 2 13 0', '#456571', 1.6)}<path d="M57 181h18v8H57Z" fill="#fffdf6" />
    <path d="M55 189h21v11H42c-1-7 6-9 13-11Z" fill="#a8564a" /><path d="M41 198h35v4H42c-1 0-2-2-1-4Z" fill="#fff" />
    <g className="swing">{limb('M93 126 101 144 98 178', '#7195a2', 19)}{thin('M94 148c4 2 9 2 13 0', '#517481', 1.6)}<path d="M89 181h18v8H89Z" fill="#fffdf6" /><path d="M88 189h21c7 2 14 4 13 11H88Z" fill="#bd6a5c" /><path d="M88 198h35c1 2 0 4-1 4H88Z" fill="#fff" /></g>
    <path d="M55 134c-5-32-2-55 13-62h28c15 7 18 30 13 62-15 6-39 6-54 0Z" fill="#68847d" /><path d="M90 72h6c15 7 18 30 13 62-6 2.500-12 3.500-18 4 6-22 7-48-1-66Z" fill="#456059" opacity=".5" />
    <path d="M55 127c17 6 37 6 54 0v7c-15 6-39 6-54 0Z" fill="#516b64" /><path d="M66 74c4-6 28-6 32 0-3 9-29 9-32 0Z" fill="#516b64" />
    <path d="M75 56h14v16c-2 5-12 5-14 0Z" fill="#a96d47" />
    <path d="M65 38c0-14 7-21 17-21s17 7 17 21c0 13-7 26-17 26S65 51 65 38Z" fill="#c4875d" /><ellipse cx="65" cy="42" rx="3" ry="5" fill="#b67a52" /><ellipse cx="99" cy="42" rx="3" ry="5" fill="#b67a52" />
    <g transform="translate(82 42) scale(.8)"><Face /></g>
    <path d="M64 38c-8-7-4-17 3-18 0-9 10-13 16-8 8-5 17 0 17 8 8 3 7 13 0 18-1-6-3-9-7-11-7 4-15 4-21 0-4 2-7 5-8 11Z" fill="#33221d" />{thin('M72 20c2-4 6-5 9-3M87 17c4-2 7 0 8 3', '#5b4038', 1.8)}
    <g fill="none" stroke="#cdb385" strokeWidth="1.700"><circle cx="73.500" cy="43.500" r="6" /><circle cx="90.500" cy="43.500" r="6" /><path d="M79.500 43h5" /></g>
    {limb('M63 84C50 94 46 102 48 110', '#78958d', 15)}{limb('M101 84c13 10 17 18 15 26', '#58736c', 15)}
    <g transform="translate(82 107) scale(.82)"><HeldBook cover="#cdb385" shade="#a98f62" skin="#c4875d" /></g>
  </svg>
)

// Sits cross-legged on a rug beside a stack of books
const Reader = () => (
  <svg className="reader" viewBox="0 0 290 226">
    <ellipse cx="118" cy="214" rx="116" ry="11" fill="#7d4047" /><ellipse cx="118" cy="213" rx="104" ry="8" fill="none" stroke="#cdb385" strokeWidth="1.600" strokeDasharray="5 5" />
    <path d="M79 66c-3-30 11-45 31-45s34 15 31 45c2 22 12 36 6 62-3 12-12 14-20 12H93c-8 2-17 0-20-12-6-26 4-40 6-62Z" fill="#1c1a26" />
    <path d="M77 178c-7-36-2-66 15-74h36c17 8 22 38 15 74Z" fill="#c07a5a" /><path d="M121 104h7c17 8 22 38 15 74h-22c8-26 8-54 0-74Z" fill="#8f5238" opacity=".42" />
    <path d="M97 103c3 13 9 21 13 24 4-3 10-11 13-24Z" fill="#ffd9a6" /><path d="M101 88h18v15c-2 9-7 14-9 16-2-2-7-7-9-16Z" fill="#cf966c" />
    <path d="M88 62c0-18 9-27 22-27s22 9 22 27c0 17-10 34-22 34S88 79 88 62Z" fill="#e3ad83" />
    <g transform="translate(110 68)"><Face /></g><circle cx="89" cy="78" r="2.400" fill="#cdb385" /><circle cx="131" cy="78" r="2.400" fill="#cdb385" />
    <path d="M85 74c-6-30 8-45 25-45s31 15 25 45c-6-7-17-18-24-33-6 14-18 26-26 33Z" fill="#1c1a26" />{thin('M111 32c-9 5-17 14-20 25M112 32c9 5 16 13 19 24', '#4a4560', 1.8)}
    <path d="M22 196c-4-20 24-34 58-34h60c34 0 62 14 58 34-3 15-38 16-62 6H84c-24 10-59 9-62-6Z" fill="#4b7281" />
    <path d="M56 208c26-18 80-25 124-9-10 13-32 13-46 5H88c-10 5-21 6-32 4Z" fill="#355663" />{thin('M40 184c12-8 26-11 40-11M180 184c-12-8-26-11-40-11', '#88a8b3', 2, 0.8)}
    <path d="M50 206c1-10 13-14 26-9l17 8c-9 8-37 11-43 1Z" fill="#e3ad83" /><path d="M170 206c-1-10-13-14-26-9l-17 8c9 8 37 11 43 1Z" fill="#cf966c" />{thin('M54 203h4M54 207h5M166 203h-4M166 207h-5', '#a8714c', 1.4)}
    {limb('M84 115C66 130 60 142 64 153', '#cc8a6b', 18)}{limb('M136 115c18 15 24 27 20 38', '#a8643f', 18)}{thin('M56 148c5 3 11 3 16 1M164 148c-5 3-11 3-16 1', '#ffd9a6', 2.4)}
    <g transform="translate(110 147)"><HeldBook cover="#837f9f" shade="#67637f" skin="#e3ad83" /></g>
    <g><rect x="206" y="196" width="78" height="19" rx="4" fill="#a8564a" /><path d="M213 200h71v11h-71Z" fill="#fff4dd" /><rect x="214" y="178" width="66" height="18" rx="4" fill="#68847d" /><path d="M214 182h60v10h-60Z" fill="#fff4dd" /><rect x="209" y="162" width="68" height="16" rx="4" fill="#cdb385" /><path d="M215 165.500h62v9h-62Z" fill="#fff4dd" />{thin('M217 203.500h64M217 207h64M217 185.500h54M218 188.500h53M219 169h55M219 171.500h55', '#d8c9a4', 1)}</g>
    <g><path d="M243 146c-10-4-15-14-13-24 9 3 14 12 13 24ZM243 146c10-4 16-13 15-23-9 2-15 11-15 23ZM243 146c-5-11-3-24 3-32 6 9 5 23-3 32Z" fill="#6f9480" />{thin('M244 144c-1-9 0-17 2-24', '#b3cdbf', 1.4)}<path d="M231 145h25l-3 17h-19Z" fill="#fffdf6" /><path d="M231 145h25l-.8 4.500h-23.500Z" fill="#dbe2e2" /></g>
  </svg>
)

// Writes at a low floor desk by lamplight, facing the letters
const Writer = () => (
  <svg className="writer" viewBox="0 0 310 240">
    <defs>
      <linearGradient id="lamp-beam" x1=".1" y1="0" x2=".45" y2="1"><stop offset="0" stopColor="#ffe9b8" stopOpacity=".8" /><stop offset="1" stopColor="#ffd98a" stopOpacity=".05" /></linearGradient>
      <radialGradient id="lamp-pool"><stop offset="0" stopColor="#ffd98a" stopOpacity=".55" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
    </defs>
    <circle cx="110" cy="136" r="104" fill="url(#lamp-pool)" /><ellipse cx="162" cy="231" rx="144" ry="7" fill="#0b1519" opacity=".8" />
    <g><rect x="62" y="212" width="66" height="15" rx="3" fill="#557f96" /><path d="M68 215h60v9H68Z" fill="#fff4dd" /><rect x="68" y="199" width="56" height="13" rx="3" fill="#837f9f" /><path d="M68 202h51v7H68Z" fill="#fff4dd" /></g>
    {limb('M208 130 176 156 126 155', '#a98f62', 15)}
    <path d="M263 226c9-26-12-37-45-37l-56 7c-19 3-25 14-21 24 3 8 12 10 24 10h84c8 0 12-1 14-4Z" fill="#efe9da" /><path d="M150 214c22-9 64-10 96 4 3 6-3 12-10 12h-68c-12 0-22-4-18-16Z" fill="#d3cbb6" />{thin('M196 197c18-3 38-2 50 6', '#fff', 2, 0.8)}
    <path d="M154 230c-13 0-26-2-26-9 0-6 13-9 27-8l11 4v13Z" fill="#c4875d" />{thin('M132 219h5M133 224h5', '#93603d', 1.4)}
    <path d="M211 208c-3-34-25-66-15-92 7-16 35-16 46 2 17 28 24 62 21 90-14 8-38 8-52 0Z" fill="#cdb385" /><path d="M231 107c5 2 8 6 11 11 17 28 24 62 21 90-7 4-17 6-26 6 7-37 7-77-6-107Z" fill="#7d6538" opacity=".36" /><path d="M211 202c14 7 38 7 52 0v6c-14 8-38 8-52 0Z" fill="#a8564a" />
    <path d="M190 94l20-10 12 22c-3 11-22 15-28 8Z" fill="#a96d47" /><path d="M193 112c8 5 22 1 28-9l5 5c-6 12-24 17-34 11Z" fill="#a8564a" />
    <g transform="translate(194 76) rotate(-10)">
      <path d="M-5-27c-13 0-18 10-17 19 0 4-2 6-6 12-1 2 0 4 4 4 0 3 0 4-1.500 6 1 2 2 3 1.500 5 0 6 5 9 12 8 8 0 16-5 20-13L16-10C14-22 5-27-5-27Z" fill="#c4875d" />
      {thin('M-20 0q4 3.500 8.500.8', '#3a2018', 2)}{thin('M-21-8q5-4 10.500-1', '#3a2018', 2, 0.8)}{thin('M-22 16.500q4 1.500 7-1.500', '#a8433c', 1.8)}<circle cx="-11" cy="9" r="4.400" fill="#ef6a55" opacity=".3" />
      <path d="M-21-11C-20-34 6-41 20-27c13 13 11 36-1 50-6-2-8-9-8-16 0-6-3-9-8-9-4-6-13-11-24-9Z" fill="#241a2e" />{thin('M-14-21C-4-31 12-28 18-14M-6-15C4-22 16-14 18-2', '#4b3a5e', 1.8)}
      <ellipse cx="4" cy="3" rx="4" ry="6" fill="#b67a52" /><circle cx="4" cy="11" r="2.300" fill="#fff" />
    </g>
    <g fill="#241a2e">{[[222, 96, 30], [229, 109, 24], [235, 123, 20], [240, 137, 16], [244, 151, 12]].map(([x, y, r]) => <g key={y} transform={`translate(${x} ${y}) rotate(${-r})`}><ellipse rx="9" ry="10" />{thin('M-6-3Q0 4 6-3', '#4b3a5e', 1.6)}</g>)}<path d="M240 164c6 4 8 14 5 22-7-4-9-13-5-22Z" /></g><rect x="238" y="158" width="13" height="7" rx="3" transform="rotate(-10 244 161)" fill="#a8564a" />
    <path d="M74 97 92 84 168 158H52Z" fill="url(#lamp-beam)" />
    <path d="M40 173h11l-2 57h-8ZM147 173h11l-1 57h-8Z" fill="#96622f" /><path d="M46 178h106v13H46Z" fill="#85552a" /><circle cx="99" cy="184.500" r="2.400" fill="#cdb385" /><rect x="26" y="160" width="146" height="13" rx="4" fill="#d9a56c" /><path d="M26 167h146v2a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4Z" fill="#b57c45" />
    <path d="M78 160c2-7 6-10 12-10 8 0 14 1 20 4 6-3 14-5 24-4 5 0 9 4 11 10Z" fill="#fffdf6" />{thin('M110 154v6M89 154.500q8-.5 15 2M87 157.500q8-.5 14 1.500', '#a9b8bd', 1.3)}
    <path d="M36 160c0-6 6-9 14-9s14 3 14 9Z" fill="#a8564a" />{limb('M50 151 41 118 67 94', '#cf8d80', 4)}<circle cx="41" cy="118" r="4.500" fill="#fffdf6" /><path d="M57 93c0-12 9-22 21-24l17 17-22 23c-9-2-16-8-16-16Z" fill="#a8564a" /><path d="M63 92c1-9 7-15 15-18" fill="none" stroke="#e3b5aa" strokeWidth="2.400" strokeLinecap="round" /><path d="M95 86 73 109l4 3 22-22Z" fill="#fff1c9" />
    <g className="writing">{limb('M129 156 143 128', '#fffdf6', 3)}{limb('M132 150 143 128', '#4b7281', 5)}<path d="M133 141c5-4 13-3 17 2l3 9c-6 4-15 4-19 0-3-3-4-8-1-11Z" fill="#c4875d" />{thin('M134 146q5-1 8 2M135 150q4 0 7 2', '#93603d', 1.3)}</g>
    {limb('M176 161 150 149', '#c4875d', 11)}{limb('M221 128C214 146 208 158 200 166L176 160', '#d9c49b', 17)}{thin('M173 151.500 170 166', '#a8564a', 3)}
  </svg>
)

// Rough width of the name in ems, so the letters fill the same space whatever the name is
const ems = (name) => [...name].reduce((w, ch) => w + (/[iljI.]/.test(ch) ? 0.25 : /[ftr ]/.test(ch) ? 0.32 : /[mwMW]/.test(ch) ? 0.78 : /[A-Z]/.test(ch) ? 0.58 : 0.47), 0)

export default function FooterScene({ name }) {
  // one student sits on the flat top of a T if the name has one, otherwise on the low letter nearest the middle
  const mid = (name.length - 1) / 2, near = (set) => [...name].map((ch, i) => (set.includes(ch) ? i : -1)).filter((i) => i > 0).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0]
  const top = near('T'), seat = top ?? near('acemnosuvwxz')
  return (
    <div className="stand" style={{ '--ems': ems(name).toFixed(2) }} aria-hidden>
      <Plane />
      <div className="word">{seat ? <>{name.slice(0, seat)}<span className={top ? 'high' : ''}>{name[seat]}<Percher /></span>{name.slice(seat + 1)}</> : name}</div>
      <div className="shelf" />
      <Reader /><Writer />
      <div className="floor" />
    </div>
  )
}
