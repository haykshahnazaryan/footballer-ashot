import { ChangeDetectionStrategy, Component, ElementRef, HostListener, type OnDestroy, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import type { RunningGame } from '../../../game/create-game';
import type { Explanation, GameButton, HudState, Tone } from '../../../game/events/game-bus';
import type { TranslationKey } from '../../core/i18n/translate';
import type { SessionConfig, SessionResult } from '../../core/models/game';
import type { Question } from '../../core/models/question';
import { AudioService } from '../../core/services/audio.service';
import { GameStateService, type SessionSummary } from '../../core/services/game-state.service';
import { HeroAssetService } from '../../core/services/hero-asset.service';
import { LocalizationService } from '../../core/services/localization.service';
import { MotionService } from '../../core/services/motion.service';
import { PlayTimeService } from '../../core/services/play-time.service';
import { QuestionService } from '../../core/services/question.service';
import { buildSession } from '../../core/services/session-builder';
import { VoiceService } from '../../core/services/voice.service';
import { Modal } from '../../shared/components/modal';
import { VolumeControls } from '../../shared/components/volume-controls';
import { TapSoundDirective } from '../../shared/directives/tap-sound.directive';
import { TPipe } from '../../shared/pipes/t.pipe';
import { CoachGame } from '../quiz/coach-game';
import { QuestionBoard, type BoardAnswer } from '../quiz/question-board';
import { AngularSession } from './angular-session';
import { Hud } from './hud';
import { Results } from './results';

const EMPTY_HUD: HudState = { score: null, rivals: '', seconds: null, round: null, collected: null, controls: { joystick: false, buttons: [] } };
type Phase = 'loading' | 'failed' | 'playing' | 'paused' | 'done' | 'enough';

/** Hosts one session: loads Phaser on demand, connects both worlds and shows everything that is not the pitch. */
@Component({
  selector: 'app-play',
  imports: [Hud, Results, Modal, QuestionBoard, CoachGame, VolumeControls, RouterLink, TPipe, TapSoundDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './play.html',
  styleUrl: './play.scss',
})
export class PlayPage implements OnDestroy {
  readonly kind = input.required<string>();
  readonly id = input.required<string>();

  protected readonly state = inject(GameStateService);
  protected readonly voice = inject(VoiceService);
  private readonly questions = inject(QuestionService);
  private readonly audio = inject(AudioService);
  private readonly l10n = inject(LocalizationService);
  private readonly heroAssets = inject(HeroAssetService);
  private readonly motion = inject(MotionService);
  private readonly time = inject(PlayTimeService);
  private readonly router = inject(Router);
  private readonly stage = viewChild.required<ElementRef<HTMLElement>>('stage');

  protected readonly phase = signal<Phase>('loading');
  protected readonly config = signal<SessionConfig | null>(null);
  protected readonly session = signal<AngularSession | null>(null);
  protected readonly hud = signal<HudState>(EMPTY_HUD);
  protected readonly question = signal<Question | null>(null);
  protected readonly toast = signal<{ text: string; tone: Tone; id: number } | null>(null);
  protected readonly explanation = signal<Explanation | null>(null);
  protected readonly halftime = signal<Question | null>(null);
  protected readonly summary = signal<SessionSummary | null>(null);
  protected readonly earned = signal(0);
  protected readonly touch = signal(isTouchDevice());
  protected readonly note = computed(() => {
    const c = this.config()?.city;
    return this.summary() && c ? this.l10n.t(`city.${c}.fact` as TranslationKey) : '';
  });
  protected readonly next = computed<string[] | null>(() => {
    const s = this.summary();
    if (!s) return null;
    if (s.cupAdvanced && !s.trophy) return ['/play', 'cup', this.config()!.tournamentId!];
    const isMatch = s.result.mode === 'match' || s.result.mode === 'shootout';
    if (isMatch && !s.result.won) return null;
    const m = this.state.nextMission();
    return this.kind() === 'mission' && m ? ['/play', 'mission', m.id] : null;
  });

  private game: RunningGame | null = null;
  private run = 0;
  private toastId = 0;
  private toastTimer: ReturnType<typeof setTimeout> | undefined;
  private coinsBefore = 0;

  constructor() {
    effect(() => {
      const kind = this.kind();
      const id = this.id();
      untracked(() => void this.start(kind, id));
    });
  }

  protected async start(kind = this.kind(), id = this.id()): Promise<void> {
    const run = ++this.run;
    this.stop();
    if (this.time.limitReached()) {
      this.phase.set('enough');
      return;
    }
    const config = buildSession(kind, id, this.state.data());
    if (!config) {
      void this.router.navigateByUrl('/map');
      return;
    }
    this.phase.set('loading');
    this.config.set(config);
    this.hud.set(EMPTY_HUD);
    this.question.set(null);
    this.toast.set(null);
    this.explanation.set(null);
    this.halftime.set(null);
    this.summary.set(null);
    this.coinsBefore = this.state.data().coins;
    try {
      const [picker, engine] = await Promise.all([
        this.questions.picker(config.categories),
        config.mode === 'coach' ? null : import('../../../game/create-game'),
        this.heroAssets.ready,
        loadFonts(),
      ]);
      if (run !== this.run) return;
      const session = new AngularSession(config, picker, {
        state: this.state, questions: this.questions, audio: this.audio, voice: this.voice, l10n: this.l10n, hero: this.heroAssets, reducedMotion: this.motion.reduced(),
      });
      this.connect(session);
      this.session.set(session);
      if (engine) this.game = engine.createGame(this.stage().nativeElement, session);
      else this.phase.set('playing');
      this.time.start();
    } catch (e) {
      console.error(e);
      if (run === this.run) this.phase.set('failed');
    }
  }

  private connect(s: AngularSession): void {
    const { bus } = s;
    bus.on('scene:ready', () => this.phase.set('playing'));
    bus.on('hud', (h) => this.hud.update((old) => ({ ...old, ...h })));
    bus.on('question', (q) => this.question.set(q));
    bus.on('toast', ({ text, tone }) => this.showToast(text, tone));
    bus.on('explain', (e) => {
      this.explanation.set(e);
      this.voice.say(e.text);
    });
    bus.on('halftime', () => this.halftime.set(s.nextAny()));
    bus.on('pause:request', () => (this.phase() === 'paused' ? this.resume() : this.pause()));
    bus.on('goal', () => this.state.goal());
    bus.on('save', () => this.state.saveMade());
    bus.on('coin', () => this.state.coin());
    bus.on('memory:round', () => this.state.memoryRound(s.config.difficulty));
    bus.on('finished', (r) => this.finish(r));
  }

  private showToast(text: string, tone: Tone): void {
    clearTimeout(this.toastTimer);
    this.toast.set({ text, tone, id: ++this.toastId });
    this.toastTimer = setTimeout(() => this.toast.set(null), Math.max(2200, 900 + text.length * 55));
  }

  protected finish(r: SessionResult): void {
    const config = this.config();
    if (!config || this.summary()) return;
    this.time.stop();
    const summary = this.state.finishSession(config, r);
    this.earned.set(this.state.data().coins - this.coinsBefore);
    this.question.set(null);
    // Let the celebration on the pitch play for a moment.
    setTimeout(() => {
      if (this.config() !== config) return;
      if (summary.trophy || r.won) this.audio.play('achievement');
      this.summary.set(summary);
      this.phase.set('done');
    }, config.mode === 'coach' ? 300 : 1100);
  }

  @HostListener('document:visibilitychange')
  protected onVisibility(): void {
    if (document.hidden) this.pause();
  }

  protected pause(): void {
    if (this.phase() !== 'playing' || this.halftime() || this.explanation()) return;
    this.phase.set('paused');
    this.session()?.bus.emit('game:pause', true);
  }

  protected resume(): void {
    if (this.phase() !== 'paused') return;
    this.phase.set('playing');
    this.session()?.bus.emit('game:pause', false);
  }

  protected closeExplanation(): void {
    this.explanation.set(null);
    this.session()?.bus.emit('explain:closed');
  }

  protected onHalftimeTried(q: Question, a: BoardAnswer): void {
    const s = this.session();
    s?.answer(q, a.correct, a.firstTry);
    s?.sfx(a.correct ? 'correct' : 'wrong');
  }

  protected closeHalftime(a: BoardAnswer): void {
    this.halftime.set(null);
    this.session()?.bus.emit('halftime:done', { boost: a.correct });
  }

  protected move(v: { x: number; y: number }): void {
    this.session()?.bus.emit('input:move', v);
  }
  protected button(b: { button: GameButton; down: boolean }): void {
    this.session()?.bus.emit('input:button', b);
  }
  protected read(): void {
    const q = this.question();
    if (q) this.voice.say(q.question);
  }

  protected go(link: string[]): void {
    // The same address means the next cup round, so the page stays and the session restarts.
    if (link[1] === this.kind() && link[2] === this.id()) void this.start();
    else void this.router.navigate(link);
  }

  ngOnDestroy(): void {
    this.run++;
    this.stop();
    clearTimeout(this.toastTimer);
    this.voice.stop();
  }

  private stop(): void {
    this.time.stop();
    this.game?.destroy();
    this.game = null;
    this.session()?.bus.clear();
    this.session.set(null);
  }
}

function isTouchDevice(): boolean {
  return typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);
}

/** Canvas text does not wait for web fonts by itself. */
async function loadFonts(): Promise<void> {
  if (!document.fonts?.load) return;
  await Promise.all([document.fonts.load('900 20px "Noto Sans Armenian"', 'Աշոտ'), document.fonts.load('900 20px "Noto Sans Armenian"', '20')]).catch(() => undefined);
}
