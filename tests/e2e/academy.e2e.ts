import { test, expect } from '@playwright/test';

test('desktop academy starts and Cluster 1.1 blueprint stays navigable', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.hero h1')).toContainText('Understand the mechanism.');
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('button', { name: 'Cluster 1.1 blueprint' }).click();
  await expect(page.locator('.bp-hero h1')).toContainText('Linux execution');
  await expect(page.locator('.bp-chapter-tile')).toHaveCount(7);
  await expect(page.locator('.bp-reader-nav>button')).toHaveCount(3);
  await page.locator('.bp-chapter-tile').nth(6).click();
  await expect(page.locator('.bp-reader-nav>button')).toHaveCount(3);
  await page.locator('.bp-reader-nav>button').nth(2).click();
  await expect(page.locator('.bp-part-contract h2')).toContainText('Staff-level incident');
  await page.locator('.bp-scenario-tabs button').nth(2).click();
  await page.locator('.bp-options button').first().click();
  await expect(page.locator('.bp-feedback')).toContainText('A discriminating approach');
  await page.getByRole('button', { name: 'Full authoritative blueprint' }).click();
  await expect(page.locator('.bp-source .markdown h1')).toContainText('Cluster 1.1');
  await expect(page.locator('.bp-source .markdown')).toContainText('Part 1.1.24');
  await page.getByRole('button', { name: 'Interactive explorer' }).click();
  await expect(page.locator('.bp-part-contract')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Uncaught TypeError');
});
