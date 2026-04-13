import { expect, test } from '@playwright/test'

test('operator can authenticate through Rauthy and reach the protected shell', async ({
  page,
}) => {
  await page.goto('/overview')
  await expect(page).toHaveURL(/\/login/)
  await page.getByRole('link', { name: 'Continue with OIDC' }).click()

  await page.getByLabel(/e-?mail/i).fill('operator@sprout.local')
  await page.getByRole('button', { name: /log ?in|sign ?in/i }).click()
  await page.getByLabel(/password/i).fill('SproutLocal123!')
  await page.getByRole('button', { name: /log ?in|sign ?in/i }).click()

  await expect(page).toHaveURL(/\/overview/)
  await expect(page.getByRole('heading', { name: 'Fleet posture' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Fleet posture' })).toBeVisible()

  await page.getByRole('link', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login/)
})
