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

export interface Shown { answer: number; options: number }

/** Reads the question in one step, because it can disappear at any moment. Null when there is none. */
export async function readQuestion(page: Page, bank: Map<string, number>): Promise<Shown | null> {
  const q = await page.evaluate(() => {
    const e = document.querySelector('[data-testid=question]');
    return e ? { text: e.querySelector('.text')!.textContent!.trim(), answer: Number(e.getAttribute('data-answer')) } : null;
  });
  return q && { answer: q.answer, options: bank.get(q.text) ?? 4 };
}

export async function currentQuestion(page: Page, bank: Map<string, number>): Promise<Shown> {
  await expect(page.getByTestId('question')).toBeVisible({ timeout: 15_000 });
  return (await readQuestion(page, bank))!;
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
  const results = page.getByTestId('results');
  while (!(await results.isVisible())) {
    const q = await readQuestion(page, bank);
    if (q) await shootAt(page, q.answer, q.options);
    await page.waitForTimeout(500);
  }
}
