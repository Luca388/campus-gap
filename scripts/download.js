// Use the same public Excel export as the visible 2026-2 course search form.
import { chromium } from 'playwright'
import { join } from 'node:path'
const [folder, ...categories] = process.argv.slice(2)
if (!folder || !categories.length) throw new Error('Run via scripts/collect.py')
const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } })
  await page.goto('https://jump.jbnu.ac.kr/link?div=sucrPlan')
  await page.getByText('개설교과목 목록', { exact: true }).first().waitFor()
  await page.waitForTimeout(1600)
  const visibleValues = await page
    .locator('input:visible')
    .evaluateAll((inputs) => inputs.map((i) => i.value))
  if (!visibleValues.includes('2026') || !visibleValues.includes('2학기'))
    throw new Error('Check selected term before downloading')
  for (const name of categories) {
    // The portal uses a custom dropdown with no native select. Keep a fixed viewport.
    await page.mouse.click(281, 67)
    await page.getByText(name, { exact: true }).last().click()
    await page.waitForTimeout(1200)
    await page.mouse.click(80, 34)
    await page.waitForTimeout(2000)
    await page
      .getByText('처리 중입니다.', { exact: true })
      .waitFor({ state: 'hidden', timeout: 60000 })
    await page.waitForTimeout(900)
    const file = page.waitForEvent('download', { timeout: 40000 })
    await page.getByText('다운로드', { exact: true }).first().click()
    const download = await file
    if (!download.suggestedFilename().endsWith('.xlsx')) throw new Error('Expected workbook')
    await download.saveAs(join(folder, name + '.xlsx'))
    console.log(name, '다운로드 완료')
  }
} finally {
  await browser.close()
}
