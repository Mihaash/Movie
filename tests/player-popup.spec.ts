import { expect, test } from '@playwright/test'

test('VidBolt cannot open tabs or redirect delta', async ({ page }) => {
  const embed = `
    <button onclick="document.body.dataset.popup = window.open('about:blank') ? 'opened' : 'blocked'">Open popup</button>
    <a href="about:blank" target="_blank">Open new tab</a>
    <a href="https://example.com/unwanted-redirect" target="_top">Redirect page</a>
  `
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: embed }),
  )
  await page.goto('/movie/949229')
  const movieUrl = page.url()
  await page.getByRole('button', { name: 'Watch on VidBolt' }).click()
  const player = page.frameLocator('iframe[title="VidBolt player"]')
  await player.getByRole('button', { name: 'Open popup' }).click()
  await expect(player.locator('body')).toHaveAttribute('data-popup', 'blocked')
  await player.getByRole('link', { name: 'Open new tab' }).click()
  await player.getByRole('link', { name: 'Redirect page' }).click()
  await expect(page).toHaveURL(movieUrl)
  expect(page.context().pages()).toHaveLength(1)
})

test('VidSrc opens directly and keeps subtitle selection when switching players', async ({
  page,
}) => {
  await page.route('https://vidsrc.io/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'VidSrc' }),
  )
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'VidBolt' }),
  )
  await page.goto('/movie/949229')
  await page.getByRole('button', { name: 'Watch on VidSrc' }).click()
  const frame = page.getByTitle('VidSrc player')
  await expect(frame).toBeVisible()
  await expect(frame).not.toHaveAttribute('sandbox')
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await page.getByRole('button', { name: 'Watch on VidBolt' }).click()
  await expect(page.getByTitle('VidBolt player')).toHaveAttribute('sandbox', /allow-scripts/)
  await page.getByRole('button', { name: 'Watch on VidSrc' }).click()
  await expect(frame).toHaveAttribute('src', /ds_lang=ta/)
  await expect(frame).not.toHaveAttribute('sandbox')
})
