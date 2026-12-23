import { isChoice, type ChoiceQuestion, type Difficulty, type Question, type QuestionFilter } from '../models/question';

export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Mixes the answers and moves the right index along. True/false keeps its natural order. */
export function shuffleOptions(q: ChoiceQuestion, random: Random = Math.random): ChoiceQuestion {
  if (q.type === 'true-false') return q;
  const order = shuffle(q.options.map((_, i) => i), random);
  return { ...q, options: order.map((i) => q.options[i]), correctAnswerIndex: order.indexOf(q.correctAnswerIndex) };
}

/** Picks questions without repeating one in a session while fresh ones are left. */
export class QuestionPicker {
  private readonly used = new Set<string>();

  constructor(
    private readonly bank: readonly Question[],
    private readonly recent: ReadonlySet<string> = new Set(),
    private readonly random: Random = Math.random,
  ) {}

  next(filter: QuestionFilter): Question | null {
    const fits = this.bank.filter((q) => matches(q, filter));
    if (!fits.length) return null;
    const level = (d: Difficulty | undefined) => (d ? fits.filter((q) => q.difficulty === d) : fits);
    const fresh = (l: Question[]) => l.filter((q) => !this.used.has(q.id));
    const unseen = (l: Question[]) => l.filter((q) => !this.recent.has(q.id));

    const wanted = fresh(level(filter.difficulty));
    const pool = [unseen(wanted), wanted, unseen(fresh(fits)), fresh(fits)].find((l) => l.length);
    if (!pool) {
      fits.forEach((q) => this.used.delete(q.id));
      return this.next(filter);
    }
    const q = pool[Math.floor(this.random() * pool.length)];
    this.used.add(q.id);
    return isChoice(q) ? shuffleOptions(q, this.random) : q;
  }
}

function matches(q: Question, f: QuestionFilter): boolean {
  if (f.categories?.length && !f.categories.includes(q.category)) return false;
  if (f.types?.length && !f.types.includes(q.type)) return false;
  if (f.maxOptionLength && isChoice(q) && q.options.some((o) => [...o].length > f.maxOptionLength!)) return false;
  return true;
}

export const isCorrect = (q: ChoiceQuestion, index: number): boolean => index === q.correctAnswerIndex;

export const isOrdered = (sequence: readonly string[], answer: readonly string[]): boolean =>
  sequence.length === answer.length && sequence.every((s, i) => s === answer[i]);
