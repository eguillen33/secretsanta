import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('the page is titled for Cervantes Christmas', async ({ page }) => {
  await expect(page).toHaveTitle('Cervantes Christmas Secret Santa');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Cervantes Christmas Secret Santa');
});

test('the footer credits the fork and links to the original', async ({ page }) => {
  await expect(page.getByText('Forked by Ed Guillen in winter of 2026 for Cervantes Christmas')).toBeVisible();
  await expect(page.getByText("Based on Maël's original")).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ed on GitHub' })).toHaveAttribute('href', 'https://github.com/eguillen33');
  await expect(page.getByText('Français')).toHaveCount(0);
});

test('"How it works" is closed by default and expands', async ({ page }) => {
  const step = page.getByText('Add everyone taking part.');
  await expect(step).toBeHidden();

  await page.getByText('How it works', { exact: true }).click();
  await expect(step).toBeVisible();
  await expect(page.getByText("Each link reveals only that person's match.")).toBeVisible();
});

test('Español switches the UI to Spanish', async ({ page }) => {
  await page.getByText('Español', { exact: true }).click();

  await expect(page.getByRole('heading', { name: 'Organizador de Amigo Secreto' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Participantes', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Grupos', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generar parejas' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ed en GitHub' })).toBeVisible();

  const step = page.getByText('Agrega a todas las personas que participan.');
  await expect(step).toBeHidden();
  await page.getByText('Cómo funciona', { exact: true }).click();
  await expect(step).toBeVisible();

  // And back to English
  await page.getByText('English', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Secret Santa Planner' })).toBeVisible();
});

test.describe('credits footer', () => {
  const expectCredits = async (page: import('@playwright/test').Page, text: string) => {
    const footer = page.getByRole('contentinfo');
    await expect(footer).toHaveText(text);
    await expect(footer.getByRole('link', { name: 'Secret Santa' })).toHaveAttribute('href', 'https://github.com/arcanis/secretsanta');
  };

  test('shows on the home page, in English and Spanish', async ({ page }) => {
    await expectCredits(page, 'Based on Secret Santa by Maël Nison (MIT License)');

    await page.getByText('Español', { exact: true }).click();
    await expectCredits(page, 'Basado en Secret Santa de Maël Nison (Licencia MIT)');
  });

  test('shows on a result page', async ({ page }) => {
    await page.getByRole('link', { name: 'Example link' }).click();
    await expect(page.getByRole('heading', { name: 'Your Secret Santa Assignment' })).toBeVisible();
    await expectCredits(page, 'Based on Secret Santa by Maël Nison (MIT License)');
  });

  test('shows on the invalid link page', async ({ page }) => {
    await page.goto('./pairing?from=Alice&to=not-a-real-link');
    await expect(page.getByText('Failed to decrypt the message. The link might be invalid.')).toBeVisible();
    await expectCredits(page, 'Based on Secret Santa by Maël Nison (MIT License)');
  });
});
