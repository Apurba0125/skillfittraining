// Sample weekly tests. Teachers add their own from their dashboard.
// Each question: q (question), o (four options), a (index of the right option), why (explanation).
const SAMPLE = [
  {
    id: 'mechanics', title: 'Motion and forces', course: 'mechanics-jee', week: 1, opens: -9, min: 12, right: 4, wrong: -1,
    questions: [
      { q: 'A body starts from rest and accelerates at 2 m/s². How far does it travel in 5 s?', o: ['10 m', '20 m', '25 m', '50 m'], a: 2, why: 's = ½at² = ½ × 2 × 25 = 25 m.' },
      { q: 'On level ground with no air resistance, which launch angle gives the greatest range?', o: ['30°', '45°', '60°', '90°'], a: 1, why: 'Range is u² sin 2θ / g, which is greatest when 2θ = 90°.' },
      { q: 'What net force gives a 5 kg block an acceleration of 3 m/s²?', o: ['0.6 N', '1.7 N', '8 N', '15 N'], a: 3, why: 'F = ma = 5 × 3 = 15 N.' },
      { q: 'In uniform circular motion, the work done by the centripetal force in one revolution is', o: ['zero', '2πrF', 'πr²F', 'mv²'], a: 0, why: 'The force is always perpendicular to the displacement, so it does no work.' },
      { q: 'A block just begins to slide when an incline reaches 30°. The coefficient of static friction is about', o: ['0.30', '0.50', '0.58', '0.87'], a: 2, why: 'At the point of sliding, μ = tan θ = tan 30° ≈ 0.577.' },
      { q: 'A spring with k = 200 N/m is compressed by 0.1 m. The energy stored is', o: ['0.5 J', '1 J', '2 J', '20 J'], a: 1, why: 'U = ½kx² = ½ × 200 × 0.01 = 1 J.' },
    ],
  },
  {
    id: 'maths10', title: 'Quadratics and progressions', course: 'maths-class-10', week: 1, opens: -4, min: 10, right: 1, wrong: 0,
    questions: [
      { q: 'What is the discriminant of 2x² − 4x + 3 = 0?', o: ['−8', '8', '40', '−40'], a: 0, why: 'b² − 4ac = 16 − 24 = −8, so there are no real roots.' },
      { q: 'What is the 10th term of 3, 7, 11, …?', o: ['36', '39', '40', '43'], a: 1, why: 'a + 9d = 3 + 9 × 4 = 39.' },
      { q: 'tan 45° + cos 60° equals', o: ['1', '1.5', '2', '0.5'], a: 1, why: 'tan 45° = 1 and cos 60° = 0.5.' },
      { q: 'The zeroes of x² − 5x + 6 are', o: ['1 and 6', '−2 and −3', '2 and 3', '−1 and 6'], a: 2, why: 'x² − 5x + 6 = (x − 2)(x − 3).' },
      { q: 'A fair die is rolled once. What is the probability of a prime number?', o: ['1/6', '1/3', '1/2', '2/3'], a: 2, why: 'The primes are 2, 3 and 5: three of six outcomes.' },
      { q: 'The distance between (0, 0) and (6, 8) is', o: ['7', '10', '14', '48'], a: 1, why: '√(36 + 64) = √100 = 10.' },
    ],
  },
  {
    id: 'python', title: 'Python basics', course: 'python-first-steps', week: 1, opens: -40, min: 8, right: 1, wrong: 0,
    questions: [
      { q: 'In Python 3, what is the type of 3 / 2?', o: ['int', 'float', 'str', 'Fraction'], a: 1, why: 'The / operator always gives a float for integers: 1.5.' },
      { q: 'What does len({1, 2, 2, 3}) return?', o: ['2', '3', '4', 'An error'], a: 1, why: 'A set keeps one copy of each value: {1, 2, 3}.' },
      { q: 'Which of these can be changed after it is created?', o: ['tuple', 'str', 'list', 'int'], a: 2, why: 'Lists are mutable; the other three are not.' },
      { q: "What is 'abc'[::-1]?", o: ["'abc'", "'cba'", "'c'", "'a'"], a: 1, why: 'A step of −1 reads the string backwards.' },
      { q: 'What is list(range(2, 10, 3))?', o: ['[2, 5, 8]', '[2, 5, 8, 11]', '[2, 3, 10]', '[5, 8]'], a: 0, why: 'Start at 2, add 3 each time and stop before 10.' },
      { q: 'When is a default argument value evaluated?', o: ['Every time the function is called', 'Once, when the function is defined', 'Only when it is used', 'When the program ends'], a: 1, why: 'This is why a list used as a default is shared between calls.' },
    ],
  },
  {
    id: 'dbms', title: 'Keys, joins and normal forms', course: 'database-systems', week: 1, opens: -2, min: 8, right: 2, wrong: -0.5,
    questions: [
      { q: 'Second normal form removes which dependency?', o: ['Partial', 'Transitive', 'Multivalued', 'Join'], a: 0, why: '2NF requires every non-key attribute to depend on the whole key.' },
      { q: 'Which ACID property means a transaction happens fully or not at all?', o: ['Consistency', 'Isolation', 'Atomicity', 'Durability'], a: 2, why: 'An atomic transaction cannot be left half done.' },
      { q: 'Which clause filters groups after GROUP BY?', o: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], a: 1, why: 'WHERE filters rows before grouping; HAVING filters the groups.' },
      { q: 'A LEFT JOIN always keeps', o: ['all rows of the left table', 'all rows of the right table', 'only matching rows', 'only rows without a match'], a: 0, why: 'Where the right table has no match, its columns are NULL.' },
      { q: 'A foreign key refers to', o: ['any column', 'a primary or unique key', 'an index only', 'a view'], a: 1, why: 'The referenced columns must identify a row uniquely.' },
      { q: 'Why are B+ trees good for range queries?', o: ['They are stored in memory', 'Their leaves are linked in order', 'They have only two levels', 'They store no keys'], a: 1, why: 'After finding the first key, the database follows the linked leaves.' },
    ],
  },
  {
    id: 'mechanics-2', title: "Newton's laws", course: 'mechanics-jee', week: 2, opens: 3, min: 8, right: 4, wrong: -1,
    questions: [
      { q: 'A 2 kg block rests on a table. The normal force on it is about', o: ['2 N', '9.8 N', '19.6 N', '0 N'], a: 2, why: 'N = mg = 2 × 9.8 = 19.6 N.' },
      { q: 'Two blocks of 2 kg and 3 kg are pushed together by 10 N on a smooth floor. Their acceleration is', o: ['2 m/s²', '3.3 m/s²', '5 m/s²', '10 m/s²'], a: 0, why: 'a = F / (m₁ + m₂) = 10 / 5 = 2 m/s².' },
      { q: 'Which law explains the recoil of a gun?', o: ['First law', 'Second law', 'Third law', 'Law of gravitation'], a: 2, why: 'The bullet pushes back on the gun with an equal and opposite force.' },
      { q: 'A lift accelerates upwards. The reading on a weighing scale inside it is', o: ['more than mg', 'less than mg', 'equal to mg', 'zero'], a: 0, why: 'N − mg = ma, so N = m(g + a).' },
    ],
  },
]

// Opening dates are placed relative to today, so the sample always has open and upcoming tests
export const seedTests = () => SAMPLE.map(({ opens, ...t }) => {
  const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + opens)
  return { ...t, opens: d.toISOString(), published: true }
})
export const isOpen = (t) => t.published && new Date(t.opens) <= new Date()

export function scoreTest(test, answers) {
  let right = 0, wrong = 0
  test.questions.forEach((q, i) => {
    if (answers[i] == null) return
    answers[i] === q.a ? right++ : wrong++
  })
  const score = right * test.right + wrong * test.wrong
  const max = test.questions.length * test.right
  return { right, wrong, skipped: test.questions.length - right - wrong, score, max, pct: Math.max(0, Math.round((score / max) * 100)) }
}
