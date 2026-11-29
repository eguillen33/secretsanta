import { expect, test } from '@playwright/test';
import { enterParticipantsAsText, generatePairings } from './helpers';

// These run against e2e/github-pages-server.mjs, which, like GitHub Pages,
// has no SPA rewrite and answers unknown paths with 404.html

test('a result link opened directly in a new tab shows the receiver', async ({ page, context }) => {
  await page.goto('./');
  await enterParticipantsAsText(page, 'Alice =Carl\nBob\nCarl (likes tea)');
  expect(await generatePairings(page)).toBeNull();

  await page.getByText('Alice:', { exact: true }).locator('xpath=following-sibling::*[1]//button').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 10_000 })
    .toContain('/secretsanta/pairing?');
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // A fresh tab, like a recipient opening the link from a chat
  const recipient = await context.newPage();
  await recipient.goto(link);
  await expect(recipient.getByText('Welcome, Alice!')).toBeVisible();
  await expect(recipient.getByText('Carl', { exact: true })).toBeVisible();
  await expect(recipient.getByText('likes tea')).toBeVisible();
});

test('links shared before this fix still open', async ({ page }) => {
  // The home page's example link, in the format the app has always generated
  await page.goto('./pairing?from=Simba&to=c1w%2FUV9lXC12U578BHPYZhXxhsK0fPTqoQDU9CA7W581P%2BM%3D');
  await expect(page.getByText('Welcome, Simba!')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Secret Santa Assignment' })).toBeVisible();
});

test('legacy pairing.html links redirect to the result page', async ({ page }) => {
  await page.goto('./pairing.html?from=Simba&to=c1w%2FUV9lXC12U578BHPYZhXxhsK0fPTqoQDU9CA7W581P%2BM%3D');
  await expect(page).toHaveURL(/\/secretsanta\/pairing\?/);
  await expect(page.getByText('Welcome, Simba!')).toBeVisible();
});

test('when the browser blocks the clipboard, the link is shown to copy by hand', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'en-US' });
  await context.addInitScript(() => {
    const refuse = () => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError'));
    Object.defineProperty(navigator, 'clipboard', { value: { write: refuse, writeText: refuse, readText: refuse } });
    document.execCommand = () => false;
  });
  const page = await context.newPage();

  await page.goto('./');
  await enterParticipantsAsText(page, 'Alice =Carl\nBob\nCarl');
  expect(await generatePairings(page)).toBeNull();

  await page.getByText('Alice:', { exact: true }).locator('xpath=following-sibling::*[1]//button').click();

  const manual = page.getByLabel('Your browser blocked copying. Select the link below and copy it yourself:');
  await expect(manual).toBeVisible();
  const link = await manual.inputValue();
  expect(link).toContain('/secretsanta/pairing?from=Alice&to=');

  await page.goto(link);
  await expect(page.getByText('Welcome, Alice!')).toBeVisible();
  await expect(page.getByText('Carl', { exact: true })).toBeVisible();
  await context.close();
});
