import { useEffect } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { marked } from 'marked'
import { homeFor, useStore } from '../store'
import { BRAND } from '../data/seed'
import { Btn } from '../components/ui'
import manual from '../manual.md?raw'

/* One file, src/manual.md, holds the manual. A section headed “Students: …”, “Teachers: …” or “Administrators: …” is shown
   only to them; the other sections are for everyone. /help?for=all shows all of it, for the PDF. */
const WHO = { student: ['Students', 'Student', 'Find and buy courses, watch your lessons, pass the quizzes and earn your certificates.'],
  teacher: ['Teachers', 'Teacher', 'Build your courses, upload videos, write quizzes and tests, hold live classes and answer doubts.'],
  admin: ['Administrators', 'Administrator', 'Manage departments, courses, videos, payments, people and everything else on the website.'] }
const OWN = /^(Students|Teachers|Administrators): */

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
marked.use({ renderer: { heading({ tokens, depth, text }) { return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>` } } })
const source = manual.replaceAll('\r\n', '\n').replaceAll('{{brand}}', BRAND.name).replaceAll('{{email}}', BRAND.email).replaceAll('](/', `](${import.meta.env.BASE_URL}`)
const [intro, ...parts] = source.split(/^## /m)
const html = (md) => marked.parse(md).replaceAll('<table>', '<div class="tw"><table>').replaceAll('</table>', '</table></div>')

function build(role) {
  if (role === 'all') return { toc: parts.map((p) => p.split('\n')[0].trim()), html: html(source) }
  const [group, name, text] = WHO[role]
  const mine = parts.filter((p) => !OWN.test(p) || p.startsWith(`${group}:`)).map((p) => {
    const x = p.replace(OWN, '')
    return x[0].toUpperCase() + x.slice(1)
  })
  let body = mine.map((p) => `## ${p}`).join('')
  if (role !== 'student') body = body.replace(/^\| Cart \|.*\n/m, '')  // only students buy courses
  return { toc: mine.map((p) => p.split('\n')[0].trim()), html: html(`# ${name} manual\n\n${text}\n\n${body}`) }
}
const made = {}
const get = (role) => (made[role] ??= build(role))

const useJump = () => { const { hash } = useLocation(); useEffect(() => { const id = decodeURIComponent(hash.slice(1)); if (id) document.getElementById(id)?.scrollIntoView() }, [hash]) }

// Inside a dashboard: the manual of that role only
export function PanelHelp({ role }) {
  useJump()
  const m = get(role)
  return <div className="stack l"><nav className="card stack s no-print" aria-label="Manual contents"><div className="row between"><h2 className="h4">In this manual</h2><Btn size="sm" kind="line" icon={Printer} onClick={() => window.print()}>Print or save as PDF</Btn></div><div className="manual-toc">{m.toc.map((t) => <Link key={t} to={`#${slug(t)}`}>{t}</Link>)}</div></nav>
    <article className="prose" dangerouslySetInnerHTML={{ __html: m.html }} /></div>
}

// The public page: someone logged in goes to the manual in their own panel; visitors see how to join and study
export function HelpPage() {
  const { user } = useStore(), [sp] = useSearchParams(), { hash } = useLocation(), all = sp.get('for') === 'all'
  useJump()
  if (user && !all) return <Navigate to={`${homeFor(user.role)}/help${hash}`} replace />
  const m = get(all ? 'all' : 'student')
  return <div className="wrap page manual"><nav aria-label="Manual contents">{m.toc.map((t) => <Link key={t} to={`${all ? '?for=all' : ''}#${slug(t)}`}>{t}</Link>)}</nav><article className="prose" dangerouslySetInnerHTML={{ __html: m.html }} /></div>
}
