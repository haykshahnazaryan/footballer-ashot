import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { isChoice, type ChoiceQuestion, type Question } from '../../core/models/question';
import { LocalizationService } from '../../core/services/localization.service';
import { isCorrect, shuffle } from '../../core/services/question-engine';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';

interface Card { id: number; text: string }
interface Slot { label: string; expected: string; card: Card | null; locked: boolean }

export interface BoardAnswer { correct: boolean; firstTry: boolean }

/**
 * The coach's board: choices, memory cards, matching and ordering. Cards can be dragged,
 * or tapped to jump into the next free place, so it also works with a keyboard.
 */
@Component({
  selector: 'app-question-board',
  imports: [TPipe, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let q = question();
    @if (hidden()) {
      <p class="lead">{{ 'coach.remember' | t }}</p>
      <div class="stimulus">@for (s of stimulus(); track $index) { <span>{{ s }}</span> }</div>
      <button appTap type="button" class="btn big" data-testid="memory-ready" (click)="hidden.set(false)">{{ 'coach.readyButton' | t }}</button>
    } @else {
      @if (q.visual) { <p class="visual">{{ q.visual }}</p> }
      <h2 data-testid="board-question">{{ q.question }}</h2>
      @if (choice(); as c) {
        <div class="options" [class.two]="c.options.length === 2">
          @for (o of c.options; track o) {
            <button appTap type="button" class="btn blue option" [class.green]="done() && $index === c.correctAnswerIndex" [disabled]="wrong().includes($index) || done()"
              [attr.data-testid]="'option-' + $index" [attr.data-correct]="$index === c.correctAnswerIndex" (click)="pick(c, $index)">{{ o }}</button>
          }
        </div>
      } @else {
        <p class="lead">{{ 'coach.how' | t }}</p>
        <div class="slots" [class.row]="q.type === 'ordering'">
          @for (s of slots(); track $index) {
            <button type="button" class="slot" [attr.data-slot]="$index" [attr.data-expected]="s.expected" [class.full]="s.card" [class.locked]="s.locked" [disabled]="s.locked" (click)="empty($index)">
              <span class="tag">{{ s.label }}</span><span class="value">{{ s.card?.text ?? '' }}</span>
            </button>
          }
        </div>
        <div class="tray">
          @for (c of tray(); track c.id) {
            <button type="button" class="card" [class.drag]="drag()?.id === c.id" [style.translate]="drag()?.id === c.id ? drag()!.x + 'px ' + drag()!.y + 'px' : null" [attr.data-card]="c.text"
              (pointerdown)="grab($event, c)" (pointermove)="carry($event)" (pointerup)="drop($event, c)" (pointercancel)="drag.set(null)" (click)="tap(c, $event)">{{ c.text }}</button>
          }
        </div>
        <button appTap type="button" class="btn" data-testid="board-check" [disabled]="tray().length > 0 || done()" (click)="check()">{{ 'coach.check' | t }}</button>
      }
      <p class="note" role="status">{{ note() }}</p>
      @if (done()) { <button appTap type="button" class="btn green big" data-testid="board-next" (click)="answered.emit(result)">{{ 'common.continue' | t }}</button> }
    }
  `,
  styles: `
    :host { display: grid; gap: .9rem; justify-items: center; text-align: center; }
    h2 { font-size: clamp(1.15rem, 3vw, 1.65rem); line-height: 1.3; text-wrap: balance; }
    .lead { color: var(--soft); font-size: .95rem; } .visual { font-size: 2rem; letter-spacing: .08em; }
    .stimulus { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; } .stimulus span { display: grid; place-items: center; min-width: 4rem; min-height: 4rem; padding: 0 .8rem; border-radius: 1rem; background: #fff; color: var(--navy); font-size: 1.7rem; font-weight: 900; }
    .options { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; width: 100%; } .option { min-height: 3.6rem; font-size: 1.15rem; }
    .slots { display: grid; gap: .5rem; width: 100%; } .slots.row { grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr)); }
    .slot { display: grid; grid-template-columns: 1fr 1fr; align-items: center; min-height: 3.1rem; padding: .25rem; border-radius: .9rem; border: 3px dashed rgb(255 255 255 / .55); background: rgb(6 14 40 / .35); cursor: pointer; }
    .row .slot { grid-template-columns: 1fr; min-height: 4.6rem; align-content: center; gap: .15rem; }
    .tag { font-weight: 700; color: var(--gold); } .row .tag { font-size: .85rem; } .value { font-weight: 900; min-height: 1.4em; overflow-wrap: anywhere; }
    .slot.full { border-style: solid; background: #2450c4; } .slot.locked { background: #1d7f42; border-color: #9af0b4; color: #fff; }
    .tray { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; min-height: 3.4rem; }
    .card { min-height: 3rem; padding: .4rem 1.1rem; border: 0; border-radius: .9rem; background: #fff; color: var(--navy); font-weight: 900; font-size: 1.05rem; box-shadow: 0 4px 0 #9db7e6; cursor: grab; touch-action: none; user-select: none; }
    .card.drag { position: relative; z-index: 5; pointer-events: none; box-shadow: 0 14px 20px rgb(6 14 40 / .5); }
    .note { min-height: 1.5em; font-weight: 700; color: var(--gold); text-wrap: balance; }
  `,
})
export class QuestionBoard {
  readonly question = input.required<Question>();
  readonly answered = output<BoardAnswer>();
  /** The first answer, sent at once so it is saved even if the child leaves. */
  readonly tried = output<BoardAnswer>();

  private readonly l10n = inject(LocalizationService);
  protected readonly hidden = signal(false);
  protected readonly wrong = signal<number[]>([]);
  protected readonly done = signal(false);
  protected readonly note = signal('');
  protected readonly slots = signal<Slot[]>([]);
  protected readonly cards = signal<Card[]>([]);
  protected readonly drag = signal<{ id: number; x: number; y: number } | null>(null);
  protected result: BoardAnswer = { correct: false, firstTry: false };
  private tries = 0;
  private start = { x: 0, y: 0 };
  private moved = false;

  protected readonly choice = computed<ChoiceQuestion | null>(() => {
    const q = this.question();
    return isChoice(q) ? q : null;
  });
  protected readonly stimulus = computed(() => this.choice()?.stimulus ?? []);
  protected readonly tray = computed(() => this.cards().filter((c) => !this.slots().some((s) => s.card?.id === c.id)));

  constructor() {
    effect(() => {
      const q = this.question();
      untracked(() => this.reset(q));
    });
  }

  private reset(q: Question): void {
    this.tries = 0;
    this.wrong.set([]);
    this.done.set(false);
    this.note.set('');
    this.drag.set(null);
    this.hidden.set(isChoice(q) && !!q.stimulus?.length);
    const slots: Slot[] =
      q.type === 'matching-pairs' ? q.pairs.map(([label, expected]) => ({ label, expected, card: null, locked: false }))
      : q.type === 'ordering' ? q.sequence.map((expected, i) => ({ label: String(i + 1), expected, card: null, locked: false }))
      : [];
    this.slots.set(slots);
    let cards = shuffle(slots.map((s, id): Card => ({ id, text: s.expected })));
    // Never hand out the finished answer.
    if (cards.length > 1 && cards.every((c, i) => c.id === i)) cards = [...cards.slice(1), cards[0]];
    this.cards.set(cards);
  }

  protected pick(q: ChoiceQuestion, i: number): void {
    const correct = isCorrect(q, i);
    this.judge(correct);
    if (!correct) this.wrong.update((w) => [...w, i]);
    if (correct) this.note.set(q.explanation);
    else if (this.tries >= 2) {
      this.note.set(q.explanation);
      this.done.set(true);
    } else this.note.set(q.hint);
  }

  protected check(): void {
    const q = this.question();
    const right = this.slots().map((s) => s.card?.text === s.expected);
    const correct = right.every(Boolean);
    this.judge(correct);
    this.slots.update((l) => l.map((s, i) => (right[i] ? { ...s, locked: true } : { ...s, card: null })));
    if (correct) this.note.set(q.explanation);
    else this.note.set(this.tries >= 2 ? q.hint : this.l10n.t('coach.fix'));
  }

  private judge(correct: boolean): void {
    this.tries++;
    const answer = { correct, firstTry: this.tries === 1 };
    if (answer.firstTry || correct) this.tried.emit(answer);
    if (this.tries === 1) this.result = answer;
    if (correct) this.done.set(true);
  }

  // Cards ----------------------------------------------------------------

  protected grab(e: PointerEvent, c: Card): void {
    this.start = { x: e.clientX, y: e.clientY };
    this.moved = false;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    this.drag.set({ id: c.id, x: 0, y: 0 });
  }

  protected carry(e: PointerEvent): void {
    const d = this.drag();
    if (!d) return;
    const x = e.clientX - this.start.x;
    const y = e.clientY - this.start.y;
    if (Math.hypot(x, y) > 8) this.moved = true;
    if (this.moved) this.drag.set({ ...d, x, y });
  }

  protected drop(e: PointerEvent, c: Card): void {
    if (this.moved) {
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]');
      if (el) this.put(c, Number(el.dataset['slot']));
    }
    this.drag.set(null);
  }

  protected tap(c: Card, e: Event): void {
    if (this.moved) {
      e.preventDefault();
      this.moved = false;
      return;
    }
    const free = this.slots().findIndex((s) => !s.card);
    if (free >= 0) this.put(c, free);
  }

  protected empty(i: number): void {
    if (!this.slots()[i].locked) this.slots.update((l) => l.map((s, k) => (k === i ? { ...s, card: null } : s)));
  }

  private put(c: Card, i: number): void {
    if (this.slots()[i]?.locked) return;
    this.slots.update((l) => l.map((s, k) => (k === i ? { ...s, card: c } : s)));
  }
}
