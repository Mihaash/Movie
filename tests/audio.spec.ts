import { expect, test, type Page } from '@playwright/test'

const audio = (label: string, value: string, selected = false) => ({
  option: 'audio',
  group: 'Audio',
  label,
  value,
  selected,
})
type Row = ReturnType<typeof audio> & { disabled?: boolean }
const fallback = 'Audio languages available inside player'

async function openMovie(page: Page) {
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <script>
      window.commands = [];
      window.position = 281;
      window.addEventListener('message', event => {
        if (event.data.type === 'mobile-option') window.commands.push(event.data);
      });
    </script>
  `,
    }),
  )
  await page.route('https://vidsrc.io/**', (route) =>
    route.fulfill({ body: '<html>VidSrc without audio metadata</html>', contentType: 'text/html' }),
  )
  await page.goto('/movie/949229')
}

async function reportTracks(page: Page, options: Row[]) {
  const embed = page.frameLocator('iframe[title="VidBolt player"]')
  await embed
    .locator('body')
    .evaluate(
      (_, options) =>
        window.parent.postMessage(
          { type: 'mobile-panel', initialGroup: 'Audio', options },
          'http://127.0.0.1:3116',
        ),
      options,
    )
  await expect(page.getByRole('dialog', { name: 'VidBolt player settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Close settings' }).click()
  return embed
}
test('unknown audio stays inside each player and subtitles remain separate', async ({ page }) => {
  await openMovie(page)
  await page.getByText('Watch on VidSrc').click()
  await expect(page.getByText(fallback, { exact: true })).toBeVisible()
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ds_lang=ta/)
  await page.getByText('Watch on VidBolt').click()
  await expect(page.getByText(fallback, { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Available Audio Languages' })).toHaveCount(0)
  await page.evaluate(() =>
    window.postMessage(
      { type: 'mobile-panel', options: [{ option: 'audio', value: 'tamil', label: 'Tamil' }] },
      location.origin,
    ),
  )
  await expect(page.getByText(fallback, { exact: true })).toBeVisible()
})
test('single confirmed language is shown without a dropdown', async ({ page }) => {
  await openMovie(page)
  await page.getByText('Watch on VidBolt').click()
  await reportTracks(page, [audio('English', 'en', true)])
  await expect(
    page.getByRole('paragraph').filter({ hasText: 'Available Audio Languages · English' }),
  ).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Available Audio Languages' })).toHaveCount(0)
})
test('multilingual audio chooses Tamil and sends track changes to the current frame', async ({
  page,
}) => {
  await openMovie(page)
  await page.getByText('Watch on VidBolt').click()
  const embed = await reportTracks(page, [
    audio('English', 'en', true),
    audio('Tamil', 'tam'),
    { ...audio('Hindi', 'hi'), disabled: true },
  ])
  const select = page.getByRole('combobox', { name: 'Available Audio Languages' })
  await expect(select.locator('option')).toHaveText(['English', 'Tamil (தமிழ்)'])
  await expect(select).toHaveValue('tam')
  await select.selectOption('en')
  const result = () =>
    embed.locator('body').evaluate(() => {
      const state = window as unknown as { commands: unknown[]; position: number }
      return { commands: state.commands, position: state.position }
    })
  await expect.poll(result).toEqual({
    commands: [
      { type: 'mobile-option', option: 'audio', value: 'tam' },
      { type: 'mobile-option', option: 'audio', value: 'en' },
    ],
    position: 281,
  })
  await page.getByText('Watch on VidSrc').click()
  await expect(select).toHaveCount(0)
  await page.getByText('Watch on VidBolt').click()
  await expect(page.getByText(fallback, { exact: true })).toBeVisible()
  await reportTracks(page, [audio('English', 'en', true), audio('Japanese (Original)', 'ja')])
  await expect(select).toHaveValue('ja')
})
