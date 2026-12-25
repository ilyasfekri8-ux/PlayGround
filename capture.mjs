import { createRequire } from 'node:module'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const runtime = join(process.env.HOME, '.local/share/omgithub-playwright')
const require = createRequire(join(runtime, 'package.json'))
const { chromium } = require('playwright')
const url = process.env.CAPTURE_URL
const output = process.env.CAPTURE_DIR

if (!url || !output) throw new Error('CAPTURE_URL and CAPTURE_DIR are required.')
try {
  new URL(url)
} catch {
  throw new Error(`CAPTURE_URL must be an absolute URL: ${url}`)
}

await mkdir(output, { recursive: true })
let browser
let exitCode = 0
const infrastructureError = error => Object.assign(error, { exitCode: 75 })
try {
  let config
  try {
    config = JSON.parse(await readFile(join(runtime, process.platform === 'darwin' ? 'metal.json' : 'linux.json'), 'utf8'))
  } catch (error) {
    throw infrastructureError(error)
  }
  if (process.platform === 'linux') {
    try {
      process.env.DISPLAY ||= ':' + (await readFile(join(runtime, 'display'), 'utf8')).trim()
    } catch (error) {
      throw infrastructureError(error)
    }
  }
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 }).catch(error => { throw infrastructureError(error) })

  for (const [name, width, height, mobile] of [['desktop', 1440, 900, false], ['mobile', 390, 844, true]]) {
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile }).catch(error => { throw infrastructureError(error) })
    const page = await context.newPage()
    page.setDefaultTimeout(30000)
    const pageErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    const response = await page.goto(url, { waitUntil: 'load', timeout: 45000 }).catch(error => { throw infrastructureError(error) })
    if (!response?.ok()) {
      const status = response?.status()
      const retryable = !status || [408, 429, 500, 502, 503, 504].includes(status)
      throw Object.assign(new Error(`Preview navigation failed (${status || 'no HTTP response'}) at ${url}`), { exitCode: retryable ? 75 : 1 })
    }

    try {
      await page.locator('#game').waitFor({ state: 'visible', timeout: 30000 })
      await page.locator('#start').waitFor({ state: 'visible', timeout: 30000 })
      await page.evaluate(() => document.fonts.ready)
      await page.locator('#start').click()
      await page.locator('#overlay').waitFor({ state: 'hidden', timeout: 10000 })
      await page.locator('#tasks .task').first().waitFor({ state: 'visible', timeout: 10000 })
      await page.waitForTimeout(800)
    } catch (error) {
      throw new Error(`App did not render playable content at ${url}: ${error.message}`)
    }
    if (pageErrors.length) throw new Error(`Browser rendering error: ${pageErrors.join('; ')}`)
    await page.screenshot({ path: join(output, `final-${name}.png`), timeout: 30000 }).catch(error => { throw infrastructureError(error) })
    console.log(`Captured ${name} view at ${width}x${height}: ${join(output, `final-${name}.png`)}`)
    await context.close()
  }
} catch (error) {
  console.error(error)
  exitCode = error.exitCode || 1
} finally {
  if (browser) {
    try { await browser.close() } catch (error) {
      console.error(`Failed to close capture browser: ${error.message}`)
      exitCode ||= 75
    }
  }
}
process.exitCode = exitCode
