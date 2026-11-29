import { expect, test } from '@playwright/test';
import { enterParticipantsAsText, generatePairings, openRules, openSection, saveRules, storedAssignments } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('people in a group created in the Groups section never draw each other', async ({ page }) => {
  await enterParticipantsAsText(page, 'Alice\nBob\nCarl\nDana\nEthan\nFiona');

  await openSection(page, 'Groups');
  await page.getByPlaceholder('New group name, e.g., Smith family').fill('Smith family');
  await page.getByRole('button', { name: 'Add' }).click();
  await expect(page.getByLabel('Rename group Smith family')).toHaveValue('Smith family');

  await openSection(page, 'Participants');
  const family = ['Alice', 'Bob', 'Carl'];
  for (const name of family) {
    await openRules(page, name);
    await page.getByLabel('Group', { exact: true }).selectOption({ label: 'Smith family' });
    await saveRules(page);
  }

  await openSection(page, 'Groups');
  await expect(page.getByText('3 members')).toBeVisible();

  for (let run = 0; run < 20; run++) {
    expect(await generatePairings(page), `run ${run + 1} shows no error`).toBeNull();

    const { pairings } = await storedAssignments(page);
    expect(pairings).toHaveLength(6);
    for (const { giver, receiver } of pairings) {
      const bothInFamily = family.includes(giver.name) && family.includes(receiver.name);
      expect(bothInFamily, `run ${run + 1}: ${giver.name} -> ${receiver.name}`).toBe(false);
    }
  }
});

test('preventing a pairing in one modal shows it in the other person\'s modal', async ({ page }) => {
  await enterParticipantsAsText(page, 'Alice\nBob\nCarl\nDana\nEthan');

  await openRules(page, 'Dana');
  await page.getByRole('button', { name: 'Prevent a Pairing' }).click();
  await page.locator('select').filter({ hasText: 'Select another participant' }).selectOption({ label: 'Ethan' });
  await saveRules(page);

  await openRules(page, 'Ethan');
  await expect(page.getByText('Must not be paired with')).toHaveCount(1);
  const ruleSelect = page.locator('select').filter({ hasText: 'Select another participant' });
  await expect(ruleSelect).toHaveCount(1);
  expect(await ruleSelect.evaluate(select => (select as HTMLSelectElement).selectedOptions[0].textContent)).toBe('Dana');
});

test('forcing a pairing within a group shows the error message', async ({ page }) => {
  await enterParticipantsAsText(page, 'Alice #Smith\nBob #Smith\nCarl\nDana');

  await openRules(page, 'Alice');
  await page.getByRole('button', { name: 'Force a Pairing' }).click();
  await page.locator('select').filter({ hasText: 'Select another participant' }).selectOption({ label: 'Bob' });
  await saveRules(page);

  expect(await generatePairings(page)).toBe("Alice can't be forced to give to Bob: they are in the same group");
});

test('a result link shows the right receiver', async ({ page }) => {
  await enterParticipantsAsText(page, 'Alice =Carl\nBob\nCarl (likes tea)');

  expect(await generatePairings(page)).toBeNull();

  const { pairings } = await storedAssignments(page);
  const aliceReceiver = pairings.find(p => p.giver.name === 'Alice')!.receiver.name;
  expect(aliceReceiver).toBe('Carl');

  await page.getByText('Alice:', { exact: true }).locator('xpath=following-sibling::*[1]//button').click();
  // The app writes to the clipboard asynchronously, so wait for the link to land there
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText()), { timeout: 10_000 })
    .toContain('/secretsanta/pairing?');
  const link = await page.evaluate(() => navigator.clipboard.readText());

  await page.goto(link);
  await expect(page.getByRole('heading', { name: 'Your Secret Santa Assignment' })).toBeVisible();
  await expect(page.getByText('Welcome, Alice!')).toBeVisible();
  await expect(page.getByText('Carl', { exact: true })).toBeVisible();
  await expect(page.getByText('likes tea')).toBeVisible();
});
