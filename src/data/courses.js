// Sample catalogue. Lessons are written as "Title|minutes". Every course is free to join.

export const CATEGORIES = [
  { id: 'school', name: 'School', note: 'Class 6 to 10', color: '#f2a71b', motif: 'triangle' },
  { id: 'exams', name: 'Entrance exams', note: 'JEE and NEET', color: '#8c2340', motif: 'pulley' },
  { id: 'university', name: 'University', note: 'B.Tech, BCA, B.Sc', color: '#17694d', motif: 'tree' },
  { id: 'programming', name: 'Programming', note: 'Python, web, apps', color: '#0f7c86', motif: 'code' },
  { id: 'data', name: 'Data and AI', note: 'Analysis to models', color: '#6a4bb0', motif: 'bars' },
  { id: 'career', name: 'Career skills', note: 'Work and interviews', color: '#e8613c', motif: 'speech' },
]
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced']
export const LANGS = ['English', 'Hindi', 'Bengali']
export const COVER_COLORS = ['#f2a71b', '#8c2340', '#17694d', '#0f7c86', '#6a4bb0', '#e8613c', '#3f8fd9', '#b98350', '#3c4a5e']

// Sample teacher's notes for a few lessons
const NOTES = {
  'mechanics-jee/m0l0': 'Key ideas\n• Position says where; displacement says how far and in which direction from the start.\n• Velocity is the slope of the position–time graph. Acceleration is the slope of the velocity–time graph.\n• The area under a velocity–time graph is the displacement.\n\nBefore the next lesson: sketch x–t and v–t graphs for a ball thrown straight up.',
  'mechanics-jee/m0l1': 'The three equations\n• v = u + at\n• s = ut + ½at²\n• v² = u² + 2as\n\nPick the equation that leaves out the quantity you were not given and do not need.',
  'mechanics-jee/m1l0': 'Drawing a free-body diagram\n1. Draw the body alone, as a dot or a box.\n2. Add only the forces acting on it: weight, normal, friction, tension, applied.\n3. Choose axes along the motion, then write ΣF = ma for each axis.',
  'database-systems/m0l0': 'Entities are the things you store (Student, Course). Relationships connect them (enrols in). Attributes describe either one.\n\nA many-to-many relationship becomes its own table in the relational model.',
  'python-first-steps/m0l0': 'Install Python 3, then open a terminal and type python to start the interactive shell. Type exit() to leave it.',
}

const build = (c) => ({
  status: 'published',
  ...c,
  modules: c.modules.map(([title, lessons], m) => ({
    id: `m${m}`,
    title,
    lessons: lessons.map((raw, l) => {
      const [t, min] = raw.split('|')
      return { id: `m${m}l${l}`, title: t, min: Number(min), video: '', videoFile: null, notes: NOTES[`${c.id}/m${m}l${l}`] ?? '', notesFile: null }
    }),
  })),
})

