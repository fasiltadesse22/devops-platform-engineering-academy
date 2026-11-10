import { test, expect } from '@playwright/test';

test('expandable course tree and continuous blueprint navigation', async ({page}) => {
  await page.goto('/');
  await expect(page.locator('.hero h1')).toContainText('Understand the mechanism.');
  await expect(page.getByRole('tree',{name:'Course phase, cluster, chapter and part navigation'})).toBeVisible();
  await expect(page.locator('.tree-phase')).toHaveCount(8);
  await page.getByRole('button',{name:'Expand Phase 2'}).click();
  await expect(page.getByRole('button',{name:'Collapse Phase 2'})).toBeVisible();
  await page.locator('.tree-overview').click();
  await expect(page.locator('.bp-flow-chapter')).toHaveCount(7);
  await expect(page.locator('.bp-flow-part')).toHaveCount(24);
  await page.getByRole('button',{name:'Expand C07'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.24'}).click();
  await expect(page.locator('.bp-flow-part.selected')).toContainText('Staff-level incident');
  await expect.poll(async()=>page.locator('#bp-part-1-1-24').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(150);
  await page.getByRole('button',{name:'Full authoritative blueprint'}).click();
  await expect(page.locator('.bp-source .markdown h1')).toContainText('Cluster 1.1');
  await page.getByRole('button',{name:'Interactive explorer'}).click();
  await expect(page.locator('.bp-flow-part')).toHaveCount(24);
});

test('complete Part 1.1.1 is continuous and navigable from the left sidebar',async({page})=>{
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
  await expect(page.locator('.l111-header h1')).toContainText('From shell command');
  await expect(page.locator('.l111-document-section')).toHaveCount(19);
  await expect(page.locator('.l111-document-section').last()).toContainText('Handoff to Part 1.1.2');
  await page.locator('.tree-section').filter({hasText:'Process creation versus executable replacement'}).click();
  await expect.poll(async()=>page.locator('#lesson111-section-5').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(150);
  await expect(page.locator('.tree-section.selected')).toContainText('Process creation');
  await expect(page.locator('.l111-document-section')).toHaveCount(19);
  await page.locator('.l111-modes').getByRole('button',{name:'Mechanism explorer',exact:true}).click();
  await page.locator('.l111-paths').getByRole('button',{name:'Shell builtin',exact:true}).click();
  await expect(page.locator('.l111-builtin')).toContainText('cd');
  await page.locator('.l111-paths').getByRole('button',{name:'External command',exact:true}).click();
  await page.locator('.l111-journey button').nth(3).click();
  await expect(page.locator('.l111-mechanism')).toContainText('execve');
  await page.getByRole('button',{name:'After execve · target'}).click();
  await expect(page.locator('.l111-address-space')).toContainText('target ELF instructions');
  await page.locator('.l111-modes').getByRole('button',{name:'Practical evidence',exact:true}).click();
  await page.locator('.l111-code-top').getByRole('button',{name:'Safe runner script',exact:true}).click();
  await expect(page.locator('.l111-code-preview')).toContainText('mktemp -d');
  await page.getByRole('button',{name:'Read complete captured evidence'}).click();
  await expect(page.locator('.l111-mode-content .markdown')).toContainText('errno=13');
  await page.locator('.l111-modes').getByRole('button',{name:'Reasoning assessment',exact:true}).click();
  await page.locator('.l111-answers button').nth(1).click();
  await expect(page.locator('.l111-feedback')).toContainText('Mechanistically sound');
  await page.locator('.l111-modes').getByRole('button',{name:'Entire manuscript',exact:true}).click();
  await expect(page.locator('.l111-full .markdown')).toContainText('18. Handoff to Part 1.1.2');
});

test('dark/light palette is applied globally and persisted',async({page})=>{
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme',/^(dark|light)$/);
  const original=await page.locator('html').getAttribute('data-theme');
  const target=original==='dark'?'light':'dark';
  await page.getByRole('button',{name:original==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',target);
  const background=await page.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor);
  expect(background).toBe(target==='light'?'rgb(245, 247, 251)':'rgb(12, 21, 37)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme',target);
  await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
  await expect(page.locator('.l111-document-section')).toHaveCount(19);
  await page.screenshot({path:'test-results/academy-'+target+'.png',fullPage:false});
  await page.getByRole('button',{name:target==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  const opposite=target==='dark'?'light':'dark';
  await expect(page.locator('html')).toHaveAttribute('data-theme',opposite);
  await page.screenshot({path:'test-results/academy-'+opposite+'.png',fullPage:false});
});

test('unwritten parts have planned status, no manufactured lesson',async({page})=>{
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
  await expect(page.locator('.bp-flow-part.selected')).toContainText('Process identity');
  await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
  await expect(page.locator('.bp-flow-part')).toHaveCount(24);
});
