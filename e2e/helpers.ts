import { expect, type Page } from '@playwright/test';
import { goalZones } from '../src/game/systems/shot';

export const SAVE_KEY = 'footballer-ashot.save';

/** Collects errors, so a test can prove that the page stayed healthy. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** The same framing as PenaltyScene.frameCamera: this part of the stage is always visible. */
export async function stagePoint(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  const box = (await page.locator('[data-testid=stage] canvas').boundingBox())!;
  const f = { x: 292, y: 6, w: 696, h: 690 };
  const zoom = Math.min(box.width / f.w, box.height / f.h);
  const align = box.height > box.width ? 0.62 : 0.5;
  return { x: box.x + (x - f.x + (box.width / zoom - f.w) / 2) * zoom, y: box.y + (y - f.y + (box.height / zoom - f.h) * align) * zoom };
}

/** Shoots at one answer. */
export async function shootAt(page: Page, index: number, options: number): Promise<void> {
  const z = goalZones({ x: 330, y: 168, w: 620, h: 236 }, options)[index];
  const p = await stagePoint(page, z.x + z.w / 2, z.y + z.h / 2);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(260);
  await page.mouse.up();
}

export async function currentQuestion(page: Page, bank: Map<string, number>): Promise<{ answer: number; options: number }> {
  const q = page.getByTestId('question');
  await expect(q).toBeVisible();
  const text = (await q.locator('.text').textContent())!.trim();
  return { answer: Number(await q.getAttribute('data-answer')), options: bank.get(text) ?? 4 };
}

/** Question text → number of options, read from the published files. */
export async function loadBank(page: Page, category: string): Promise<Map<string, number>> {
  const list = (await (await page.request.get(`assets/questions/${category}.json`)).json()) as { question: string; options?: string[] }[];
  return new Map(list.map((q) => [q.question, q.options?.length ?? 0]));
}

export const save = (page: Page): Promise<Record<string, any>> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{}'), SAVE_KEY);

/** Plays a penalty session to the end, always aiming at the right answer. */
export async function playPenalties(page: Page, category = 'mathematics'): Promise<void> {
  const bank = await loadBank(page, category);
  for (let i = 0; i < 40; i++) {
    if (await page.getByTestId('results').isVisible()) return;
    if (await page.getByTestId('explanation-close').isVisible()) await page.getByTestId('explanation-close').click();
    if (await page.getByTestId('question').isVisible()) {
      const q = await currentQuestion(page, bank);
      await shootAt(page, q.answer, q.options);
    }
    await page.waitForTimeout(700);
  }
  await expect(page.getByTestId('results')).toBeVisible();
}
