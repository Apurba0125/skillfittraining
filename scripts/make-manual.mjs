// Takes the manual's screenshots from the running app, then saves it as a PDF.
// Usage: npm run manual   (needs Microsoft Edge or Google Chrome)
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { port: 5199 }, logLevel: 'error' })
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'msedge' }).catch(() => chromium.launch({ channel: 'chrome' }))

const SHOTS = {
  guest: [['home', '/'], ['login', '/login'], ['courses', '/courses'], ['course', '/courses/mechanics-jee'], ['live', '/live']],
  student: [['lesson', '/learn/mechanics-jee'], ['test', '/tests/mechanics'], ['certificate', '/certificate/python-first-steps']],
  teacher: [['teacher', '/teach'], ['editor', '/teach/courses/mechanics-jee']],
  admin: [['admin', '/admin']],
}
try {
  for (const [role, shots] of Object.entries(SHOTS)) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
    if (role !== 'guest') {
      await page.goto(`${base}/login`)
      await page.getByRole('button', { name: role[0].toUpperCase() + role.slice(1), exact: true }).click()
      await page.waitForURL(/\/(student|teach|admin)$/)
    }
    for (const [name, path] of shots) {
      await page.setViewportSize({ width: 1280, height: name === 'certificate' ? 900 : 800 })
      await page.goto(base + path, { waitUntil: 'networkidle' })
      if (name === 'test') {
        await page.getByRole('button', { name: 'Start test' }).click()
        await page.locator('.opt').nth(2).click()
        await page.getByRole('button', { name: 'Next', exact: true }).click()
        await page.getByRole('button', { name: 'Flag for later' }).click()
      }
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `public/manual/${name}.png` })
    }
    await page.close()
  }
  const page = await browser.newPage()
  await page.goto(`${base}/help`, { waitUntil: 'networkidle' })
  await page.pdf({ path: 'docs/User manual.pdf', format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '18mm', left: '16mm', right: '16mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font:9px sans-serif;width:100%;text-align:center;color:#666"><span class="pageNumber"></span> of <span class="totalPages"></span></div>' })
  console.log('Saved public/manual/*.png and docs/User manual.pdf')
} finally {
  await browser.close()
  await server.close()
}
