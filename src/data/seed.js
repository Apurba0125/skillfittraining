import { COURSES, allLessons } from './courses'
import { seedTests } from './tests'

// Change the platform's name and contact details here; every page reads them.
export const BRAND = {
  name: 'SkillFit Training',
  email: 'help@skillfittraining.test',
  phone: '555-0100',
}

const daysAgo = (d, h = 11) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, 0, 0, 0); return x.toISOString() }

const USERS = [
  { id: 'u1', role: 'student', name: 'Riya Sen', email: 'student@skillfittraining.test' },
  { id: 't1', role: 'teacher', name: 'Meera Nair', email: 'teacher@skillfittraining.test', title: 'Physics and computer science', bio: 'Teaches mechanics and database systems with worked problems first and theory second.' },
  { id: 'a1', role: 'admin', name: 'Arvind Rao', email: 'admin@skillfittraining.test' },
  { id: 't2', role: 'teacher', name: 'Sourav Dutta', email: 'sourav@skillfittraining.test', title: 'Mathematics and commerce', bio: 'Teaches in Bengali and Hindi, and writes board-style practice sets.' },
  { id: 't3', role: 'teacher', name: 'Nikhil Joshi', email: 'nikhil@skillfittraining.test', title: 'Programming', bio: 'Builds a small working program in every lesson.' },
  { id: 't4', role: 'teacher', name: 'Farah Khan', email: 'farah@skillfittraining.test', title: 'Biology and science', bio: 'Explains science through diagrams and home experiments.' },
  { id: 't5', role: 'teacher', name: 'Ananya Iyer', email: 'ananya@skillfittraining.test', title: 'Algorithms and machine learning', bio: 'Shows the reasoning behind every algorithm before the code.' },
  { id: 'u2', role: 'student', name: 'Kabir Das', email: 'kabir@skillfittraining.test' },
  { id: 'u3', role: 'student', name: 'Ishita Roy', email: 'ishita@skillfittraining.test' },
  { id: 'u4', role: 'student', name: 'Dev Patel', email: 'dev@skillfittraining.test' },
].map((u, i) => ({ status: 'active', joined: daysAgo(200 - i * 14), phone: '', ...u }))

const course = (id) => COURSES.find((c) => c.id === id)
const progress = (id, n, ago) => {
  const ls = allLessons(course(id)).map((l) => l.id)
  return { at: daysAgo(ago), done: ls.slice(0, n), last: ls[Math.min(n, ls.length - 1)], notes: {} }
}
// Live classes are placed relative to today, so the timetable is never empty.
export function seedLive() {
  const at = (day, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + day); d.setHours(h, m, 0, 0); return d.toISOString() }
  return [
    { id: 'lv1', title: 'Free-body diagrams: 10 problems', course: 'mechanics-jee', teacher: 't1', start: new Date(Date.now() - 10 * 60000).toISOString(), min: 90 },
    { id: 'lv2', title: 'Quadratic equations doubt session', course: 'maths-class-10', teacher: 't2', start: at(1, 17), min: 60, open: true },
    { id: 'lv3', title: 'SQL joins, live', course: 'database-systems', teacher: 't1', start: at(1, 19), min: 60 },
    { id: 'lv4', title: 'Your first Python program', course: 'python-first-steps', teacher: 't3', start: at(2, 18), min: 45, open: true },
    { id: 'lv5', title: 'Meiosis in one hour', course: 'cell-biology-neet', teacher: 't4', start: at(3, 16, 30), min: 60 },
    { id: 'lv6', title: 'Shortest paths, traced by hand', course: 'data-structures', teacher: 't5', start: at(4, 20), min: 75 },
    { id: 'lv7', title: 'How to read a model score', course: 'machine-learning', teacher: 't5', start: at(5, 19), min: 60, open: true },
  ]
}

export const seedState = () => ({
  uid: null,
  users: USERS,
  courses: COURSES,
  tests: seedTests(),
  saved: { u1: ['machine-learning', 'data-structures'] },
  reminders: { u1: ['lv3'] },
  live: [],
  cancelled: [],
  learn: {
    u1: {
      'mechanics-jee': progress('mechanics-jee', 4, 21),
      'database-systems': progress('database-systems', 2, 12),
      'python-first-steps': { ...progress('python-first-steps', 7, 70), completedAt: daysAgo(30), cert: 'SFS649126' },
    },
    u2: { 'mechanics-jee': progress('mechanics-jee', 6, 40) },
    u3: { 'data-structures': progress('data-structures', 3, 25) },
  },
  attempts: [{ id: 'at1', uid: 'u1', test: 'python', at: daysAgo(31), answers: [1, 1, 2, 1, 0, 0], used: 262 }],
  doubts: [
    { id: 'd1', uid: 'u1', course: 'mechanics-jee', lesson: 'm1l1', text: 'Why does friction act up the slope when the block is at rest?', at: daysAgo(1, 18), answer: '' },
    { id: 'd2', uid: 'u1', course: 'database-systems', lesson: 'm0l1', text: 'When should a relationship become its own table?', at: daysAgo(6), answer: 'When it is many-to-many, or when the relationship has attributes of its own, such as the date a student joined a course.', answeredAt: daysAgo(5) },
    { id: 'd3', uid: 'u2', course: 'mechanics-jee', lesson: 'm1l2', text: 'Is the tension the same on both sides of a pulley that has mass?', at: daysAgo(2), answer: '' },
  ],
  reviews: [],
  messages: [],
  inbox: [
    { id: 'n1', to: 'u1', text: 'Meera Nair answered your doubt in Database Management Systems.', link: '/student/doubts', at: daysAgo(5), read: false },
    { id: 'n2', to: 'u1', text: 'Your certificate for Python: First Steps is ready.', link: '/student/certificates', at: daysAgo(30), read: true },
    { id: 'n3', to: 't1', text: 'Riya Sen asked a doubt in Mechanics for JEE.', link: '/teach/doubts', at: daysAgo(1, 18), read: false },
    { id: 'n4', to: 'a1', text: 'Meera Nair sent Operating Systems for review.', link: '/admin/courses', at: daysAgo(1), read: false },
  ],
})
