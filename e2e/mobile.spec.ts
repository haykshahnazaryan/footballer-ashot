import { expect, test, type Page } from '@playwright/test';
import { save, watchErrors } from './helpers';

/** Holds the joystick in one direction with a real touch pointer. */
async function hold(page: Page, dx: number, dy: number, ms: number): Promise<void> {
  const b = (await page.getByTestId('joystick').boundingBox())!;
  const x = b.x + b.width / 2;
  const y = b.y + b.height / 2;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y: y + dy }] });
  await page.waitForTimeout(ms);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('plays with the joystick and the buttons', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/play/mode/logic-dribble');
  await expect(page.getByTestId('joystick')).toBeVisible();
  await expect(page.getByTestId('pad-sprint')).toBeVisible();
  // Running straight ahead reaches the first gates and answers the first question.
  for (let i = 0; i < 12 && ((await save(page))['counters']?.answered ?? 0) === 0; i++) await hold(page, 60, i % 3 === 1 ? 14 : i % 3 === 2 ? -14 : 0, 1300);
  expect((await save(page))['counters'].answered).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('jumps and shoots on the way through Garni', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('./#/play/city/garni');
  await expect(page.getByTestId('pad-jump')).toBeVisible();
  await hold(page, 60, 0, 900);
  await page.getByTestId('pad-jump').tap();
  await page.getByTestId('pad-shoot').tap();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('does not scroll the page while playing and fits both orientations', async ({ page }) => {
  await page.goto('./#/play/mode/letters');
  await expect(page.getByTestId('joystick')).toBeVisible();
  await hold(page, 0, 60, 500);
  expect(await page.evaluate(() => [scrollX, scrollY])).toEqual([0, 0]);
  await page.setViewportSize({ width: 412, height: 839 });
  await page.waitForTimeout(500);
  const box = (await page.locator('[data-testid=stage] canvas').boundingBox())!;
  expect(Math.abs(box.width - 412)).toBeLessThan(2);
  expect(Math.abs(box.height - 839)).toBeLessThan(2);
  const stick = (await page.getByTestId('joystick').boundingBox())!;
  expect(stick.x).toBeGreaterThanOrEqual(0);
  expect(stick.y + stick.height).toBeLessThanOrEqual(839);
});

test('menus never overflow sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const route of ['', 'map', 'career', 'training', 'tournaments', 'hero', 'achievements', 'settings', 'parents']) {
    await page.goto(`./#/${route}`);
    await page.waitForTimeout(150);
    const wide = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll('main, section, article, nav, form, .btn')].filter((e) => e.getBoundingClientRect().right > w + 1).map((e) => e.className || e.tagName);
    });
    expect(wide, route).toEqual([]);
  }
});
