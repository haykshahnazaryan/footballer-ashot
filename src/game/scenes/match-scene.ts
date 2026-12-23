import * as Phaser from 'phaser';
import type { ChoiceQuestion } from '../../app/core/models/question';
import { HERO, PITCH } from '../systems/match-engine';
import { PitchScene, sy } from './pitch-scene';

interface BonusRing { x: number; y: number; index: number; g: Phaser.GameObjects.Graphics; label: Phaser.GameObjects.Text }

const FIRST_BONUS = 13;
const NEXT_BONUS = 22;
const BONUS_TIME = 24;

/** A small-sided match. Answer rings on the grass give a super shot; the football decides the score. */
export class MatchScene extends PitchScene {
  private rings: BonusRing[] = [];
  private bonus: ChoiceQuestion | null = null;
  private bonusIn = FIRST_BONUS;
  private bonusLeft = 0;
  private lastSecond = -1;
  private lastScorer = HERO;

  constructor() {
    super('match');
  }

  create(): void {
    this.rings = [];
    this.bonus = null;
    this.bonusIn = FIRST_BONUS;
    this.lastSecond = -1;
    const c = this.session.config;
    this.buildPitch({ teamSize: c.teamSize ?? 1, difficulty: this.session.aiDifficulty, halfSeconds: c.halfSeconds ?? 60, goldenGoal: !!c.tournamentId });
    this.ready(
      { joystick: true, buttons: (c.teamSize ?? 1) > 1 ? ['shoot', 'pass', 'sprint'] : ['shoot', 'sprint'] },
      { score: [0, 0], rivals: c.opponent?.name ?? '', seconds: Math.ceil(this.engine.timeLeft) },
    );
    this.session.sfx('whistle');
    this.toast(this.session.t('match.how'));
    this.listen(
      this.session.bus.on('halftime:done', ({ boost }) => {
        this.engine.resume(boost);
        this.session.sfx('whistle');
        this.toast(this.session.t(boost ? 'match.boost' : 'match.secondHalf'), boost ? 'good' : 'info');
      }),
    );
  }

  override update(_: number, ms: number): void {
    const events = this.play(ms);
    for (const e of events) {
      if (e.type === 'goal') this.onGoal(e.team, e.scorer);
      else if (e.type === 'halftime') {
        this.clearBonus();
        this.session.sfx('whistle');
        this.session.bus.emit('halftime');
      } else if (e.type === 'golden') {
        this.toast(this.session.t('match.golden'), 'info');
        this.session.sfx('whistle');
      } else if (e.type === 'save') {
        this.toast(this.session.t(e.team ? 'match.saved' : 'match.ourSave'), e.team ? 'try' : 'good');
      } else if (e.type === 'fulltime') this.onFullTime();
    }
    const s = Math.max(0, Math.ceil(this.engine.timeLeft));
    if (s !== this.lastSecond) {
      this.lastSecond = s;
      this.hud({ seconds: this.engine.half === 3 ? null : s });
    }
    if (!this.engine.over) this.updateBonus(Math.min(ms / 1000, 0.05));
  }

  private onGoal(team: 0 | 1, scorer: number): void {
    this.lastScorer = scorer;
    this.clearBonus();
    this.hud({ score: [this.engine.score[0], this.engine.score[1]] });
    this.result.goals = this.engine.score[0];
    this.result.conceded = this.engine.score[1];
    if (team === 1) {
      this.session.sfx('whistle');
      this.toast(this.session.t('match.conceded'), 'try');
      return;
    }
    const byHero = scorer === HERO;
    if (byHero) this.session.bus.emit('goal');
    this.session.sfx('goal');
    this.celebrate(PITCH.w - 40, sy(PITCH.h / 2) - 80, true);
    this.celebrate(this.views[HERO].x, this.views[HERO].y - 90);
    this.shake();
    for (const p of this.engine.players) if (p.team === 0 && p.role === 'field') this.views[p.id].act('celebrate', 2200);
    const text = this.session.t(byHero ? 'say.goal' : 'match.teamGoal');
    this.toast(text, 'good');
    this.session.say(text);
  }

  private onFullTime(): void {
    this.clearBonus();
    this.session.sfx('whistle');
    const won = this.engine.score[0] > this.engine.score[1];
    if (won) {
      for (const p of this.engine.players) if (p.team === 0 && p.role === 'field') this.views[p.id].act(p.id === HERO ? 'victory' : 'celebrate', 6000);
      this.celebrate(this.views[HERO].x, this.views[HERO].y - 100, true);
    }
    this.result.goals = this.engine.score[0];
    this.result.conceded = this.engine.score[1];
    this.time.delayedCall(this.lastScorer === HERO ? 1700 : 1300, () => this.finish(won));
  }

  // Bonus questions ------------------------------------------------------

  private updateBonus(dt: number): void {
    if (this.engine.freeze > 0) return;
    if (!this.bonus) {
      this.bonusIn -= dt;
      if (this.bonusIn <= 0 && !this.engine.superShot) this.openBonus();
      return;
    }
    this.bonusLeft -= dt;
    if (this.bonusLeft <= 0) {
      this.clearBonus();
      return;
    }
    const h = this.engine.hero;
    const hit = this.rings.find((r) => Math.hypot(r.x - h.x, r.y - h.y) < 52);
    if (hit) this.enter(hit);
  }

  private openBonus(): void {
    const q = this.session.nextChoice(12);
    this.bonus = q;
    this.bonusLeft = BONUS_TIME;
    this.session.bus.emit('question', q);
    const h = this.engine.hero;
    const x0 = Phaser.Math.Clamp(h.x + (h.x < PITCH.w / 2 ? 230 : -230), 260, PITCH.w - 260);
    q.options.forEach((o, index) => {
      const x = x0 + (index % 2 ? 90 : -90);
      const y = 110 + ((PITCH.h - 220) / Math.max(1, q.options.length - 1)) * index;
      const g = this.add.graphics().setDepth(-850);
      g.fillStyle(0xffe27a, 0.35).fillEllipse(x, sy(y), 128, 62).lineStyle(6, 0xffe27a).strokeEllipse(x, sy(y), 128, 62);
      const label = this.fitLabel(x, sy(y) - 4, o, 170, 60, 34, '#ffffff').setDepth(-840);
      if (!this.session.reducedMotion) this.tweens.add({ targets: [g, label], alpha: 0.75, duration: 600, yoyo: true, repeat: -1 });
      this.rings.push({ x, y, index, g, label });
    });
  }

  private enter(r: BonusRing): void {
    const q = this.bonus!;
    const correct = r.index === q.correctAnswerIndex;
    this.result.answered++;
    if (correct) this.result.correct++;
    this.session.answer(q, correct, true);
    this.clearBonus();
    if (correct) {
      this.engine.superShot = true;
      this.engine.stamina = 1;
      this.session.sfx('correct');
      this.sparkle(r.x, sy(r.y) - 40, 0xff8b1f, 24);
      this.toast(this.session.t('match.super'), 'good');
    } else {
      this.session.sfx('wrong');
      this.toast(q.explanation, 'info');
    }
  }

  private clearBonus(): void {
    for (const r of this.rings) {
      this.tweens.killTweensOf([r.g, r.label]);
      r.g.destroy();
      r.label.destroy();
    }
    this.rings = [];
    this.bonusIn = NEXT_BONUS;
    if (this.bonus) this.session.bus.emit('question', null);
    this.bonus = null;
  }
}
