// 내려받기 버튼으로만 제공되는 세 학교의 2026년 2학기 엑셀을 수집한다.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { schools } from '../shared/time.js'

const folder = process.argv[2]
if (!folder) throw new Error('Run via scripts/collect.py')
const missing = (file) => !existsSync(join(folder, file))

async function save(page, button, name) {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 90000 }),
    button.click(),
  ])
  if (!file.suggestedFilename().endsWith(name.slice(name.lastIndexOf('.'))))
    throw new Error(name + ' 파일 형식을 확인하세요.')
  await file.saveAs(join(folder, name))
  console.log(name, '다운로드 완료')
}

async function snu(page) {
  if (!missing('snu.xls')) return
  await page.goto(schools.snu.source, { waitUntil: 'domcontentloaded' })
  await page.getByText('상세검색', { exact: true }).first().click()
  await page
    .getByText(/이전학기 검색조건/)
    .first()
    .click()
  await page.locator('#hSrchOpenSchyy').selectOption('2026')
  await page.locator('#hSrchOpenShtm').selectOption({ label: '2학기' })
  await page.getByText('검색', { exact: true }).last().click()
  await page
    .getByText(/건의 교과목이 검색되었습니다/)
    .first()
    .waitFor()
  await save(page, page.getByText('엑셀저장', { exact: true }).first(), 'snu.xls')
}

async function pnu(page) {
  if (!missing('pnu.xlsx')) return
  await page.goto(schools.pnu.source, { waitUntil: 'domcontentloaded' })
  const row = page.getByText(/2026학년도 2학기 학부 개설강좌일람표/).first()
  await save(page, row.getByText('다운로드', { exact: true }), 'pnu.xlsx')
}

async function ewha(page) {
  const days = [...'월화수목금토일']
  if (!days.slice(0, 6).some((day) => missing('ewha-' + day + '.xlsx'))) return
  await page.goto('https://eureka.ewha.ac.kr/eureka/my/public.do?pgId=P531005519', {
    waitUntil: 'domcontentloaded',
  })
  await page.locator('[id$="cbbYearTermCd_comboedit_input"]').click()
  await page.getByText('2026 - 2학기', { exact: true }).last().click()
  await page.waitForTimeout(350)
  for (const day of days) {
    const file = 'ewha-' + day + '.xlsx'
    if (!missing(file)) continue
    await page.locator('[id$="cbbLectureDay_comboedit_input"]').click()
    await page.getByText(day, { exact: true }).last().click()
    await page.getByText('조회', { exact: true }).last().click()
    // 조회 직후에는 직전 요일의 결과가 화면에 남는다. 파일의 요일은 파서가 재검증한다.
    await page.waitForTimeout(4600)
    const text = await page.locator('body').innerText()
    if (!text.includes('2026 - 2학기')) throw new Error('이화여대 학기를 확인하세요.')
    if (text.includes('조회된 데이터가 없습니다.')) {
      if (day === '일') continue
      throw new Error('이화여대 ' + day + '요일 자료가 비어 있습니다.')
    }
    await save(page, page.getByText('엑셀', { exact: true }).last(), file)
  }
}

const browser = await chromium.launch({ executablePath: process.env.CHROME })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 1050 }, locale: 'ko-KR' })
  page.setDefaultTimeout(45000)
  await snu(page)
  await pnu(page)
  await ewha(page)
} finally {
  await browser.close()
}
