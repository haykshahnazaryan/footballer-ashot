import { Injectable, computed, inject, signal } from '@angular/core';
import { ACHIEVEMENTS } from '../constants/achievements';
import { ITEM_BY_ID } from '../constants/items';
import { REWARDS, type Reward } from '../constants/rewards';
import { MISSION_BY_ID, TOURNAMENT_BY_ID } from '../constants/worlds';
import type { SessionConfig, SessionResult } from '../models/game';
import type { Difficulty, Question } from '../models/question';
import type { SaveData, Settings } from '../models/progress';
import { adapt, newAdaptive } from './adaptive';
import { careerLevel, careerProgress, completedMissions, nextMission, unlockedWorlds } from './career-rules';
import { ProgressStorageService } from './progress-storage.service';
import { answerReward, sessionReward, sessionStars } from './reward-engine';
import { HISTORY_LIMIT, newSave } from './save-data';

export interface SessionSummary {
  result: SessionResult;
  stars: number;
  reward: Reward;
  levelUp: number | null;
  newWorld: string | null;
  trophy: string | null;
  cupAdvanced: boolean;
  achievements: string[];
}

/** Single source of truth for progress. Every change is saved at once. */
@Injectable({ providedIn: 'root' })
export class GameStateService {
  private readonly storage = inject(ProgressStorageService);
  private readonly loaded = this.storage.load();
  private readonly state = signal<SaveData>(this.loaded.data);

  readonly data = this.state.asReadonly();
  readonly recovered = this.loaded.status === 'recovered';
  readonly storageOk = signal(true);
  readonly settings = computed(() => this.state().settings);
  readonly level = computed(() => careerLevel(this.state()));
  readonly career = computed(() => careerProgress(this.state()));
  readonly missionsDone = computed(() => completedMissions(this.state()));
  readonly hasProgress = computed(() => this.state().counters.sessions > 0 || this.missionsDone() > 0);
  readonly nextMission = computed(() => nextMission(this.state()));
  /** Freshly unlocked achievements, waiting to be shown. */
  readonly unlockedQueue = signal<string[]>([]);

  update(change: (s: SaveData) => SaveData): void {
    const next = this.withAchievements(change(this.state()));
    this.state.set(next);
    this.storageOk.set(this.storage.save(next));
  }

