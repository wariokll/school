/*
 * Build first with npm run build. Run with:
 * PLAYWRIGHT_MODULE=/absolute/path/to/playwright CHROMIUM_PATH=/usr/bin/chromium node tests/offline-smoke.cjs
 * By default this script uses Playwright's own Chromium if installed.
 */
const assert = require('node:assert/strict')
const http = require('node:http')
const { once } = require('node:events')
const { readFile } = require('node:fs/promises')
const { resolve, extname, sep } = require('node:path')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')

const prefix = '/school/'
const dist = resolve('dist')
const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
}
const requests = []
let networkCut = false
const server = http.createServer(async (req, res) => {
  requests.push(req.url)
  if (networkCut) return req.socket.destroy()
  const pathname = new URL(req.url, 'http://localhost').pathname
  if (pathname === '/seed') return res.writeHead(200, { 'Content-Type': mime['.html'] }).end('<!doctype html>')
  if (pathname === prefix + 'uncached-data') return res.end('not part of public build')
  if (!pathname.startsWith(prefix)) return res.writeHead(404).end()
  const file = resolve(dist, pathname.slice(prefix.length) || 'index.html')
  if (!file.startsWith(dist + sep)) return res.writeHead(404).end()
  try {
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' }).end(body)
  } catch {
    res.writeHead(404).end()
  }
})

async function smoke() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const app = origin + prefix
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    const warm = await browser.newContext()
    const page = await warm.newPage()
    const devtools = await warm.newCDPSession(page)
    await devtools.send('Network.enable')
    await devtools.send('Network.setCacheDisabled', { cacheDisabled: true })
    const external = []
    warm.on('request', req => {
      if (!req.url().startsWith(origin + '/')) external.push(req.url())
    })
    await page.goto(origin + '/seed')
    const sentinel = 'not-this-app'
    await page.evaluate(key => caches.open(key), sentinel)
    await page.goto(app)
    await page.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('/school/island-post-sw.js'))
    await page.getByText('Уроки готовы к работе офлайн.').waitFor()
    const report = await devtools.send('Page.getAppManifest')
    assert.deepEqual(report.errors, [])
    assert.equal(report.url, app + 'manifest.webmanifest')
    const manifest = await (await warm.request.get(report.url)).json()
    assert.equal(new URL(manifest.start_url, report.url).href, app)
    assert.equal(new URL(manifest.scope, report.url).href, app)
    for (const icon of manifest.icons) {
      const png = await (await warm.request.get(new URL(icon.src, report.url).href)).body()
      const [width, height] = icon.sizes.split('x').map(Number)
      assert.equal(png.readUInt32BE(16), width)
      assert.equal(png.readUInt32BE(20), height)
    }
    const installReport = await devtools.send('Page.getInstallabilityErrors')
    assert.deepEqual(installReport.installabilityErrors, [])
    const cacheReport = await page.evaluate(async () => {
      const keys = await caches.keys()
      const appKeys = keys.filter(key => key.startsWith('island-post-precache|'))
      const appFiles = await (await caches.open(appKeys[0])).keys()
      const response = await fetch('uncached-data')
      const uncached = await caches.match(response.url)
      return [keys, appKeys, appFiles.map(req => req.url), Boolean(uncached)]
    })
    assert(cacheReport[0].includes(sentinel))
    assert.equal(cacheReport[1].length, 1)
    assert(cacheReport[2].length >= 7)
    assert(cacheReport[2].every(url => url.startsWith(app)))
    assert.equal(cacheReport[3], false)

    // Complete preparation online, then cut both the server and browser network. Disable HTTP cache.
    networkCut = true
    await warm.setOffline(true)
    const response = await page.reload({ waitUntil: 'load' })
    assert.equal(response.fromServiceWorker(), true)
    assert.equal(response.status(), 200)
    await page.getByText('Нет сети. Уроки доступны офлайн.').waitFor()
    await page.getByRole('heading', { name: /Причал меток/ }).first().waitFor()
    await page.getByRole('button', { name: /Играть.*8–10 лет/ }).click()
    await page.locator('#card-title').waitFor()
    for (let card = 0; card < 8; card++) {
      await page.getByRole('button', { name: 'Правда', exact: true }).click()
      if (await page.getByText('Попробуй ещё раз.', { exact: true }).isVisible()) {
        await page.getByRole('button', { name: 'Ложь', exact: true }).click()
      }
      await page.getByRole('button', { name: /Дальше|К результату/ }).click()
    }
    await page.getByRole('heading', { name: 'Почта доставлена!' }).waitFor()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('wind-islands.school.v1')))
    assert.equal(stored.settings.mode, 'senior')
    assert.equal(Object.keys(stored.completed).length, 1)
    await page.reload({ waitUntil: 'load' })
    await page.getByText('Нет сети. Уроки доступны офлайн.').waitFor()
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('wind-islands.school.v1'))), stored)
    const lessonChunk=page.waitForResponse(r=>r.url().includes('/assets/stamp-shape-')&&r.status()===200)
    await page.getByRole('button',{name:'Играть: Форма марки',exact:true}).click()
    assert.equal((await lessonChunk).fromServiceWorker(),true)
    await page.getByRole('heading',{name:'Найди подходящие марки'}).waitFor()
    assert.deepEqual(external, [])
    assert(requests.includes('/school/island-post-sw.js'))

    // A genuinely fresh profile cannot bootstrap with the server cut.
    const cold = await browser.newContext({ offline: true })
    const unopened = await cold.newPage()
    await assert.rejects(() => unopened.goto(app))
    await cold.close()
    process.stdout.write('PASS: /school/ manifest/icon/installability checks, scoped precache, true offline reload, lesson completed, progress persisted, no external requests, and cold-offline fails as expected.\n')
  } finally {
    await browser.close()
  }
}
smoke().finally(() => server.close()).catch(error => {
  console.error(error)
  process.exitCode = 1
})
