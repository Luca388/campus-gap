import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(resolve('docs/report.html')).href)
  await page.evaluate(() => document.fonts.ready)
  const margins = await page.locator('section').evaluateAll((pages) =>
    pages.map((page) => {
      const footer = page.querySelector('footer')
      return Math.round(
        footer.getBoundingClientRect().top -
          footer.previousElementSibling.getBoundingClientRect().bottom
      )
    })
  )
  console.log('푸터 여백(px)', margins)
  if (margins.some((x) => x < 4)) throw Error('보고서 페이지 하단 확인 필요')
  if (await page.evaluate(() => Array.from(document.images).some((i) => !i.naturalWidth)))
    throw Error('캡처 누락')
  await page.pdf({ path: 'docs/report.pdf', printBackground: true, preferCSSPageSize: true })
} finally {
  await browser.close()
}
