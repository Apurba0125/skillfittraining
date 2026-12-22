// The SkillFit Training Academy book mark, drawn from the logo (public/brand/skillfit-logo.png)
export const BRAND_COLORS = { navy: '#293f4b', sage: '#68847d', gold: '#bca377' }

export function Mark({ className, title }) {
  return (
    <svg className={className} viewBox="140 40 440 408" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M209 113 346 160 492 48v73L346 190 209 143Z" fill={BRAND_COLORS.gold} />
      <path d="M152 152 345 216v222L152 357Z" fill={BRAND_COLORS.navy} />
      <path d="M372 216 565 152v205L372 438Z" fill={BRAND_COLORS.sage} />
      <g fill="none" stroke="#fff" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round">
        <path d="M206 234 290 262M206 274 290 302" />
        <path d="M424 311 459 255h50v45" />
      </g>
    </svg>
  )
}
