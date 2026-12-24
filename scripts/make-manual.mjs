// Takes the manual's screenshots from the running app, then saves it as a PDF.
// Set SITE to photograph a site that is already running, such as SITE=http://localhost:5173
// Usage: npm run manual   (needs Microsoft Edge or Google Chrome, MySQL and the API: npm run api)
// Run `python manage.py seed_demo --reset` in backend/ first so the pictures show the sample data.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = process.env.SITE ? null : await createServer({ server: { port: 5199 }, logLevel: 'error' })
await server?.listen()
const base = (process.env.SITE ?? server.resolvedUrls.local[0]).replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }))

// Test pages use the database's IDs
const state = await (await fetch(`${base}/api/state`)).json()
if (!state.courses) throw new Error('The API is not answering. Start MySQL and run: npm run api')
const testId = state.tests.find((t) => t.course === 'mechanics-jee' && t.week === 1)?.id

const SHOTS = {
  guest: [['home', '/'], ['login', '/login'], ['courses', '/courses'], ['course', '/courses/mechanics-jee'], ['cart', '/cart'], ['register', '/register'], ['live', '/live'], ['offline', '/offline']],
  student: [['lesson', '/learn/mechanics-jee'], ['test', `/tests/${testId}`], ['certificate', '/certificate/python-first-steps'], ['purchases', '/student/purchases'], ['quiz', ''], ['profile', '/profile']],
  teacher: [['teacher', '/teach'], ['editor', '/teach/courses/mechanics-jee'], ['test-editor', `/teach/tests/${testId}`], ['videos', '/teach/videos'], ['offline-form', '/teach/offline'], ['quiz-editor', '']],
  admin: [['admin', '/admin'], ['admin-courses', '/admin/courses'], ['admin-teacher', '/admin/users?add=teacher'], ['admin-videos', '/admin/videos'], ['admin-chat', '/admin/chat']],
}
try {
  for (const [role, shots] of Object.entries(SHOTS)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    if (role !== 'guest') {
      await page.goto(`${base}/login`)
      await page.getByRole('button', { name: role[0].toUpperCase() + role.slice(1), exact: true }).click()
      await page.waitForURL(/\/(student|teach|admin)$/)
    }
    // The quiz pictures need a module with a quiz; without one the old pictures are kept
    const quizCourse = state.courses.find((c) => c.id === 'database-systems'), quizModule = quizCourse?.modules.find((m) => m.quiz?.count)
    for (const [name, at] of shots) {
      const path = name === 'quiz' ? `/learn/${quizCourse?.id}?quiz=${quizModule?.id}` : name === 'quiz-editor' ? `/teach/courses/${quizCourse?.id}` : at
      if (name.startsWith('quiz') && !quizModule) continue
      await page.setViewportSize({ width: 1280, height: name === 'certificate' ? 1180 : 800 })
      if (name === 'cart') { await page.goto(`${base}/courses/mechanics-jee`, { waitUntil: 'networkidle' }); await page.getByRole('button', { name: 'Add to cart' }).click(); await page.waitForTimeout(300) }
      await page.goto(base + path, { waitUntil: 'networkidle' })
      if (name === 'admin-teacher') await page.locator('dialog[open]').waitFor()
      if (name === 'certificate') await page.locator('img.cert').waitFor()
      if (name === 'register') {
        await page.getByLabel('Email').fill('new.student@example.com')
        await page.getByRole('button', { name: 'Send code' }).first().click()
        await page.locator('.hint-box').waitFor()
      }
      if (name === 'test') {
        await page.getByRole('button', { name: 'Start test' }).click()
        await page.locator('.opt').nth(2).click()
        await page.getByRole('button', { name: 'Next', exact: true }).click()
        await page.getByRole('button', { name: 'Flag for later' }).click()
      }
      if (name === 'offline-form') { await page.getByRole('button', { name: 'Schedule a class' }).click(); await page.locator('dialog[open]').waitFor() }
      if (name === 'quiz-editor') {
        await page.locator('details.quiz-edit summary').first().click()
        await page.locator('details.quiz-edit').first().evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - 100, behavior: 'instant' }))
      }
      if (await page.locator('video').count()) await page.waitForTimeout(1200)
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `public/manual/${name}.png` })
    }
    await page.close()
  }
  const page = await browser.newPage()
  await page.goto(`${base}/help?for=all`, { waitUntil: 'networkidle' })
  await page.locator('.prose img').evaluateAll((all) => Promise.all(all.map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}) })))
  await page.pdf({ path: 'docs/User manual.pdf', format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font:9px sans-serif;width:100%;text-align:center;color:#666"><span class="pageNumber"></span> of <span class="totalPages"></span></div>' })
  console.log('Saved public/manual/*.png and docs/User manual.pdf')
} finally {
  await browser.close()
  await server?.close()
}
