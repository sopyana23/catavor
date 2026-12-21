import { expect, test, type Page } from '@playwright/test'

async function loadLanding(page: Page, enabled: boolean) {
  await page.route('**/api/settings*', async (route) => {
    const response = await route.fetch()
    const json = await response.json()
    json.data.rekber_enabled = enabled ? '1' : '0'
    await route.fulfill({ response, json })
  })
  const ready = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/settings')
  await page.goto('/')
  await ready
  await expect(page.locator('#catalog-types, #catalog-types-mobile')).toBeVisible()
}

async function transactionMenu(page: Page) {
  const menu = page.getByText('Transaksi Aman', { exact: true }).first()
  const mobile = page.getByLabel('Buka menu navigasi', { exact: true })
  const tablet = page.getByLabel('Buka navigasi', { exact: true })
  if (await mobile.isVisible()) await mobile.click()
  if (!(await menu.isVisible()) && (await tablet.isVisible())) await tablet.click()
  return menu
}

test('landing explains catalog types and benefits and opens the transaction guide', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await loadLanding(page, true)
  const types = page.locator('#catalog-types, #catalog-types-mobile')
  await expect(types).toBeVisible()
  for (const label of ['Barang Fisik', 'Kuliner', 'Jasa', 'Digital', 'Hewan', 'Tanaman', 'Properti']) {
    await expect(types).toContainText(label)
  }
  const benefits = page.locator('#features-section, #features-mobile')
  await expect(benefits).toContainText('WhatsApp')
  await expect(benefits).toContainText(/Komisi/i)
  await expect(page.getByText(/contoh katalog|katalog contoh|buat draf tanpa daftar/i)).toHaveCount(0)
  const guide = page.locator('.transaction-guide')
  const toggle = guide.locator('summary')
  await expect(toggle.getByText('Lihat panduan')).toBeVisible()
  const menu = await transactionMenu(page)
  await menu.click()
  await expect(toggle).toBeInViewport({ ratio: 1 })
  const url = page.url()
  await toggle.click()
  await expect(guide.locator('a[href*="wa.me"]').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(toggle.getByText('Tutup panduan')).toBeVisible()
  await expect(guide).toHaveJSProperty('open', true)
  await toggle.press('Enter')
  await expect(guide).toHaveJSProperty('open', false)
  await expect(guide.locator('a[href*="wa.me"]').first()).toBeHidden()
  expect(page.url()).toBe(url)
  await page
    .getByRole('button', { name: /Mulai Buat Katalog/ })
    .first()
    .click()
  await expect(page).toHaveURL(/register/)
  expect(errors).toEqual([])
})

test('disabled Rekber hides the guide and navigation entry', async ({ page }) => {
  await loadLanding(page, false)
  const menu = await transactionMenu(page)
  await expect(page.getByText('Keunggulan', { exact: true }).first()).toBeVisible()
  await expect(menu).toHaveCount(0)
  await expect(page.locator('.transaction-guide, #escrow-partner, #escrow-partner-mobile')).toHaveCount(0)
})

test('registration keeps typed digits while the resend countdown ticks', async ({ page }) => {
  await page.route('**/api/**/check-email', (route) =>
    route.fulfill({ json: { success: true, available: true } }),
  )
  await page.route('**/api/auth/send-registration-otp', (route) =>
    route.fulfill({ json: { success: true } }),
  )
  await page.goto('/register')
  const form = page.locator('form:visible').filter({ has: page.locator('input[type="email"]') })
  await form.locator('input[type="text"]:visible').first().fill('Penguji Katalog')
  await form.locator('input[type="email"]').fill('signup@example.test')
  await form.locator('input[type="password"]').fill('ExampleOnly!234')
  await form.getByRole('button', { name: /^Lanjut/ }).click()

  const panel = page.getByTestId('registration-otp-panel')
  const input = panel.locator('input[autocomplete="one-time-code"]')
  const timer = panel.getByText(/Kirim ulang dalam/)
  await input.fill('123')
  await expect(timer).not.toHaveText(await timer.innerText())
  await expect(input).toHaveValue('123')
  await input.pressSequentially('456')
  const submit = panel.getByRole('button', { name: /Verifikasi & Lanjutkan/ })
  await submit.focus()
  await expect(timer).not.toHaveText(await timer.innerText())
  await expect(input).toHaveValue('123456')
  await expect(submit).toBeEnabled()
  await expect(submit).toBeFocused()
})
