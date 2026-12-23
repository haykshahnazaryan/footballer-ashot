import { expect, test } from '@playwright/test';
import { currentQuestion, loadBank, playPenalties, save, SAVE_KEY, shootAt, watchErrors } from './helpers';

test('starts a new game from the menu', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./');
  await expect(page).toHaveTitle('Ֆուտբոլիստ Աշոտ');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hy-AM');
  await expect(page.getByTestId('continue')).toBeDisabled();
  await page.getByTestId('start').click();
  await expect(page).toHaveURL(/#\/play\/mission\/academy-basics$/);
  await expect(page.locator('[data-testid=stage] canvas')).toBeVisible();
  await expect(page.getByTestId('round')).toBeVisible();
  // Runs to the flags of the first task with the keyboard.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(600);
  await page.keyboard.up('KeyD');
  expect(errors).toEqual([]);
});

test('completes a penalty challenge, earns rewards, saves, reloads and continues', async ({ page }) => {
  // Five full rounds in real time; machines without a graphics card need about three times as long.
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  await page.goto('./#/play/mode/math-penalty');
  await playPenalties(page);
  await expect(page.getByTestId('earned')).not.toHaveText('0');
  const before = await save(page);
  expect(before['counters'].goals).toBeGreaterThanOrEqual(5);
  expect(before['counters'].correct).toBe(5);
  expect(before['achievements']['first-goal']).toBeTruthy();
  // 5 right answers, 5 goals and the training reward at the very least.
  expect(before['coins']).toBeGreaterThanOrEqual(5 * 5 + 5 * 10 + 25);

  await page.getByTestId('to-menu').click();
  await expect(page.getByTestId('coins')).toHaveText(String(before['coins']));
  await page.reload();
  await expect(page.getByTestId('coins')).toHaveText(String(before['coins']));
  await page.getByTestId('continue').click();
  await expect(page).toHaveURL(/#\/play\/mission\/academy-basics$/);
  await expect(page.getByTestId('round')).toBeVisible();
  expect(errors).toEqual([]);
});

test('explains a wrong answer, offers a second try and takes nothing away', async ({ page }) => {
  await page.goto('./#/play/mode/math-penalty');
  const bank = await loadBank(page, 'mathematics');
  const first = await currentQuestion(page, bank);
  const wrong = (first.answer + 1) % first.options;
  // The keeper may hold a shot; that is a miss and not an answer.
  for (let i = 0; i < 12 && !(await page.getByTestId('explanation').isVisible()); i++) {
    await shootAt(page, wrong, first.options);
    await page.waitForTimeout(1900);
  }
  await expect(page.getByTestId('explanation')).toBeVisible();
  const s = await save(page);
  expect(s['counters']).toMatchObject({ answered: 1, correct: 0 });
  expect(s['coins']).toBeGreaterThanOrEqual(0);
  await page.getByTestId('explanation-close').click();
  expect((await currentQuestion(page, bank)).answer).toBe(first.answer);
});

test('pauses and resumes with the keyboard', async ({ page }) => {
  await page.goto('./#/play/match/1');
  await expect(page.getByTestId('clock')).toBeVisible();
  await expect(page.getByTestId('clock')).not.toHaveText('1:00', { timeout: 45_000 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-menu')).toBeVisible();
  const time = await page.getByTestId('clock').textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByTestId('clock')).toHaveText(time!);
  await page.getByTestId('resume').click();
  await expect(page.getByTestId('pause-menu')).toBeHidden();
  await expect(page.getByTestId('clock')).not.toHaveText(time!, { timeout: 45_000 });
});

test('solves every kind of task on the coach board', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/play/mode/coach');
  for (let i = 0; i < 40 && !(await page.getByTestId('results').isVisible()); i++) {
    if (await page.getByTestId('memory-ready').isVisible()) await page.getByTestId('memory-ready').click();
    const right = page.locator('[data-correct=true]:not([disabled])');
    if (await right.count()) await right.first().click();
    for (let n = await page.locator('[data-slot]:not(.full)').count(); n > 0; n--) {
      const text = await page.locator('[data-slot]:not(.full)').first().getAttribute('data-expected');
      await page.locator(`.tray [data-card="${text}"]`).first().click();
      await expect(page.locator('[data-slot]:not(.full)')).toHaveCount(n - 1);
    }
    const check = page.getByTestId('board-check');
    if ((await check.isVisible()) && (await check.isEnabled())) await check.click();
    if (await page.getByTestId('board-next').isVisible()) await page.getByTestId('board-next').click();
    await page.waitForTimeout(120);
  }
  await expect(page.getByTestId('results')).toBeVisible();
  expect((await save(page))['counters']).toMatchObject({ answered: 5, correct: 5 });
  expect(errors).toEqual([]);
});

test('drags a card into its place', async ({ page }) => {
  await page.goto('./#/play/mode/coach');
  for (let i = 0; i < 12 && !(await page.locator('[data-slot]').count()); i++) {
    if (await page.getByTestId('memory-ready').isVisible()) await page.getByTestId('memory-ready').click();
    const right = page.locator('[data-correct=true]:not([disabled])');
    if (await right.count()) await right.first().click();
    if (await page.getByTestId('board-next').isVisible()) await page.getByTestId('board-next').click();
    await page.waitForTimeout(120);
  }
  const card = page.locator('.tray .card').first();
  const text = (await card.textContent())!;
  const slot = page.locator('[data-slot="1"]');
  await card.hover();
  await page.mouse.down();
  const to = (await slot.boundingBox())!;
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(slot).toContainText(text);
});

for (const mode of ['mode/logic-dribble', 'mode/letters', 'mode/football-quiz', 'mode/quick', 'mode/memory', 'mode/shootout', 'mode/academy', 'match/3', 'city/tatev', 'city/sevan']) {
  test(`runs ${mode} without errors and leaves cleanly`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(`./#/play/${mode}`);
    await expect(page.getByTestId('pause')).toBeVisible({ timeout: 20_000 });
    for (const k of ['KeyD', 'KeyW', 'Space', 'KeyE', 'KeyS']) {
      await page.keyboard.down(k);
      await page.waitForTimeout(450);
      await page.keyboard.up(k);
    }
    if (await page.getByTestId('explanation-close').isVisible()) await page.getByTestId('explanation-close').click();
    await page.getByTestId('pause').click();
    await page.getByTestId('exit').click();
    await expect(page.locator('canvas[role=img], app-hero-view').first()).toBeVisible();
    await expect(page.locator('[data-testid=stage]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test('buys and wears a kit', async ({ page }) => {
  await page.goto('./');
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 2, coins: 100, profile: {}, missions: {} })), SAVE_KEY);
  await page.reload();
  await page.getByTestId('nav-hero').click();
  await page.getByTestId('kit-away').click();
  await page.getByTestId('buy').click();
  await expect(page.getByTestId('coins')).toHaveText('40');
  expect((await save(page))['equipped'].kit).toBe('kit-away');
});

