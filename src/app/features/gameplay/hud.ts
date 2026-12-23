import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { GameButton, HudState } from '../../../game/events/game-bus';
import { isChoice, type Question } from '../../core/models/question';
import { TPipe } from '../../shared/pipes/t.pipe';
import { Joystick } from './joystick';

const ICONS: Record<GameButton, string> = {
  shoot: 'M4 12 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M12 8.2 l3.6 2.6 -1.4 4.2 h-4.4 l-1.4 -4.2z',
  pass: 'M3 12 h14 M12 6 l6 6 -6 6',
  sprint: 'M13 2 L5 13 h6 l-1 9 8 -12 h-6z',
  jump: 'M12 21 V6 M5 12 l7 -8 7 8',
};

/** Scoreboard, question and touch controls over the canvas. Everything else lets touches through to the game. */
@Component({
  selector: 'app-hud',
  imports: [TPipe, Joystick],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="top">
      <button type="button" class="pause" data-testid="pause" (click)="pause.emit()" [attr.aria-label]="'play.pause' | t">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" /></svg>
      </button>
      <div class="mid">
        @if (state().score; as s) {
          <div class="score" data-testid="score">
            <span class="team">{{ us() }}</span><b>{{ s[0] }}<i>:</i>{{ s[1] }}</b><span class="team">{{ state().rivals }}</span>
          </div>
        } @else if (state().round; as r) {
          <div class="score rounds" data-testid="round">
            @for (d of dots(); track $index) { <i class="dot" [class.done]="$index < r[0] - 1" [class.now]="$index === r[0] - 1"></i> }
            <span class="sr-only">{{ 'play.round' | t: { i: r[0], n: r[1] } }}</span>
          </div>
        }
        @if (state().seconds !== null) { <span class="clock" data-testid="clock">{{ clock() }}</span> }
      </div>
      <span class="coins"><i></i><b data-testid="play-coins">{{ coins() }}</b></span>
    </div>

    @if (question(); as q) {
      <div class="question panel" [class.long]="q.question.length > 58" data-testid="question" [attr.data-answer]="answerIndex()" aria-live="polite">
        @if (q.visual) { <span class="visual">{{ q.visual }}</span> }
        <span class="text">{{ q.question }}</span>
        @if (canRead()) {
          <button type="button" class="speak" (click)="read.emit()" [attr.aria-label]="'play.readAloud' | t">🔊</button>
        }
      </div>
    }
    @if (state().collected; as c) {
      <div class="slots" aria-hidden="true">
        @for (s of slots(); track $index) { <span [class.full]="c.items[$index]">{{ c.items[$index] ?? '' }}</span> }
      </div>
    }

    @if (touch() && state().controls.joystick) { <app-joystick class="stick" (moved)="move.emit($event)" /> }
    @if (touch() && state().controls.buttons.length) {
      <div class="pads">
        @for (b of state().controls.buttons; track b) {
          <button type="button" [class]="'pad ' + b" [attr.data-testid]="'pad-' + b" [attr.aria-label]="label(b) | t"
            (pointerdown)="press($event, b, true)" (pointerup)="press($event, b, false)" (pointercancel)="press($event, b, false)" (lostpointercapture)="press($event, b, false)" (contextmenu)="$event.preventDefault()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="icons[b]" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
            <span>{{ label(b) | t }}</span>
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host { position: absolute; inset: 0; pointer-events: none; display: flex; flex-direction: column; align-items: center; padding: max(.6rem, env(safe-area-inset-top)) max(.7rem, env(safe-area-inset-right)) max(.7rem, env(safe-area-inset-bottom)) max(.7rem, env(safe-area-inset-left)); }
    .top { width: 100%; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: .6rem; }
    .pause { pointer-events: auto; width: 3rem; height: 3rem; padding: .7rem; border-radius: 50%; border: 3px solid #fff; background: rgb(13 31 79 / .82); color: #fff; cursor: pointer; }
    .mid { display: flex; align-items: center; gap: .5rem; }
    .score { display: flex; align-items: center; gap: .7rem; padding: .25rem 1rem; min-height: 2.5rem; border-radius: .9rem; background: rgb(13 31 79 / .88); border: 3px solid var(--line); }
    .score b { font-size: 1.6rem; line-height: 1; font-variant-numeric: tabular-nums; } .score b i { font-style: normal; padding: 0 .25rem; color: var(--gold); }
    .team { max-width: 9.5rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; font-size: .92rem; }
    .rounds { gap: .4rem; }
    .dot { width: .95rem; height: .95rem; border-radius: 50%; background: rgb(255 255 255 / .22); } .dot.done { background: var(--green); } .dot.now { background: var(--gold); box-shadow: 0 0 0 4px rgb(255 201 40 / .35); }
    .clock { padding: .2rem .75rem; min-height: 2.2rem; display: grid; place-items: center; border-radius: .8rem; background: #fff; color: var(--navy); font-weight: 900; font-variant-numeric: tabular-nums; }
    .coins { justify-self: end; display: inline-flex; align-items: center; gap: .4rem; padding: .25rem .8rem .25rem .4rem; border-radius: 99px; background: rgb(13 31 79 / .82); }
    .coins i { width: 1.5rem; height: 1.5rem; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff0a0, #ffc928 55%, #e08a0a); box-shadow: inset 0 0 0 2px #c07c05; }
    .question { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: .1rem .8rem; margin-top: .45rem; padding: .5rem 1.2rem; max-width: min(46rem, 100%); text-align: center; font-weight: 900; font-size: clamp(1.05rem, 2.5vw, 1.75rem); line-height: 1.25; animation: down .35s ease-out; }
    .question.long { font-size: clamp(.95rem, 1.8vw, 1.25rem); max-width: min(52rem, 100%); }
    .visual { font-size: 1.15em; letter-spacing: .06em; } .text { white-space: pre-line; }
    .speak { pointer-events: auto; border: 0; background: rgb(255 255 255 / .16); border-radius: 50%; width: 2.4rem; height: 2.4rem; cursor: pointer; }
    .slots { display: flex; gap: .4rem; margin-top: .4rem; }
    .slots span { display: grid; place-items: center; min-width: 2.7rem; height: 2.7rem; padding: 0 .4rem; border-radius: .7rem; border: 3px dashed rgb(255 255 255 / .75); background: rgb(13 31 79 / .6); font-weight: 900; font-size: 1.35rem; }
    .slots .full { border: 3px solid #fff; background: var(--green); }
    .stick { position: absolute; left: max(1rem, env(safe-area-inset-left)); bottom: max(1rem, env(safe-area-inset-bottom)); pointer-events: auto; opacity: .92; }
    .pads { position: absolute; right: max(1rem, env(safe-area-inset-right)); bottom: max(1rem, env(safe-area-inset-bottom)); display: grid; grid-template-columns: auto auto; gap: .7rem; align-items: end; justify-items: end; pointer-events: none; }
    .pad { pointer-events: auto; display: grid; place-items: center; align-content: center; width: 5.3rem; height: 5.3rem; border-radius: 50%; border: 4px solid rgb(255 255 255 / .85); background: #2450c4; color: #fff; font-size: .62rem; font-weight: 900; touch-action: none; user-select: none; -webkit-touch-callout: none; }
    .pad svg { width: 2rem; height: 2rem; } .pad:active { filter: brightness(1.3); transform: scale(.94); }
    .pad.shoot { order: 9; grid-column: 2; width: 6.4rem; height: 6.4rem; background: #d42a2f; font-size: .8rem; } .pad.shoot svg { width: 2.6rem; height: 2.6rem; }
    .pad.sprint { background: #b45f06; } .pad.jump { background: #1b7f43; }
    @keyframes down { from { transform: translateY(-1rem); opacity: 0; } }
    @media (max-height: 480px) {
      .question { margin-top: .2rem; padding: .25rem 1rem; font-size: 1.05rem; border-width: 2px; max-width: 74%; }
      .pause { width: 2.6rem; height: 2.6rem; padding: .55rem; } .score { min-height: 2.1rem; } .score b { font-size: 1.25rem; }
      .stick { scale: .84; transform-origin: bottom left; } .pads { scale: .84; transform-origin: bottom right; }
      .slots span { min-width: 2.1rem; height: 2.1rem; font-size: 1.05rem; }
    }
    @media (max-width: 560px) { .team { max-width: 5.4rem; font-size: .8rem; } .score { padding-inline: .7rem; gap: .5rem; } }
  `,
})
export class Hud {
  readonly state = input.required<HudState>();
  readonly question = input<Question | null>(null);
  readonly us = input('');
  readonly coins = input(0);
  readonly touch = input(false);
  readonly canRead = input(false);
  readonly move = output<{ x: number; y: number }>();
  readonly button = output<{ button: GameButton; down: boolean }>();
  readonly pause = output();
  readonly read = output();

  protected readonly icons = ICONS;
  protected readonly dots = computed(() => Array.from({ length: this.state().round?.[1] ?? 0 }));
  protected readonly slots = computed(() => Array.from({ length: this.state().collected?.size ?? 0 }));
  protected readonly clock = computed(() => {
    const s = this.state().seconds ?? 0;
    return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
  });
  /** Lets the end-to-end tests play correctly; the option order is random. */
  protected readonly answerIndex = computed(() => {
    const q = this.question();
    return q && isChoice(q) ? q.correctAnswerIndex : null;
  });

  protected label(b: GameButton) {
    return `control.${b}` as const;
  }

  protected press(e: PointerEvent, button: GameButton, down: boolean): void {
    e.preventDefault();
    if (down) {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Harmless: without capture the button still releases on pointerup.
      }
    }
    this.button.emit({ button, down });
  }
}
