// Writes the site's sample data to backend/learning/fixtures/demo.json, so the Django
// backend starts with the same departments, people, courses, tests and progress.
// Usage: npm run export-demo
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { CATEGORIES, COURSES } = await server.ssrLoadModule('/src/data/courses.js')
  const { seedState, seedLive } = await server.ssrLoadModule('/src/data/seed.js')
  const s = seedState(), now = Date.now()
  // Dates are stored relative to today, so the demo always has open and upcoming items
  const daysFrom = (iso) => Math.round((new Date(iso).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5)
  const minutesFrom = (iso) => Math.round((new Date(iso).getTime() - now) / 60000)

  const data = {
    departments: CATEGORIES.map((c) => ({ slug: c.id, name: c.name, description: c.note, color: c.color, motif: c.motif })),
    users: s.users.map((u) => ({ key: u.id, role: u.role, name: u.name, email: u.email, title: u.title ?? '', bio: u.bio ?? '', joined_days: daysFrom(u.joined) })),
    courses: COURSES.map((c) => ({
      slug: c.id, title: c.title, department: c.cat, teacher: c.teacher, level: c.level, language: c.lang, status: c.status,
      blurb: c.blurb, outcomes: c.outcomes, needs: c.needs, color: c.color, motif: c.motif, rating: c.rating, ratings: c.ratings,
      modules: c.modules.map((m) => ({ key: m.id, title: m.title, lessons: m.lessons.map((l) => ({ key: l.id, title: l.title, minutes: l.min, notes: l.notes })) })),
    })),
    tests: s.tests.map((t) => ({ key: t.id, course: t.course, week: t.week, title: t.title, opens_days: daysFrom(t.opens), minutes: t.min, right: t.right, wrong: t.wrong, questions: t.questions })),
    enrolments: Object.entries(s.learn).flatMap(([uid, own]) => Object.entries(own).map(([course, e]) => ({ student: uid, course, enrolled_days: daysFrom(e.at), done: e.done, last: e.last, completed_days: e.completedAt ? daysFrom(e.completedAt) : null, certificate: e.cert ?? null }))),
    attempts: s.attempts.map((a) => ({ student: a.uid, test: a.test, answers: a.answers, seconds: a.used, taken_days: daysFrom(a.at) })),
    doubts: s.doubts.map((d) => ({ student: d.uid, course: d.course, lesson: d.lesson, text: d.text, answer: d.answer, asked_days: daysFrom(d.at) })),
    live: seedLive().map((l) => ({ course: l.course, title: l.title, starts_in_minutes: minutesFrom(l.start), minutes: l.min, open: !!l.open })),
    notifications: s.inbox.map((n) => ({ user: n.to, text: n.text, link: n.link, read: n.read, days: daysFrom(n.at) })),
  }
  mkdirSync('backend/learning/fixtures', { recursive: true })
  writeFileSync('backend/learning/fixtures/demo.json', JSON.stringify(data, null, 1) + '\n')
  console.log(`Saved backend/learning/fixtures/demo.json: ${data.departments.length} departments, ${data.users.length} users, ${data.courses.length} courses, ${data.tests.length} tests`)
} finally {
  await server.close()
}
