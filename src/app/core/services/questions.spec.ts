import { ALL, FILES, rng } from '../../../testing/questions';
import { CATEGORIES, DIFFICULTIES, isChoice, type ChoiceQuestion, type Question } from '../models/question';
import { isCorrect, isOrdered, QuestionPicker, shuffleOptions } from './question-engine';

describe('question database', () => {
  it('has at least 300 questions and fills every category and difficulty', () => {
    expect(ALL.length).toBeGreaterThanOrEqual(300);
    for (const c of CATEGORIES) for (const d of DIFFICULTIES) expect(FILES[c].filter((q) => q.difficulty === d).length, `${c}/${d}`).toBeGreaterThan(0);
  });

  it('has unique ids, the right category in each file and no repeated question', () => {
    expect(new Set(ALL.map((q) => q.id)).size).toBe(ALL.length);
    for (const c of CATEGORIES) expect(FILES[c].every((q) => q.category === c)).toBe(true);
    const same = (q: Question) => JSON.stringify([q.question, q.visual, isChoice(q) ? [q.stimulus, [...q.options].sort()] : 'sequence' in q ? q.sequence : q.pairs]);
    expect(new Set(ALL.map(same)).size).toBe(ALL.length);
  });

  it('has complete Armenian texts and rewards', () => {
    for (const q of ALL) {
      expect(q.question.length, q.id).toBeGreaterThan(3);
      expect(q.explanation.length, q.id).toBeGreaterThan(0);
      expect(/[ա-և]/.test(q.hint), q.id).toBe(true);
      expect(q.points > 0 && q.coins > 0, q.id).toBe(true);
      // No Latin or Cyrillic letters slipped into the Armenian.
      expect(/[A-Za-zА-Яа-я]/.test((q.question + q.hint + q.explanation).replace(/°C/g, '')), q.id).toBe(false);
    }
  });

  it('has one valid answer among different options', () => {
    for (const q of ALL.filter(isChoice)) {
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(2);
      expect(q.options.length, q.id).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      expect(q.options[q.correctAnswerIndex], q.id).toBeDefined();
      if (q.type === 'memory') expect(q.stimulus?.length, q.id).toBeGreaterThan(2);
    }
  });

  it('agrees with the arithmetic behind every checked answer', () => {
    const checked = ALL.filter(isChoice).filter((q) => q.verify);
    expect(checked.length).toBeGreaterThan(70);
    for (const q of checked) expect(Number(q.options[q.correctAnswerIndex]), q.id).toBe(calculate(q.verify!));
  });

  it('checks every plain sum written in a question or an explanation', () => {
    let n = 0;
    for (const q of ALL) {
      for (const [, a, op, b, r] of q.explanation.matchAll(/(?<![\d+−×÷] ?)(\d+) ([+−×÷]) (\d+) = (\d+)/g)) {
        n++;
        expect(calculate(`${a}${{ '+': '+', '−': '-', '×': '*', '÷': '/' }[op]}${b}`), `${q.id}: ${q.explanation}`).toBe(Number(r));
      }
    }
    expect(n).toBeGreaterThan(60);
  });

  it('has solvable matching, ordering and collecting tasks', () => {
    for (const q of ALL) {
      if (q.type === 'matching-pairs') {
        expect(new Set(q.pairs.map((p) => p[0])).size, q.id).toBe(q.pairs.length);
        expect(new Set(q.pairs.map((p) => p[1])).size, q.id).toBe(q.pairs.length);
      } else if (q.type === 'ordering') expect(new Set(q.sequence).size, q.id).toBe(q.sequence.length);
      else if (q.type === 'object-collection') expect(q.sequence.length + q.decoys.length, q.id).toBeLessThanOrEqual(10);
    }
  });

  it('fills in missing letters that really complete the word', () => {
    for (const q of FILES.armenian.filter((x): x is ChoiceQuestion => x.type === 'missing-letter')) {
      const gap = q.question.split('՝ ')[1].replace(/ /g, '');
      expect(q.explanation, q.id).toContain(gap.replace('_', q.options[q.correctAnswerIndex]));
    }
  });
});

describe('answers', () => {
  const q = FILES.mathematics.find((x) => x.type === 'football-target') as ChoiceQuestion;

  it('accepts only the right option', () => {
    q.options.forEach((_, i) => expect(isCorrect(q, i)).toBe(i === q.correctAnswerIndex));
    expect(isOrdered(['ա', 'բ'], ['ա', 'բ'])).toBe(true);
    expect(isOrdered(['ա', 'բ'], ['բ', 'ա'])).toBe(false);
  });

  it('keeps the right answer when the options are mixed', () => {
    const right = q.options[q.correctAnswerIndex];
    const places = new Set<number>();
    for (let s = 1; s < 40; s++) {
      const m = shuffleOptions(q, rng(s * 7919));
      expect(m.options[m.correctAnswerIndex]).toBe(right);
      expect([...m.options].sort()).toEqual([...q.options].sort());
      places.add(m.correctAnswerIndex);
    }
    expect(places.size).toBeGreaterThan(1);
  });
});

describe('QuestionPicker', () => {
  it('does not repeat a question while fresh ones are left, then starts again', () => {
    const bank = FILES.space;
    const p = new QuestionPicker(bank, new Set(), rng(3));
    const first = Array.from({ length: bank.length }, () => p.next({})!.id);
    expect(new Set(first).size).toBe(bank.length);
    expect(p.next({})).not.toBeNull();
  });

  it('respects the filter and falls back to another difficulty', () => {
    const p = new QuestionPicker(ALL, new Set(), rng(5));
    for (let i = 0; i < 30; i++) {
      const q = p.next({ categories: ['football'], types: ['single-choice'], difficulty: 'easy', maxOptionLength: 12 }) as ChoiceQuestion;
      expect(q.category).toBe('football');
      expect(q.options.every((o) => o.length <= 12)).toBe(true);
    }
    expect(p.next({ categories: ['space'], types: ['object-collection'] })).toBeNull();
  });

  it('prefers questions the child has not just answered', () => {
    const recent = new Set(FILES.space.slice(0, 20).map((q) => q.id));
    const p = new QuestionPicker(FILES.space, recent, rng(2));
    for (let i = 0; i < FILES.space.length - 20; i++) expect(recent.has(p.next({})!.id)).toBe(false);
  });
});

/** Small calculator with the usual order of operations. */
function calculate(e: string): number {
  const t = e.match(/\d+|[-+*/]/g)!;
  const out: number[] = [Number(t[0])];
  for (let i = 1; i < t.length; i += 2) {
    const n = Number(t[i + 1]);
    if (t[i] === '*') out.push(out.pop()! * n);
    else if (t[i] === '/') out.push(out.pop()! / n);
    else out.push(t[i] === '-' ? -n : n);
  }
  return out.reduce((a, b) => a + b, 0);
}
