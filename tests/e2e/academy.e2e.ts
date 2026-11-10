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

test('desktop Part 1.1.1 deep lesson navigation, mechanism and evidence',async({page})=>{
  await page.goto('/');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Part 1.1.1 lesson'}).click();
  await expect(page.locator('.l111-header h1')).toContainText('From shell command');
  await expect(page.locator('.l111-contents button')).toHaveCount(19);
  await page.locator('.l111-contents button').nth(5).click();
  await expect(page.locator('.l111-reading')).toContainText('Process creation versus executable replacement');
  await page.getByRole('button',{name:'Mechanism explorer'}).click();
  await page.getByRole('button',{name:'Shell builtin'}).click();
  await expect(page.locator('.l111-builtin')).toContainText('cd');
  await page.getByRole('button',{name:'External command'}).click();
  await page.locator('.l111-journey button').nth(3).click();
  await expect(page.locator('.l111-mechanism')).toContainText('execve');
  await page.getByRole('button',{name:'Practical evidence'}).click();
  await page.getByRole('button',{name:'Safe runner script'}).click();
  await expect(page.locator('.l111-code-preview')).toContainText('mktemp -d');
  await page.getByRole('button',{name:'Read complete captured evidence'}).click();
  await expect(page.locator('.l111-mode-content .markdown')).toContainText('errno=13');
  await page.getByRole('button',{name:'Reasoning assessment'}).click();
  await page.locator('.l111-answers button').nth(1).click();
  await expect(page.locator('.l111-feedback')).toContainText('Mechanistically sound');
  await page.getByRole('button',{name:'Entire manuscript'}).click();
  await expect(page.locator('.l111-full .markdown')).toContainText('18. Handoff to Part 1.1.2');
});
