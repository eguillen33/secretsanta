import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { enterParticipantsAsText, generatePairings, openSection } from './helpers';

declare const process: { cwd(): string };

async function setInstructions(page: import('@playwright/test').Page, text: string) {
  await openSection(page, 'Settings');
  await page.getByPlaceholder('e.g., budget, date, location...').fill(text);
}

test('the CSV export is a UTF-8 comma-separated file with each result link', async ({ page, context }) => {
  await page.goto('./');
  await enterParticipantsAsText(page, 'José =Ñoño\nAna\nÑoño');
  expect(await generatePairings(page)).toBeNull();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export as CSV' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('secret-santa-assignments.csv');

  const csv = fs.readFileSync((await download.path())!, 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff);
  const lines = csv.slice(1).trimEnd().split('\r\n');
  expect(lines[0]).toBe('Giver,Receiver,Link');
  expect(lines).toHaveLength(4);
  expect(csv).not.toContain('\t');

  const jose = lines.find((line: string) => line.startsWith('José,'))!;
  expect(jose).toMatch(/^José,Ñoño,http:\/\/localhost:4173\/secretsanta\/pairing\?from=Jos/);

  const recipient = await context.newPage();
  await recipient.goto(jose.split(',')[2]);
  await expect(recipient.getByText('Welcome, José!')).toBeVisible();
  await expect(recipient.getByText('Ñoño', { exact: true })).toBeVisible();
});

test('URLs in the instructions are clickable on the result page', async ({ page, context }) => {
  await page.goto('./');
  await enterParticipantsAsText(page, 'Alice =Carl\nBob\nCarl');
  await setInstructions(page, 'Wishlist: http://localhost:4173/secretsanta/?wishlist=1.\nNot a link: javascript:alert(1)');
  expect(await generatePairings(page)).toBeNull();

  await page.getByText('Alice:', { exact: true }).locator('xpath=following-sibling::*[1]//button').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 10_000 })
    .toContain('/secretsanta/pairing?');
  const link = await page.evaluate(() => navigator.clipboard.readText());

  const recipient = await context.newPage();
  await recipient.goto(link);
  await expect(recipient.getByText('Welcome, Alice!')).toBeVisible();

  const wishlist = recipient.getByRole('link', { name: 'http://localhost:4173/secretsanta/?wishlist=1' });
  await expect(wishlist).toHaveAttribute('target', '_blank');
  await expect(wishlist).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(recipient.getByText('javascript:alert(1)')).toBeVisible();
  await expect(recipient.locator('a[href^="javascript:"]')).toHaveCount(0);

  const popupPromise = recipient.waitForEvent('popup');
  await wishlist.click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL('http://localhost:4173/secretsanta/?wishlist=1');
});
