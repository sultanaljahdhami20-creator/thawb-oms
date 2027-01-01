// node tools/jacket-pictures/shoot.mjs   (with Playwright installed) writes src/designer/assets/jackets/*.webp
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('../../', import.meta.url)
const server = await createServer({ root: root.pathname, server: { port: 4491 }, logLevel: 'error' }); await server.listen()
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage(); page.on('pageerror', e => console.error(e.message))
await page.goto('http://localhost:4491/tools/jacket-pictures/shoot.html'); await page.waitForFunction(() => window.ready, null, { timeout: 60000 })
const pictures = await page.evaluate(() => window.take())
for (const [name, src] of Object.entries(pictures)) writeFileSync(new URL(`src/designer/assets/jackets/${name}.webp`, root), Buffer.from(src.split(',')[1], 'base64'))
console.log(Object.keys(pictures).length, 'pictures'); await browser.close(); await server.close()
