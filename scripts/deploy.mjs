// Builds the app and publishes it to GitHub Pages, on the gh-pages branch.
// Usage: npm run deploy          Add -- --dry to build into dist without publishing.
import { execFileSync } from 'node:child_process'
import { copyFileSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
const origin = git(['remote', 'get-url', 'origin'])
const [, owner, repo] = origin.match(/github\.com[/:]([^/]+)\/(.+?)(?:\.git)?$/) ?? []
if (!repo) throw new Error(`The origin remote is not a GitHub repository: ${origin}`)

await build({ base: `/${repo}/`, logLevel: 'error' })

// GitHub Pages only serves files. These copies let each public page open directly; 404.html covers every other address.
const pages = ['404', 'courses', 'live', 'tests', 'plans', 'teachers', 'about', 'contact', 'verify', 'help', 'terms', 'login', 'signup']
for (const p of pages) copyFileSync('dist/index.html', `dist/${p}.html`)
writeFileSync('dist/.nojekyll', '')

if (!process.argv.includes('--dry')) {
  const who = ['name', 'email'].flatMap((k) => ['-c', `user.${k}=${git(['config', `user.${k}`])}`])
  rmSync('dist/.git', { recursive: true, force: true })
  git(['init', '-q', '-b', 'gh-pages'], 'dist')
  git(['add', '-A'], 'dist')
  git([...who, 'commit', '-q', '-m', `Publish ${git(['rev-parse', '--short', 'HEAD'])}`], 'dist')
  // the branch only ever holds the latest build, so it is replaced each time
  // sent in one piece: slow connections can time out when git splits the upload
  git(['-c', 'http.postBuffer=52428800', 'push', '-q', '--force', origin, 'gh-pages'], 'dist')
  rmSync('dist/.git', { recursive: true, force: true })
  console.log(`Published. In a minute or two: https://${owner.toLowerCase()}.github.io/${repo}/`)
}
