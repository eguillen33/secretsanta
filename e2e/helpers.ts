import { expect, Page } from '@playwright/test';

interface StoredAssignments {
  pairings: { giver: { id: string; name: string }; receiver: { id: string; name: string } }[];
}

// Types the participant list in the text view, then returns to the form view
export async function enterParticipantsAsText(page: Page, text: string) {
  await page.getByTitle('Switch to text view').click();
  // The settings panel has its own textarea (with a placeholder); the participant list has none
  await page.locator('textarea:not([placeholder])').fill(text);
  await page.getByTitle('Switch to form view').click();
}

export async function openSection(page: Page, title: 'Participants' | 'Groups' | 'Settings' | 'Links to Share') {
  await page.getByRole('heading', { name: title, exact: true }).click();
}

export async function openRules(page: Page, name: string) {
  const index = await page.getByPlaceholder('Enter participant name').evaluateAll(
    (inputs, wanted) => inputs.findIndex(input => (input as HTMLInputElement).value === wanted),
    name,
  );
  expect(index, `participant row for ${name}`).toBeGreaterThanOrEqual(0);

  // Every row except the trailing empty one has a gear button first, then a remove button
  await page.getByPlaceholder('Enter participant name').nth(index).locator('xpath=following-sibling::button[1]').click();
  await expect(page.getByRole('heading', { name: `Rules for ${name}` })).toBeVisible();
}

export async function saveRules(page: Page) {
  await page.getByRole('button', { name: 'Save Rules' }).click();
}

// Clicks "Generate Pairings" and returns any alert shown instead of the links
export async function generatePairings(page: Page): Promise<string | null> {
  await openSection(page, 'Participants');

  let alertMessage: string | null = null;
  const onDialog = async (dialog: import('@playwright/test').Dialog) => {
    alertMessage = dialog.message();
    await dialog.accept();
  };
  page.once('dialog', onDialog);

  await page.getByRole('button', { name: 'Generate Pairings' }).click();

  if (alertMessage === null) {
    await expect(page.getByRole('heading', { name: 'Links to Share' })).toBeVisible();
  }
  page.off('dialog', onDialog);
  return alertMessage;
}

export async function storedAssignments(page: Page): Promise<StoredAssignments> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('secretSantaAssignments') ?? 'null'));
}
