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

test('future parts have planned status, no manufactured lesson',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:'Expand C02'}).click();
  await page.getByRole('button',{name:'Expand C03'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.9'}).click();
  await expect(page.locator('.bp-flow-part.selected')).toContainText('Limits');
  await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
  await expect(page.locator('.bp-flow-part')).toHaveCount(24);
});


test('editorial lesson: paragraphs, section hierarchy, code, tables, and notes in two themes', async ({page}) => {
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
  await expect(page.locator('.l111-document-section')).toHaveCount(19);
  await expect(page.locator('.l111-essay-heading')).toHaveCount(18);
  await expect(page.locator('.l111-document-section').nth(2).locator('.study-prose li').first()).toBeVisible();
  const paragraphStyles=await page.locator('.l111-document-section').nth(2).locator('.study-prose p').first().evaluate(el=>{
    const s=getComputedStyle(el);
    return {margin:parseFloat(s.marginBottom),lineHeight:parseFloat(s.lineHeight),size:parseFloat(s.fontSize)};
  });
  expect(paragraphStyles.margin).toBeGreaterThan(20);
  expect(paragraphStyles.lineHeight).toBeGreaterThan(28);
  expect(paragraphStyles.size).toBeGreaterThan(15);
  expect(await page.locator('.l111-continuous .study-note').count()).toBeGreaterThan(3);
  expect(await page.locator('.l111-continuous .study-code').count()).toBeGreaterThan(8);
  expect(await page.locator('.l111-continuous .study-table-scroll').count()).toBeGreaterThan(2);

  for(const theme of ['light','dark'] as const){
    const actual=await page.locator('html').getAttribute('data-theme');
    if(actual!==theme)await page.getByRole('button',{name:actual==='light'?'Switch to dark mode':'Switch to light mode'}).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    await page.locator('#lesson111-section-2').scrollIntoViewIfNeeded();
    await page.screenshot({path:'test-results/academy-reader-'+theme+'.png',fullPage:false});
    await expect(page.locator('.l111-essay-heading').nth(1)).toBeVisible();
  }
  await page.locator('.l111-modes').getByRole('button',{name:'Entire manuscript',exact:true}).click();
  await expect(page.locator('.l111-full .study-prose')).toContainText('Handoff to Part 1.1.2');
  expect(await page.locator('.l111-full .study-code').count()).toBeGreaterThan(0);
});

test('roadmap and full blueprint use formatted technical reading renderer',async({page})=>{
  await page.goto('/');
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Complete master roadmap'}).click();
  await expect(page.locator('.study-reference-prose h1')).toBeVisible();
  await page.locator('.tree-overview').click();
  await page.getByRole('button',{name:'Full authoritative blueprint'}).click();
  await expect(page.locator('.bp-source .study-prose')).toBeVisible();
  expect(await page.locator('.bp-source .study-code').count()).toBeGreaterThan(0);
});