  updateSettings(patch: Partial<Settings>): void {
    this.update((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }

  earn(reward: Reward): void {
    this.update((s) => this.pay(s, reward));
  }

  goal(): void {
    this.update((s) => this.pay({ ...s, counters: { ...s.counters, goals: s.counters.goals + 1 } }, REWARDS.goal));
  }

  saveMade(): void {
    this.update((s) => this.pay({ ...s, counters: { ...s.counters, saves: s.counters.saves + 1 } }, REWARDS.save));
  }

  coin(): void {
    this.earn(REWARDS.coinPickup);
  }

  memoryRound(difficulty: Difficulty): void {
    this.update((s) => this.pay({ ...s, counters: { ...s.counters, memoryRounds: s.counters.memoryRounds + 1 } }, answerReward(difficulty, true)));
  }

  /** Learning statistics count the first try only, so a repeat never hides a gap. */
  answer(q: Question, correct: boolean, firstTry: boolean): Reward {
    const reward = correct ? answerReward(q.difficulty, firstTry) : { xp: 0, coins: 0 };
    this.update((s) => {
      let next = this.pay(s, reward);
      if (firstTry) {
        const old = s.performance[q.category]?.[q.difficulty] ?? { answered: 0, correct: 0 };
        const missed = { ...s.missed };
        if (!correct) missed[q.id] = (missed[q.id] ?? 0) + 1;
        else if (missed[q.id]) {
          missed[q.id]--;
          if (!missed[q.id]) delete missed[q.id];
        }
        next = {
          ...next,
          missed,
          history: [...s.history, { id: q.id, ok: correct, at: Date.now() }].slice(-HISTORY_LIMIT),
          performance: { ...s.performance, [q.category]: { ...s.performance[q.category], [q.difficulty]: { answered: old.answered + 1, correct: old.correct + (correct ? 1 : 0) } } },
          adaptive: { ...s.adaptive, [q.category]: adapt(s.adaptive[q.category] ?? newAdaptive(), correct) },
          counters: { ...next.counters, answered: s.counters.answered + 1, correct: s.counters.correct + (correct ? 1 : 0) },
        };
      }
      return next;
    });
    return reward;
  }

  finishSession(config: SessionConfig, result: SessionResult): SessionSummary {
    const before = this.state();
    const levelBefore = this.level();
    const queueBefore = this.unlockedQueue().length;
    const cup = config.tournamentId ? TOURNAMENT_BY_ID.get(config.tournamentId) : undefined;
    const isMatch = result.mode === 'match' || result.mode === 'shootout';
    const cupRound = config.tournamentRound ?? 0;
    const cupAdvanced = !!cup && result.completed && result.won;
    const champion = cupAdvanced && cupRound + 1 >= cup.opponents.length;
    const missionId = config.missionId && MISSION_BY_ID.has(config.missionId) ? config.missionId : undefined;
    // A lost match can be replayed at once; the mission counts when it is won. A cup counts when it is lifted.
    const missionDone = !!missionId && result.completed && (cup ? champion : !isMatch || result.won);
    const firstCompletion = missionDone && !before.missions[missionId!];
    const stars = sessionStars(result);
    const reward = sessionReward(result, firstCompletion, champion && !before.trophies.includes(cup!.id));

    this.update((s) => {
      const next = this.pay(s, reward);
      const counters = { ...next.counters, sessions: s.counters.sessions + (result.completed ? 1 : 0), passes: s.counters.passes + result.passes };
      if (isMatch && result.completed) {
        counters.matchesPlayed++;
        counters.matchesWon += result.won ? 1 : 0;
        counters.winStreak = result.won ? counters.winStreak + 1 : 0;
      }
      const missions = { ...s.missions };
      if (missionDone) {
        const old = missions[missionId!];
        missions[missionId!] = { stars: Math.max(old?.stars ?? 0, stars), plays: (old?.plays ?? 0) + 1, completedAt: old?.completedAt ?? new Date().toISOString() };
      }
      const tournaments = { ...s.tournaments };
      if (cup && result.completed) tournaments[cup.id] = champion || !result.won ? 0 : cupRound + 1;
      const trophies = champion && !s.trophies.includes(cup.id) ? [...s.trophies, cup.id] : s.trophies;
      const owned = trophies.length && !s.owned.includes('kit-champion') ? [...s.owned, 'kit-champion'] : s.owned;
      const cities = config.city && result.completed && !s.cities.includes(config.city) ? [...s.cities, config.city] : s.cities;
      return {
        ...next, counters, missions, tournaments, trophies, owned, cities,
        stars: Object.values(missions).reduce((n, m) => n + m.stars, 0),
        unlockedWorlds: unlockedWorlds({ missions }),
      };
    });

    const after = this.state();
    return {
      result, stars, reward,
      levelUp: this.level() > levelBefore ? this.level() : null,
      newWorld: after.unlockedWorlds.find((w) => !before.unlockedWorlds.includes(w)) ?? null,
      trophy: champion ? cup.id : null,
      cupAdvanced,
      achievements: this.unlockedQueue().slice(queueBefore),
    };
  }

  canBuy(id: string): 'owned' | 'ok' | 'level' | 'coins' | 'trophy' {
    const s = this.state();
    const item = ITEM_BY_ID.get(id);
    if (!item || s.owned.includes(id)) return 'owned';
    if (item.trophyOnly) return 'trophy';
    if (this.level() < item.level) return 'level';
    return s.coins >= item.price ? 'ok' : 'coins';
  }

  buy(id: string): boolean {
    if (this.canBuy(id) !== 'ok') return false;
    const item = ITEM_BY_ID.get(id)!;
    this.update((s) => ({ ...s, coins: s.coins - item.price, owned: [...s.owned, id], equipped: { ...s.equipped, [item.slot]: id } }));
    return true;
  }

  equip(id: string): void {
    const item = ITEM_BY_ID.get(id);
    if (item && this.state().owned.includes(id)) this.update((s) => ({ ...s, equipped: { ...s.equipped, [item.slot]: id } }));
  }

  setProfile(firstName: string, lastName: string): void {
    this.update((s) => ({ ...s, profile: { ...s.profile, firstName: firstName.trim().slice(0, 24) || 'Աշոտ', lastName: lastName.trim().slice(0, 32) } }));
  }

  addPlayTime(seconds: number, today: string): void {
    this.update((s) => ({
      ...s,
      counters: { ...s.counters, playSeconds: s.counters.playSeconds + seconds },
      today: { date: today, seconds: (s.today.date === today ? s.today.seconds : 0) + seconds },
    }));
  }

  exportText(): string {
    return this.storage.export(this.state());
  }

  importText(text: string): boolean {
    const data = this.storage.import(text);
    if (data) this.update(() => data);
    return !!data;
  }

  /** Settings are the parent's choice, so a progress reset keeps them. */
  reset(): void {
    this.unlockedQueue.set([]);
    this.update((s) => ({ ...newSave(), profile: s.profile, settings: s.settings, today: s.today }));
  }

  shiftAchievement(): void {
    this.unlockedQueue.update((q) => q.slice(1));
  }

  private pay(s: SaveData, r: Reward): SaveData {
    return { ...s, xp: s.xp + r.xp, coins: s.coins + r.coins, counters: { ...s.counters, coinsEarned: s.counters.coinsEarned + r.coins } };
  }

  private withAchievements(s: SaveData): SaveData {
    const fresh = ACHIEVEMENTS.filter((a) => !s.achievements[a.id] && a.progress(s) >= a.goal).map((a) => a.id);
    if (!fresh.length) return s;
    this.unlockedQueue.update((q) => [...q, ...fresh]);
    const at = new Date().toISOString();
    return { ...s, achievements: { ...s.achievements, ...Object.fromEntries(fresh.map((id) => [id, at])) } };
  }
}