test('keeps the parent section behind a sum, exports, imports and resets', async ({ page }) => {
  await page.goto('./');
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ version: 2, coins: 55, xp: 90, profile: {}, missions: {} })), SAVE_KEY);
  await page.goto('./#/parents');
  await page.reload();
  const gate = page.getByTestId('gate');
  await gate.fill('1');
  await page.getByTestId('gate-enter').click();
  await expect(page.getByTestId('dashboard')).toHaveCount(0);
  await gate.fill(String(Number(await gate.getAttribute('data-a')) * Number(await gate.getAttribute('data-b'))));
  await page.getByTestId('gate-enter').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export').click()]);
  const file = await download.path();
  await page.getByTestId('reset').click();
  await page.getByTestId('reset-cancel').click();
  expect((await save(page))['coins']).toBe(55);
  await page.getByTestId('reset').click();
  await page.getByTestId('reset-confirm').click();
  await expect.poll(async () => (await save(page))['coins']).toBe(0);
  await page.getByTestId('save-file').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByTestId('data-note')).toBeVisible();
  expect((await save(page))['coins']).toBe(0);
  await page.getByTestId('save-file').setInputFiles(file);
  await expect.poll(async () => (await save(page))['coins']).toBe(55);
});

test('accepts a hero file from a parent, keeps it in this browser and refuses anything else', async ({ page }) => {
  // A tiny made-up pack: the real one never enters the repository.
  await page.goto('./#/parents');
  const pack = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 40;
    c.getContext('2d')!.fillRect(0, 0, 40, 40);
    const image = c.toDataURL('image/png');
    const head = { image, w: 40, h: 40, jointX: 20, jointY: 38, faceHeight: 36 };
    return JSON.stringify({ format: 'footballer-ashot-heropack', version: 1, number: 20, frame: { w: 280, h: 312, anchorX: 0.5, anchorY: 0.96, pixelsPerUnit: 2 }, atlas: image, frames: {}, heads: { front: head, side: head, happy: head }, portrait: image, kits: { home: image } });
  });
  const gate = page.getByTestId('gate');
  const open = async () => {
    await gate.fill(String(Number(await gate.getAttribute('data-a')) * Number(await gate.getAttribute('data-b'))));
    await page.getByTestId('gate-enter').click();
  };
  await open();
  await page.getByTestId('hero-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"other"}') });
  await expect(page.getByTestId('hero-note')).toHaveText('Ֆայլը հերոսի փաթեթ չէ։');
  await page.getByTestId('hero-file').setInputFiles({ name: 'hero.json', mimeType: 'application/json', buffer: Buffer.from(pack) });
  await expect(page.getByTestId('hero-note')).toHaveText('Հերոսը պատրաստ է։');
  await page.goto('./');
  await page.reload();
  // The imported PNG replaces the published WebP, also after a reload.
  await expect(page.locator('app-hero-view img')).toHaveAttribute('src', /^data:image\/png/);
});

test('shows the personalised hero and falls back to the drawn one', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.locator('app-hero-view img')).toHaveAttribute('src', /^data:image\/webp/);
  const other = await context.newPage();
  await other.route('**/ashot.heropack.json', (r) => r.abort());
  await other.goto('./');
  await expect(other.locator('app-hero-view canvas')).toBeVisible();
  await expect(other.locator('app-hero-view img')).toHaveCount(0);
});

test('sends nothing to other servers and never publishes the original sheet', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (r) => !/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(r.url()) && foreign.push(r.url()));
  await page.goto('./');
  await page.goto('./#/play/mode/logic-dribble');
  await expect(page.getByTestId('question')).toBeVisible();
  expect(foreign).toEqual([]);
  expect((await page.request.get('private/hero-sheet.webp')).status()).toBe(404);
});

test('stops at the daily limit set by a parent', async ({ page }) => {
  await page.goto('./');
  await page.evaluate((k) => {
    const d = new Date();
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem(k, JSON.stringify({ version: 2, profile: {}, missions: {}, settings: { playLimit: 15 }, today: { date, seconds: 901 } }));
  }, SAVE_KEY);
  await page.goto('./#/play/mode/memory');
  await page.reload();
  await expect(page.getByTestId('enough')).toBeVisible();
});