test('Part 1.1.2 complete continuous manuscript and left-tree anchor navigation',async({page})=>{
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
  await expect(page.locator('.l112-header h1')).toContainText('Linux process identity');
  await expect(page.locator('.l112 .l111-document-section')).toHaveCount(24);
  await expect(page.locator('.l112 .l111-essay-heading')).toHaveCount(23);
  await page.getByRole('button',{name:'Expand Part 1.1.2 sections'}).click();
  await page.locator('.tree-section').filter({hasText:'Parent-child ancestry'}).click();
  await expect.poll(async()=>page.locator('#lesson112-section-4').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(160);
  await expect(page.locator('.l112 .l111-document-section')).toHaveCount(24);
  await expect(page.locator('.tree-section.selected')).toContainText('Parent-child ancestry');
  await expect(page.locator('#lesson112-section-23')).toContainText('Synthesis');
});

test('Part 1.1.2 causal explorers, evidence, assessment and two themes',async({page})=>{
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
  await page.locator('.l112 .l111-modes').getByRole('button',{name:'Identity explorers'}).click();
  await page.getByRole('button',{name:/pthread workers/}).click();
  await expect(page.locator('.l112-workers')).toContainText('TID 813');
  await page.getByRole('button',{name:'One JVM, four native tasks'}).click();
  await expect(page.locator('.l112-table-scroll tbody tr')).toHaveCount(4);
  await page.getByRole('group',{name:'Select Linux operation'}).getByRole('button',{name:'execve()',exact:true}).click();
  await expect(page.locator('.l112-resource')).toContainText('preserve identity');
  await page.locator('.l112 .l111-modes').getByRole('button',{name:'Practical evidence'}).click();
  await page.getByRole('button',{name:'Bounded runner'}).click();
  await expect(page.locator('.l112 .l111-code-preview')).toContainText('subreaper');
  await page.getByRole('button',{name:'Show complete actual evidence'}).click();
  await expect(page.locator('.l112 .study-prose')).toContainText('thread-task-count=4');
  await page.locator('.l112 .l111-modes').getByRole('button',{name:'Diagnostic assessment'}).click();
  await page.locator('.l112 .l111-answers button').nth(1).click();
  await expect(page.locator('.l112 .l111-feedback')).toContainText('Mechanistically supported');
  await page.locator('.l112 .l111-modes').getByRole('button',{name:'Entire manuscript'}).click();
  await expect(page.locator('.l112 .l111-full .study-prose')).toContainText('Senior/Staff-level engineering judgment');
  for(const desired of ['light','dark']){
    const current=await page.locator('html').getAttribute('data-theme');
    if(current!==desired)await page.getByRole('button',{name:current==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme',desired);
    await page.screenshot({path:'test-results/academy-112-'+desired+'.png',fullPage:false});
  }
});

test('Parts 1.1.1 and 1.1.2 remain intact and Part 1.1.9 stays planned',async({page})=>{
  await page.goto('/');
  await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
  await expect(page.locator('.l111-document-section')).toHaveCount(19);
  await page.getByRole('button',{name:'Expand C02'}).click();
  await page.getByRole('button',{name:'Expand C03'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.9'}).click();
  await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
});


test('Part 1.1.3 complete editorial reading and expandable section navigation',async({page})=>{
 await page.goto('/');
 await page.locator('.tree-part-name').filter({hasText:'1.1.3'}).click();
 await expect(page.locator('.l113-header h1')).toContainText('CPU time versus latency');
 await expect(page.locator('.l113 .l111-document-section')).toHaveCount(28);
 await expect(page.locator('.l113 .l111-essay-heading')).toHaveCount(27);
 await page.getByRole('button',{name:'Expand Part 1.1.3 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'Wall-clock time, task CPU time'}).click();
 await expect.poll(async()=>page.locator('#lesson113-section-7').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(170);
 await expect(page.locator('.l113 .l111-document-section')).toHaveCount(28);
 await expect(page.locator('.tree-section.selected')).toContainText('Wall-clock time');
 await expect(page.locator('#lesson113-section-27')).toContainText('handoff');
});

test('Part 1.1.3 state, timing, scheduling, native-thread and diagnostic interactions',async({page})=>{
 await page.goto('/');
 await page.locator('.tree-part-name').filter({hasText:'1.1.3'}).click();
 const tabs=page.locator('.l113 .l111-modes');
 await tabs.getByRole('button',{name:'Task states'}).click();
 await page.getByRole('group',{name:'Select Linux task state'}).getByRole('button',{name:/Uninterruptible wait/}).click();
 await expect(page.locator('.l113-detail')).toContainText('not normally interruptible');
 await tabs.getByRole('button',{name:'CPU timelines'}).click();
 await page.getByRole('group',{name:'Timeline example'}).getByRole('button',{name:'Event waiting'}).click();
 await expect(page.locator('.l113-timeline')).toContainText('480.11 ms');
 await tabs.getByRole('button',{name:'Scheduling explorer'}).click();
 await page.locator('#runnable-tasks').focus();
 await page.locator('#runnable-tasks').press('Home');
 for(let i=0;i<3;i++)await page.locator('#runnable-tasks').press('ArrowRight');
 await expect(page.locator('.l113-queue-cards')).toContainText('25.0%');
 await tabs.getByRole('button',{name:'Thread inspector'}).click();
 await page.getByRole('group',{name:'Select observed Linux thread'}).getByRole('button',{name:/TID 471/}).click();
 await expect(page.locator('.l113-detail')).toContainText('419.34 / 420 ms');
 await tabs.getByRole('button',{name:'Diagnostic workbench'}).click();
 await page.getByRole('group',{name:'Choose recorded Linux observation'}).getByRole('button',{name:'Waiting duration analogue'}).click();
 await expect(page.locator('.l113-metric-grid')).toContainText('220.12 ms');
 await expect(page.locator('.l113-detail')).toContainText('negligible CPU');
 await tabs.getByRole('button',{name:'Lab evidence'}).click();
 await page.locator('.l113 .l111-code-top').getByRole('button',{name:'Safe runner'}).click();
 await expect(page.locator('.l113 .l111-code-preview')).toContainText('task_states');
 await page.getByRole('button',{name:'Show complete actual Linux evidence'}).click();
 await expect(page.locator('.l113 .study-prose')).toContainText('contended-B pid=468');
 await tabs.getByRole('button',{name:'Mastery cases'}).click();
 await page.locator('.l113 .l111-answers button').nth(1).click();
 await expect(page.locator('.l113 .l111-feedback')).toContainText('Supported causal inference');
 await tabs.getByRole('button',{name:'Full manuscript'}).click();
 await expect(page.locator('.l113 .l111-full .study-prose')).toContainText('Independent exercises and Senior/Staff mastery');
});

test('Part 1.1.3 light and dark editorial readers preserve content and previous lessons',async({page})=>{
 await page.goto('/');
 await page.locator('.tree-part-name').filter({hasText:'1.1.3'}).click();
 for(const theme of ['light','dark']){
  const current=await page.locator('html').getAttribute('data-theme');
  if(current!==theme)await page.getByRole('button',{name:current==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await page.locator('#lesson113-section-7').scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/academy-113-'+theme+'.png',fullPage:false});
 }
 await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
 await expect(page.locator('.l111-document-section')).toHaveCount(19);
 await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
 await expect(page.locator('.l112 .l111-document-section')).toHaveCount(24);
 await page.getByRole('button',{name:'Expand C02'}).click();
  await page.getByRole('button',{name:'Expand C03'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.9'}).click();
 await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
});


test('Part 1.1.4 continuous technical reader and expandable C02 section tree',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.4'}).click();
 await expect(page.locator('.l114-header h1')).toContainText('observable exit outcomes');
 await expect(page.locator('.l114 .l111-document-section')).toHaveCount(30);
 await expect(page.locator('.l114 .l111-essay-heading')).toHaveCount(29);
 await page.getByRole('button',{name:'Expand Part 1.1.4 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'Signal generation versus delivery'}).click();
 await expect.poll(async()=>page.locator('#lesson114-section-3').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(170);
 await expect(page.locator('.tree-section.selected')).toContainText('Signal generation versus delivery');
 await expect(page.locator('#lesson114-section-29')).toContainText('handoff');
});

test('Part 1.1.4 signal lifecycle, targeting, shutdown, exit decoding and masks',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.4'}).click();
 const tabs=page.locator('.l114 .l111-modes');
 await tabs.getByRole('button',{name:'Signal lifecycle'}).click();
 await page.getByRole('combobox',{name:'Signal'}).selectOption('KILL');
 await expect(page.getByRole('combobox',{name:'Disposition'})).toBeDisabled();
 await expect(page.locator('.l114-summary')).toContainText('No user-space cleanup hooks');
 await page.getByRole('combobox',{name:'Signal'}).selectOption('TERM');
 await page.getByRole('combobox',{name:'Disposition'}).selectOption('handled');
 await page.getByRole('checkbox',{name:'Block in model receiver'}).check();
 await expect(page.locator('.l114-summary')).toContainText('remains pending');
 await tabs.getByRole('button',{name:'Targeting scope'}).click();
 await page.getByRole('group',{name:'Signal targeting mode'}).getByRole('button',{name:'Process-group-directed'}).click();
 await expect(page.locator('.l114-summary')).toContainText('process group');
 await tabs.getByRole('button',{name:'Shutdown timeline'}).click();
 await page.getByRole('group',{name:'Shutdown scenario'}).getByRole('button',{name:'Grace deadline exceeded'}).click();
 await expect(page.locator('.l114-shutdown-timeline')).toContainText('Escalate to SIGKILL');
 await tabs.getByRole('button',{name:'Exit decoder'}).click();
 await page.getByRole('group',{name:'Wait status example'}).getByRole('button',{name:'SIGKILL termination'}).click();
 await expect(page.locator('.l114-status-grid')).toContainText('137');
 await page.getByRole('group',{name:'Wait status example'}).getByRole('button',{name:'Explicit exit(137)'}).click();
 await expect(page.locator('.l114-status-grid')).toContainText('true');
 await expect(page.locator('.l114-summary')).toContainText('different wait-status mechanism');
 await tabs.getByRole('button',{name:'Masks & pending'}).click();
 await expect(page.locator('.l114-mask-diagram')).toContainText('1 standard pending flag');
 await page.getByRole('checkbox',{name:'Synchronously accept pending signal'}).check();
 await expect(page.locator('.l114-mask-diagram')).toContainText('0 pending after sigwait');
});

test('Part 1.1.4 evidence, incident assessment, editorial themes and inherited parts',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.4'}).click();
 for(const theme of ['light','dark']){
  const active=await page.locator('html').getAttribute('data-theme');
  if(active!==theme)await page.getByRole('button',{name:active==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await page.locator('#lesson114-section-11').scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/academy-114-'+theme+'.png',fullPage:false});
 }
 const tabs=page.locator('.l114 .l111-modes');
 await tabs.getByRole('button',{name:'Actual evidence'}).click();
 await page.locator('.l114 .l111-code-top').getByRole('button',{name:'Private terminal Ctrl-C'}).click();
 await expect(page.locator('.l114 .l111-code-preview')).toContainText('pty.fork()');
 await page.getByRole('button',{name:'Show complete actual experimental evidence'}).click();
 await expect(page.locator('.l114 .study-prose')).toContainText('handler_noticed=15');
 await tabs.getByRole('button',{name:'Incident assessment'}).click();
 await page.locator('.l114 .l111-answers button').nth(1).click();
 await expect(page.locator('.l114 .l111-feedback')).toContainText('Supported causal inference');
 await tabs.getByRole('button',{name:'Full manuscript'}).click();
 await expect(page.locator('.l114 .l111-full .study-prose')).toContainText('Independent exercises and adversarial assessment');
 await page.locator('.tree-part-name').filter({hasText:'1.1.3'}).click();
 await expect(page.locator('.l113 .l111-document-section')).toHaveCount(28);
 await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
 await expect(page.locator('.l112 .l111-document-section')).toHaveCount(24);
 await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
 await expect(page.locator('.l111-document-section')).toHaveCount(19);
 await page.getByRole('button',{name:'Expand C03'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.9'}).click();
 await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
});


test('Part 1.1.5 continuous reading and section anchor under Chapter C02',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 await expect(page.locator('.l115-header h1')).toContainText('child reaping');
 await expect(page.locator('.l115 .l111-document-section')).toHaveCount(35);
 await expect(page.locator('.l115 .l111-essay-heading')).toHaveCount(34);
 await page.getByRole('button',{name:'Expand Part 1.1.5 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'waitid(WNOWAIT)'}).click();
 await expect.poll(async()=>page.locator('#lesson115-section-8').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(170);
 await expect(page.locator('.tree-section.selected')).toContainText('waitid(WNOWAIT)');
 await expect(page.locator('#lesson115-section-34')).toContainText('knowledge freeze');
});

test('Part 1.1.5 lifecycle, temporary zombie and orphan/subreaper simulations',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 const tabs=page.locator('.l115 .l111-modes');
 await tabs.getByRole('button',{name:'Lifecycle map'}).click();
 await page.getByRole('group',{name:'Child lifecycle stage'}).getByRole('button',{name:/Exited, still waitable/}).click();
 await expect(page.locator('.l115-detail')).toContainText('waitpid');
 await tabs.getByRole('button',{name:'Zombie & reaping'}).click();
 await page.getByRole('button',{name:/Create a child/}).click();
 await page.getByRole('button',{name:/Let the child exit/}).click();
 await expect(page.locator('.l115-child')).toContainText('Z · exited');
 await page.getByRole('button',{name:/Inspect retained zombie/}).click();
 await page.getByRole('button',{name:/Call waitpid/}).click();
 await expect(page.locator('.l115-child')).toContainText('Reaped');
 await expect(page.locator('.l115-metrics')).toContainText('Yes');
 await tabs.getByRole('button',{name:'Orphans & subreapers'}).click();
 await page.getByRole('button',{name:'Exit intermediate parent'}).click();
 await expect(page.locator('.l115-adoption-tree')).toContainText('Orphaned and still alive');
 await expect(page.locator('.l115-adoption-tree')).toContainText('PPID 70');
 await page.getByRole('button',{name:'Let grandchild exit'}).click();
 await page.getByRole('button',{name:'Adopter waitpid()'}).click();
 await expect(page.locator('.l115-adoption-tree')).toContainText('Reaped');
 await page.getByRole('group',{name:'Orphan adopter'}).getByRole('button',{name:'Namespace PID 1'}).click();
 await page.getByRole('button',{name:'Exit intermediate parent'}).click();
 await expect(page.locator('.l115-adoption-tree')).toContainText('PPID 1');
});

test('Part 1.1.5 namespace, WNOWAIT, actual evidence and diagnosis',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 const tabs=page.locator('.l115 .l111-modes');
 await tabs.getByRole('button',{name:'Namespace PID 1'}).click();
 await page.getByRole('button',{name:'Simulate namespace init exit'}).click();
 await expect(page.locator('.l115-namespace-columns')).toContainText('Kernel-terminated with namespace init exit');
 await tabs.getByRole('button',{name:'Wait workbench'}).click();
 await page.getByRole('group',{name:'Wait status observation'}).getByRole('button',{name:'WNOWAIT peek'}).click();
 await expect(page.locator('.l115-detail')).toContainText('remains waitable');
 await tabs.getByRole('button',{name:'Actual lab evidence'}).click();
 await page.locator('.l115 .l111-code-top').getByRole('button',{name:'Optional namespace'}).click();
 await expect(page.locator('.l115 .l111-code-preview')).toContainText('unshare');
 await page.getByRole('button',{name:'Show complete actual lifecycle evidence'}).click();
 await expect(page.locator('.l115 .study-prose')).toContainText('G-BLOCKED');
 await expect(page.locator('.l115 .study-prose')).toContainText('delivered_notifications=2');
 await tabs.getByRole('button',{name:'Incident assessment'}).click();
 await page.locator('.l115 .l111-answers button').nth(1).click();
 await expect(page.locator('.l115 .l111-feedback')).toContainText('Supported causal inference');
 await tabs.getByRole('button',{name:'Full manuscript'}).click();
 await expect(page.locator('.l115 .l111-full .study-prose')).toContainText('Independent mastery exercises');
});

test('Part 1.1.5 desktop light/dark reader preserves all four earlier lessons',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 for(const theme of ['light','dark']){
  const current=await page.locator('html').getAttribute('data-theme');
  if(current!==theme)await page.getByRole('button',{name:current==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await page.locator('#lesson115-section-14').scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/academy-115-'+theme+'.png',fullPage:false});
 }
 await page.locator('.tree-part-name').filter({hasText:'1.1.4'}).click();
 await expect(page.locator('.l114 .l111-document-section')).toHaveCount(30);
 await page.locator('.tree-part-name').filter({hasText:'1.1.3'}).click();
 await expect(page.locator('.l113 .l111-document-section')).toHaveCount(28);
 await page.locator('.tree-part-name').filter({hasText:'1.1.2'}).click();
 await expect(page.locator('.l112 .l111-document-section')).toHaveCount(24);
 await page.locator('.tree-part-name').filter({hasText:'1.1.1'}).click();
 await expect(page.locator('.l111-document-section')).toHaveCount(19);
 await page.getByRole('button',{name:'Expand C03'}).click();
  await page.locator('.tree-part-name').filter({hasText:'1.1.9'}).click();
 await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
});


test('Stabilization: manuscript source links lead to canonical tracked GitHub files',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 const lab=page.locator('.l115 .study-prose a[href*="labs/1.1.5/run-local.sh"]').first();
 await expect(lab).toHaveAttribute('href',/github\.com\/fasiltadesse22\/devops-platform-engineering-academy\/blob\/main\/labs\/1\.1\.5\/run-local\.sh/);
 await page.locator('.tree-part-name').filter({hasText:'1.1.4'}).click();
 const evidence=page.locator('.l114 .study-prose a[href*="evidence/cluster-1-1/part-1-1-4/EXECUTION_EVIDENCE_V1.md"]').first();
 await expect(evidence).toHaveAttribute('href',/github\.com\/fasiltadesse22\/devops-platform-engineering-academy\/blob\/main\/evidence\/cluster-1-1/);
 await expect(page.locator('.l114 .l111-document-section')).toHaveCount(30);
});

test('Part 1.1.6 full manuscript, dependency and restart workbenches, evidence and previous lessons',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.6'}).click();
 await expect(page.locator('.l116-header h1')).toContainText('systemd supervision');
 await expect(page.locator('.l116 .l111-document-section')).toHaveCount(27);
 await expect(page.locator('.l116 .l111-essay-heading')).toHaveCount(26);
 await page.getByRole('button',{name:'Expand Part 1.1.6 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'Restart= is a conditional policy'}).click();
 await expect.poll(async()=>page.locator('#lesson116-section-9').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(185);
 await page.locator('.l116 .l111-modes').getByRole('button',{name:'Dependency graph'}).click();
 await page.getByLabel('Dependency relationship').selectOption('wants');
 await page.locator('.l116-control-row').getByLabel('After=discovery.service').check();
 await expect(page.locator('.l116-conclusion')).toContainText('ordering is configured');
 await expect(page.locator('.l116-conclusion')).toContainText('readiness is unknown');
 await page.locator('.l116 .l111-modes').getByRole('button',{name:'Restart policy'}).click();
 await expect(page.locator('.l116-invocations .occurred')).toHaveCount(1);
 await page.getByRole('button',{name:'Simulate next start'}).click();
 await expect(page.locator('.l116-invocations .occurred')).toHaveCount(2);
 await page.getByLabel('Program exit status').selectOption('0');
 await expect(page.locator('.l116-conclusion')).toContainText('No automatic restart');
 await page.locator('.l116 .l111-modes').getByRole('button',{name:'Evidence & source'}).click();
 await expect(page.locator('.l116 .study-prose')).toContainText('BLOCKED');
 await page.locator('.l116-control-row').getByRole('button',{name:'Bounded runner'}).click();
 await expect(page.locator('.l116-code')).toContainText('RUN_SYSTEMD_LAB');
 await page.locator('.l116 .l111-modes').getByRole('button',{name:'Incident cases'}).click();
 await page.locator('.l116 .l111-answers button').nth(1).click();
 await expect(page.locator('.l116 .l111-feedback')).toContainText('Supported answer');
 await page.locator('.l116 .l111-modes').getByRole('button',{name:'Complete manuscript'}).click();
 await expect(page.locator('.l116 .l111-full .study-prose')).toContainText('Staff-level service policy');
 await page.locator('.tree-part-name').filter({hasText:'1.1.5'}).click();
 await expect(page.locator('.l115 .l111-document-section')).toHaveCount(35);
});

test('Part 1.1.7 continuous reading, readiness and shutdown interactions preserve earlier lesson',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.7'}).click();
 await expect(page.locator('.l117-header h1')).toContainText('Startup readiness');
 await expect(page.locator('.l117 .l111-document-section')).toHaveCount(26);
 await expect(page.locator('.l117 .l111-essay-heading')).toHaveCount(25);
 await page.getByRole('button',{name:'Expand Part 1.1.7 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'Retry loops'}).click();
 await expect.poll(async()=>page.locator('#lesson117-section-9').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(185);
 await page.locator('.l117 .l111-modes').getByRole('button',{name:'Startup timeline'}).click();
 await expect(page.locator('.l117-capabilities')).toContainText('Unproved / unavailable');
 await page.getByRole('group',{name:'Startup milestones'}).getByRole('button',{name:/Gateway transaction/}).click();
 await expect(page.locator('.l117-capabilities')).toContainText('200 in model');
 await page.locator('.l117-toggle input').uncheck();
 await expect(page.locator('.l117-capabilities')).toContainText('Unproved / unavailable');
 await page.locator('.l117 .l111-modes').getByRole('button',{name:'Shutdown contract'}).click();
 await page.getByRole('group',{name:'Shutdown stages'}).getByRole('button',{name:/Draining/}).click();
 await expect(page.locator('.l117-capabilities')).toContainText('503 · new work rejected');
 await page.locator('.l117 .l111-modes').getByRole('button',{name:'Lab & evidence'}).click();
 await expect(page.locator('.l117 .study-prose')).toContainText('PetClinic');
 await page.locator('.l117-actions').getByRole('button',{name:'Lab runner'}).click();
 await expect(page.locator('.l117-code')).toContainText('test_readiness.py');
 await page.locator('.l117 .l111-modes').getByRole('button',{name:'Diagnosis lab'}).click();
 await page.locator('.l117 .l111-answers button').nth(1).click();
 await expect(page.locator('.l117 .l111-feedback')).toContainText('Mechanistically supported');
 await page.locator('.l117 .l111-modes').getByRole('button',{name:'Full manuscript'}).click();
 await expect(page.locator('.l117 .l111-full .study-prose')).toContainText('falsifiable startup/shutdown');
 await page.locator('.tree-part-name').filter({hasText:'1.1.6'}).click();
 await expect(page.locator('.l116 .l111-document-section')).toHaveCount(27);
});

test('Part 1.1.8 full reading and FD ownership workbenches with prior lesson regression',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Expand C03'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.8'}).click();
 await expect(page.locator('.l118-header h1')).toContainText('File descriptors');
 await expect(page.locator('.l118 .l111-document-section')).toHaveCount(30);
 await expect(page.locator('.l118 .l111-essay-heading')).toHaveCount(29);
 await page.getByRole('button',{name:'Expand Part 1.1.8 sections'}).click();
 await page.locator('.tree-section').filter({hasText:'dup(), dup2(), dup3()'}).click();
 await expect.poll(async()=>page.locator('#lesson118-section-6').evaluate(el=>Math.abs(el.getBoundingClientRect().top))).toBeLessThan(185);
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'FD ownership graph'}).click();
 await page.getByRole('group',{name:'Descriptor operations'}).getByRole('button',{name:/dup\(A\)/}).click();
 await expect(page.locator('.l118-graph')).toContainText('FD 8');
 await expect(page.locator('.l118-graph')).toContainText('description X');
 await page.getByRole('group',{name:'Descriptor operations'}).getByRole('button',{name:/close FD 3/}).click();
 await expect(page.locator('.l118-explanation')).toContainText('FD 8 still references');
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'Fork / exec explorer'}).click();
 await page.getByRole('group',{name:'Process boundary'}).getByRole('button',{name:'execve() replaces image'}).click();
 await expect(page.locator('.l118-inheritance')).toContainText('FD 7 is closed');
 await page.getByRole('checkbox',{name:'Set FD_CLOEXEC on this descriptor'}).uncheck();
 await expect(page.locator('.l118-inheritance')).toContainText('FD 7 remains open');
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'Pipes & sockets'}).click();
 await page.getByRole('checkbox',{name:'At least one writer reference remains open'}).uncheck();
 await expect(page.locator('.l118-explanation')).toContainText('EOF after buffered bytes drain');
 await page.getByRole('group',{name:'Kernel object type'}).getByRole('button',{name:'TCP listener and accept'}).click();
 await expect(page.locator('.l118-inheritance')).toContainText('ACCEPTED CONNECTION');
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'Lab & evidence'}).click();
 await expect(page.locator('.l118 .study-prose')).toContainText('PetClinic');
 await page.getByRole('group',{name:'Evidence source'}).getByRole('button',{name:'CI lab runner'}).click();
 await expect(page.locator('.l118-code')).toContainText('test_fd_lab.py');
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'Incident diagnosis'}).click();
 await page.locator('.l118 .l111-answers button').nth(1).click();
 await expect(page.locator('.l118 .l111-feedback')).toContainText('Supported by FD ownership semantics');
 await page.locator('.l118 .l111-modes').getByRole('button',{name:'Full manuscript'}).click();
 await expect(page.locator('.l118 .l111-full .study-prose')).toContainText('Staff-level architecture decision');
 for(const theme of ['light','dark']){
  const current=await page.locator('html').getAttribute('data-theme');
  if(current!==theme)await page.getByRole('button',{name:current==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
  await page.screenshot({path:'test-results/academy-118-'+theme+'.png',fullPage:false});
 }
 await page.getByRole('button',{name:'Expand C02'}).click();
 await page.locator('.tree-part-name').filter({hasText:'1.1.7'}).click();
 await expect(page.locator('.l117 .l111-document-section')).toHaveCount(26);
});

test('desktop course-first navigation gives contents space, searches sections, and restores current position',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/');
 const sidebar=page.locator('.sidebar');
 const outline=page.locator('.tree-scroll');
 const metrics=await page.evaluate(()=>{
  const side=document.querySelector('.sidebar')!.getBoundingClientRect();
  const tree=document.querySelector('.tree-scroll')!.getBoundingClientRect();
  return {sidebar:side.height,contents:tree.height};
 });
 expect(metrics.sidebar).toBeGreaterThanOrEqual(850);
 expect(metrics.contents).toBeGreaterThan(510);
 await expect(sidebar.getByRole('navigation',{name:'Main navigation'}).getByRole('button',{name:'Complete master roadmap'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Collapse all course branches'})).toBeVisible();
 const search=page.getByRole('textbox',{name:'Search course contents'});
 await search.fill('dup2');
 const results=page.getByRole('group',{name:'Course search results'});
 await expect(results.locator('.tree-search-result')).toContainText(['dup(), dup2(), dup3()']);
 await results.locator('.tree-search-result').first().click();
 await expect(search).toHaveValue('');
 await expect(page.locator('.l118-header h1')).toContainText('File descriptors');
 await expect(page.getByRole('button',{name:'Collapse C03'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Collapse Part 1.1.8 sections'})).toBeVisible();
 await expect(page.locator('.tree-section.selected')).toContainText('dup(), dup2(), dup3()');
 await page.getByRole('button',{name:'Collapse all course branches'}).click();
 await expect(page.getByRole('button',{name:'Expand Phase 1'})).toBeVisible();
 await page.getByRole('button',{name:'Reveal current lesson in course contents'}).click();
 await expect(page.getByRole('button',{name:'Collapse Phase 1'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Collapse C03'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Collapse Part 1.1.8 sections'})).toBeVisible();
 await search.fill('1.1.9');
 await results.locator('.tree-search-result').first().click();
 await expect(page.locator('.bp-flow-part.selected .bp-flow-status')).toContainText('Planned');
 await search.fill('socket');
 await expect(results.locator('.tree-search-result').first()).toBeVisible();
 await search.press('Escape');
 await expect(search).toHaveValue('');
 for(const theme of ['light','dark']){
  const actual=await page.locator('html').getAttribute('data-theme');
  if(actual!==theme)await page.getByRole('button',{name:actual==='dark'?'Switch to light mode':'Switch to dark mode'}).click();
  await page.screenshot({path:'test-results/academy-navigation-'+theme+'.png',fullPage:false});
 }
});
