import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, type OnInit } from '@angular/core';
import { emptyResult, type SessionResult } from '../../core/models/game';
import type { Question } from '../../core/models/question';
import { MotionService } from '../../core/services/motion.service';
import { HeroView } from '../../shared/components/hero-view';
import type { AngularSession } from '../gameplay/angular-session';
import { QuestionBoard, type BoardAnswer } from './question-board';

/** «Մարզչի տախտակ»: every solved task passes the ball one line closer to the goal. */
@Component({
  selector: 'app-coach-game',
  imports: [QuestionBoard, HeroView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="board">
      <div class="pitch" [class.calm]="motion.reduced()" aria-hidden="true">
        <svg viewBox="0 0 600 120" preserveAspectRatio="none"><path d="M4 4h592v112H4zM300 4v112M4 30h70v60H4M596 30h-70v60h70" fill="none" stroke="#fff" stroke-width="3" opacity=".75" /><circle cx="300" cy="60" r="26" fill="none" stroke="#fff" stroke-width="3" opacity=".75" /></svg>
        <div class="runner" [style.left.%]="share() * 88"><app-hero-view /><i class="ball"></i></div>
        <span class="goal">🥅</span>
      </div>
      <section class="panel">
        @if (question(); as q) { <app-question-board [question]="q" (tried)="onTried(q, $event)" (answered)="onAnswered()" /> }
      </section>
    </div>
  `,
  styles: `
    :host { position: absolute; inset: 0; overflow: auto; background: repeating-linear-gradient(100deg, #3a8f49 0 90px, #348443 90px 180px); }
    .board { min-height: 100%; display: grid; align-content: center; justify-items: center; gap: 1rem; padding: 4.6rem 1rem 1.2rem; }
    .pitch { position: relative; width: min(46rem, 100%); height: 7.4rem; } .pitch svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    .runner { position: absolute; bottom: 1.2rem; width: 3.6rem; height: 6rem; transition: left .9s cubic-bezier(.4, 0, .2, 1); } .calm .runner { transition: none; }
    .ball { position: absolute; right: -1.1rem; bottom: .1rem; width: 1.3rem; height: 1.3rem; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff 40%, #c9cfdd); border: 2px solid #14204d; }
    .goal { position: absolute; right: -.2rem; top: 50%; translate: 0 -50%; font-size: 3rem; }
    section { width: min(46rem, 100%); padding: 1.3rem; }
    @media (max-height: 480px) { .pitch { display: none; } .board { padding-top: 3.6rem; } section { padding: .8rem; } }
  `,
})
export class CoachGame implements OnInit {
  readonly session = input.required<AngularSession>();
  readonly finished = output<SessionResult>();

  protected readonly motion = inject(MotionService);
  protected readonly question = signal<Question | null>(null);
  private readonly solved = signal(0);
  private round = 0;
  private result = emptyResult('coach');
  protected readonly share = computed(() => this.solved() / this.session().config.rounds);

  ngOnInit(): void {
    this.next();
  }

  protected onTried(q: Question, a: BoardAnswer): void {
    const s = this.session();
    s.answer(q, a.correct, a.firstTry);
    s.sfx(a.correct ? 'correct' : 'wrong');
    if (a.firstTry) {
      this.result.answered++;
      if (a.correct) this.result.correct++;
    }
  }

  protected onAnswered(): void {
    const s = this.session();
    this.solved.update((n) => n + 1);
    if (this.round < s.config.rounds) {
      s.sfx('pass');
      this.next();
      return;
    }
    s.sfx('goal');
    s.bus.emit('goal');
    this.question.set(null);
    this.finished.emit({ ...this.result, goals: 1, completed: true, won: true });
  }

  private next(): void {
    const s = this.session();
    this.round++;
    const q = s.nextAny();
    s.bus.emit('hud', { round: [this.round, s.config.rounds] });
    this.question.set(q);
    s.say(q.question);
  }
}