export const COURSES = [
  {
    id: 'mechanics-jee', title: 'Mechanics for JEE', cat: 'exams', motif: 'pulley', color: '#8c2340', teacher: 't1',
    level: 'Intermediate', lang: 'English', rating: 4.7, ratings: 812, learners: 5240, updated: '2026-11',
    blurb: 'Motion, forces, energy and rotation, taught through free-body diagrams and past-paper style problems.',
    outcomes: ['Draw a correct free-body diagram for any block, pulley or incline', 'Choose between force and energy methods quickly', 'Solve rotation problems using torque and angular momentum', 'Finish a 30-question mechanics paper on time'],
    needs: ['Class 11 algebra and basic trigonometry'],
    modules: [
      ['Motion', ['Position, velocity and graphs|18', 'Uniform acceleration|22', 'Projectile motion|26']],
      ["Newton's laws", ['Free-body diagrams|20', 'Friction and inclines|24', 'Pulleys and constraints|28']],
      ['Energy and rotation', ['Work and kinetic energy|21', 'Collisions|25', 'Torque and rolling|31']],
    ],
  },
  {
    id: 'cell-biology-neet', title: 'Cell Biology for NEET', cat: 'exams', motif: 'cell', color: '#e8613c', teacher: 't4',
    level: 'Intermediate', lang: 'Hindi', rating: 4.6, ratings: 640, learners: 4380, updated: '2026-10',
    blurb: 'Cell structure, division and biomolecules with labelled diagrams you can redraw in the exam.',
    outcomes: ['Label and explain every organelle', 'Compare mitosis and meiosis stage by stage', 'Answer assertion-reason questions with confidence'],
    needs: ['Class 10 science'],
    modules: [
      ['The cell', ['Cell theory and cell types|16', 'Membrane and transport|23', 'Organelles and what they do|27']],
      ['Biomolecules', ['Proteins and enzymes|24', 'Carbohydrates and lipids|19', 'Nucleic acids|22']],
      ['Cell division', ['The cell cycle|18', 'Mitosis|21', 'Meiosis|26']],
    ],
  },
  {
    id: 'maths-class-10', title: 'Class 10 Mathematics', cat: 'school', motif: 'triangle', color: '#f2a71b', teacher: 't2',
    level: 'Beginner', lang: 'Bengali', rating: 4.8, ratings: 1104, learners: 7610, updated: '2026-09',
    blurb: 'The full year, chapter by chapter, with worked examples and board-style practice after each one.',
    outcomes: ['Solve quadratic equations three ways', 'Use trigonometric ratios in height and distance problems', 'Write geometry proofs in clear steps'],
    needs: ['Class 9 mathematics'],
    modules: [
      ['Algebra', ['Real numbers|17', 'Quadratic equations|25', 'Arithmetic progressions|21']],
      ['Geometry', ['Similar triangles|24', 'Circles and tangents|22', 'Coordinate geometry|20']],
      ['Trigonometry and data', ['Trigonometric ratios|23', 'Heights and distances|26', 'Probability|18']],
    ],
  },
  {
    id: 'science-class-9', title: 'Class 9 Science', cat: 'school', motif: 'flask', color: '#3f8fd9', teacher: 't4',
    level: 'Beginner', lang: 'English', rating: 4.5, ratings: 388, learners: 2950, updated: '2026-08',
    blurb: 'Matter, motion and living things, built around experiments you can do at home.',
    outcomes: ['Explain changes of state using particles', 'Read distance-time graphs', 'Describe plant and animal tissues'],
    needs: ['No prior study needed'],
    modules: [
      ['Matter', ['States of matter|15', 'Mixtures and separation|20']],
      ['Motion', ['Speed and velocity|18', 'Force and inertia|22']],
      ['Life', ['Cells|19', 'Tissues|21']],
    ],
  },
  {
    id: 'python-first-steps', title: 'Python: First Steps', cat: 'programming', motif: 'code', color: '#0f7c86', teacher: 't3',
    level: 'Beginner', lang: 'English', rating: 4.7, ratings: 2210, learners: 15800, updated: '2026-11',
    blurb: 'Write your first programs, from variables to functions, with a small project at the end.',
    outcomes: ['Write and run Python programs', 'Use lists, dictionaries and loops', 'Split a problem into functions', 'Build a marks calculator'],
    needs: ['A computer; no programming experience'],
    modules: [
      ['Getting started', ['Installing Python|9', 'Variables and types|16', 'Reading input|12']],
      ['Control flow', ['If and else|15', 'Loops|21']],
      ['Functions and project', ['Writing functions|20', 'Project: marks calculator|32']],
    ],
  },
  {
    id: 'react-interfaces', title: 'Building Interfaces with React', cat: 'programming', motif: 'atom', color: '#3c4a5e', teacher: 't3',
    level: 'Intermediate', lang: 'English', rating: 4.6, ratings: 731, learners: 4120, updated: '2026-12',
    blurb: 'Components, state and routing, finishing with a multi-page app you can deploy.',
    outcomes: ['Break a design into components', 'Manage state without confusion', 'Add routing and forms', 'Deploy a finished app'],
    needs: ['HTML, CSS and basic JavaScript'],
    modules: [
      ['Components', ['Thinking in components|17', 'Props and lists|22', 'Styling|19']],
      ['State', ['useState|24', 'Forms|23', 'Effects|27']],
      ['A complete app', ['Routing|25', 'Sharing state|28', 'Build and deploy|18']],
    ],
  },
  {
    id: 'database-systems', title: 'Database Management Systems', cat: 'university', motif: 'cylinder', color: '#17694d', teacher: 't1',
    level: 'Intermediate', lang: 'English', rating: 4.5, ratings: 496, learners: 3370, updated: '2026-10',
    blurb: 'ER models, SQL, normal forms and transactions, matched to a semester syllabus.',
    outcomes: ['Design a schema from a written requirement', 'Write joins and grouped queries', 'Normalise a table to BCNF', 'Explain isolation levels'],
    needs: ['Basic programming'],
    modules: [
      ['Design', ['Why databases|14', 'ER diagrams|24', 'From ER to tables|21']],
      ['SQL', ['Select and filter|19', 'Joins|26', 'Grouping|22']],
      ['Theory', ['Normal forms|30', 'Transactions|27', 'Indexing|23']],
    ],
  },
  {
    id: 'data-structures', title: 'Data Structures and Algorithms', cat: 'university', motif: 'tree', color: '#b98350', teacher: 't5',
    level: 'Advanced', lang: 'English', rating: 4.8, ratings: 1390, learners: 8920, updated: '2026-11',
    blurb: 'Arrays to graphs, with the reasoning behind every running time and plenty of traced examples.',
    outcomes: ['Pick the right structure for a problem', 'Prove a running time', 'Trace tree and graph algorithms by hand', 'Use dynamic programming'],
    needs: ['One programming language', 'Class 12 mathematics'],
    modules: [
      ['Linear structures', ['Arrays and complexity|21', 'Linked lists|24', 'Stacks and queues|22']],
      ['Trees and hashing', ['Binary search trees|28', 'Heaps|25', 'Hash tables|23']],
      ['Graphs and beyond', ['BFS and DFS|29', 'Shortest paths|33', 'Dynamic programming|36']],
    ],
  },
  {
    id: 'data-analysis', title: 'Data Analysis with Python and SQL', cat: 'data', motif: 'bars', color: '#6a4bb0', teacher: 't5',
    level: 'Beginner', lang: 'English', rating: 4.4, ratings: 422, learners: 2760, updated: '2026-09',
    blurb: 'Clean a messy file, ask it questions and present the answer as a chart people understand.',
    outcomes: ['Clean data with pandas', 'Query tables with SQL', 'Choose the right chart', 'Write a one-page finding'],
    needs: ['Basic Python'],
    modules: [
      ['Data in hand', ['Loading files|15', 'Cleaning|26']],
      ['Questions', ['Filtering and grouping|24', 'SQL for analysis|28']],
      ['Answers', ['Charts that explain|22', 'Project: exam results|35']],
    ],
  },
  {
    id: 'machine-learning', title: 'Machine Learning Foundations', cat: 'data', motif: 'scatter', color: '#0f7c86', teacher: 't5',
    level: 'Advanced', lang: 'English', rating: 4.7, ratings: 905, learners: 5060, updated: '2026-12',
    blurb: 'Regression, trees and neural networks, with the mathematics shown and every model tested honestly.',
    outcomes: ['Train and evaluate models', 'Spot overfitting', 'Explain gradient descent', 'Compare models fairly'],
    needs: ['Python', 'Linear algebra and probability'],
    modules: [
      ['Regression', ['What learning means|18', 'Linear regression|27', 'Gradient descent|29']],
      ['Classification', ['Logistic regression|25', 'Decision trees|24', 'Measuring results|22']],
      ['Neural networks', ['One neuron|20', 'Backpropagation|34', 'Project: digit reader|38']],
    ],
  },
  {
    id: 'interview-english', title: 'Spoken English for Interviews', cat: 'career', motif: 'speech', color: '#e8613c', teacher: 't2',
    level: 'Beginner', lang: 'Bengali', rating: 4.3, ratings: 517, learners: 3980, updated: '2026-07',
    blurb: 'Practise the answers interviewers ask for, with speaking drills after every lesson.',
    outcomes: ['Introduce yourself in one minute', 'Describe a project clearly', 'Handle questions you did not expect'],
    needs: ['Basic reading in English'],
    modules: [
      ['Speaking clearly', ['Sounds and stress|14', 'Introducing yourself|18']],
      ['The interview', ['Describing your work|22', 'Difficult questions|24']],
      ['Practice', ['Mock interview one|28', 'Mock interview two|28']],
    ],
  },
  {
    id: 'financial-accounting', title: 'Financial Accounting Basics', cat: 'career', motif: 'ledger', color: '#17694d', teacher: 't2',
    level: 'Beginner', lang: 'Hindi', rating: 4.5, ratings: 275, learners: 1840, updated: '2026-08',
    blurb: 'Journal, ledger and final accounts for commerce students and small business owners.',
    outcomes: ['Record any transaction in the journal', 'Prepare a trial balance', 'Read a balance sheet'],
    needs: ['No prior study needed'],
    modules: [
      ['Recording', ['Debit and credit|17', 'Journal entries|23', 'Posting to the ledger|21']],
      ['Reporting', ['Trial balance|19', 'Profit and loss|25', 'Balance sheet|24']],
    ],
  },
  {
    id: 'operating-systems', title: 'Operating Systems', cat: 'university', motif: 'code', color: '#3c4a5e', teacher: 't1', status: 'review',
    level: 'Intermediate', lang: 'English', rating: 0, ratings: 0, learners: 0, updated: '2026-12',
    blurb: 'Processes, scheduling, memory and file systems, with small programs that show each idea.',
    outcomes: ['Compare scheduling methods', 'Explain paging', 'Find and avoid a deadlock'],
    needs: ['C or Python programming'],
    modules: [
      ['Processes', ['What an OS does|16', 'Process states|20', 'Scheduling|27']],
      ['Memory and files', ['Paging|28', 'Deadlock|25', 'File systems|22']],
    ],
  },
].map(build)

export const allLessons = (c) => c.modules.flatMap((m) => m.lessons)
export const totalMin = (c) => allLessons(c).reduce((a, l) => a + Number(l.min || 0), 0)
export const catName = (id) => CATEGORIES.find((c) => c.id === id)?.name ?? id
