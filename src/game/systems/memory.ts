/** Rules of the memory training, kept apart from the drawing. */
export type Random = () => number;

/** A sequence of cone numbers without the same cone twice in a row. */
export function makeSequence(length: number, options: number, random: Random = Math.random): number[] {
  const out: number[] = [];
  while (out.length < length) {
    const n = Math.floor(random() * options);
    if (n !== out[out.length - 1]) out.push(n);
  }
  return out;
}

export function checkStep(sequence: readonly number[], done: number, pick: number): 'wrong' | 'next' | 'complete' {
  if (sequence[done] !== pick) return 'wrong';
  return done + 1 === sequence.length ? 'complete' : 'next';
}

/** `pairs` pairs of cards in random order. */
export function makeDeck(pairs: number, random: Random = Math.random): number[] {
  const deck = Array.from({ length: pairs * 2 }, (_, i) => i >> 1);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
