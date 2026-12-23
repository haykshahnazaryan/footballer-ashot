import { TestBed } from '@angular/core/testing';
import { FILES } from '../../../testing/questions';
import { ACHIEVEMENTS } from '../constants/achievements';
import { REWARDS } from '../constants/rewards';
import { ALL_MISSIONS, TOURNAMENTS, WORLDS } from '../constants/worlds';
import { emptyResult, type SessionConfig, type SessionResult } from '../models/game';
import { translate, vocative } from '../i18n/translate';
import type { SaveData } from '../models/progress';
import { adapt, newAdaptive, pickDifficulty } from './adaptive';
import { careerLevel, isMissionOpen, nextMission, unlockedWorlds } from './career-rules';
import { GameStateService } from './game-state.service';
import { BACKUP_KEY, ProgressStorageService, STORAGE_KEY } from './progress-storage.service';
import { answerReward, sessionReward, sessionStars } from './reward-engine';
import { newSave, parseSave } from './save-data';
import { buildSession, rivalDifficulty, roundName } from './session-builder';

const done = (n: number): SaveData['missions'] => Object.fromEntries(ALL_MISSIONS.slice(0, n).map((m) => [m.id, { stars: 1, plays: 1, completedAt: '' }]));
const result = (r: Partial<SessionResult>): SessionResult => ({ ...emptyResult('math-penalty'), completed: true, ...r });

describe('rewards', () => {
  it('pays 10 XP and 5 coins for a right answer, more when harder, half on a second try', () => {
    expect(answerReward('easy', true)).toEqual({ xp: 10, coins: 5 });
    expect(answerReward('hard', true)).toEqual({ xp: 20, coins: 10 });
    expect(answerReward('easy', false)).toEqual({ xp: 5, coins: 3 });
  });

  it('adds training, first completion and championship', () => {
    const r = result({ correct: 5, answered: 5 });
    expect(sessionReward(r, false, false).coins).toBe(REWARDS.training.coins);
    expect(sessionReward(r, true, false).coins).toBe(REWARDS.training.coins + REWARDS.mission.coins);
    expect(sessionReward(result({ mode: 'match', won: true }), true, true).coins).toBe(40 + 50 + 100);
    expect(sessionReward({ ...r, completed: false }, true, true)).toEqual({ xp: 0, coins: 0 });
  });

  it('gives stars for learning in trainings and for football in matches', () => {
    expect(sessionStars(result({ correct: 5, answered: 5 }))).toBe(3);
    expect(sessionStars(result({ correct: 3, answered: 5 }))).toBe(2);
    expect(sessionStars(result({ correct: 0, answered: 5 }))).toBe(1);
    expect(sessionStars(result({ mode: 'match', won: true, goals: 3, conceded: 2 }))).toBe(2);
    expect(sessionStars(result({ mode: 'match', won: true, goals: 1, conceded: 0 }))).toBe(3);
    expect(sessionStars(result({ mode: 'match', won: false, goals: 0, conceded: 1 }))).toBe(1);
  });
});

describe('career', () => {
  it('needs both experience and missions for a new level', () => {
    expect(careerLevel({ xp: 0, missions: {} })).toBe(1);
    expect(careerLevel({ xp: 5000, missions: {} })).toBe(1);
    expect(careerLevel({ xp: 0, missions: done(20) })).toBe(1);
    expect(careerLevel({ xp: 200, missions: done(3) })).toBe(2);
    expect(careerLevel({ xp: 99999, missions: done(ALL_MISSIONS.length) })).toBe(8);
  });

  it('opens the next world when at most one mission is missing', () => {
    expect(unlockedWorlds({ missions: {} })).toEqual(['academy']);
    expect(unlockedWorlds({ missions: done(3) })).toEqual(['academy']);
    expect(unlockedWorlds({ missions: done(4) })).toEqual(['academy', 'yerevan']);
    expect(unlockedWorlds({ missions: done(ALL_MISSIONS.length) })).toHaveLength(WORLDS.length);
  });

  it('opens missions one after another and all cities together', () => {
    const s = newSave();
    expect(nextMission(s)?.id).toBe('academy-basics');
    expect(isMissionOpen(s, WORLDS[0], WORLDS[0].missions[1])).toBe(false);
    const travel = { ...s, missions: done(11), unlockedWorlds: ['academy', 'yerevan', 'armenia'] };
    expect(WORLDS[2].missions.filter((m) => m.city).every((m) => isMissionOpen(travel, WORLDS[2], m))).toBe(true);
    expect(isMissionOpen(travel, WORLDS[2], WORLDS[2].missions.at(-1)!)).toBe(false);
  });

  it('can be finished from the first mission to the last with normal rewards', () => {
    TestBed.configureTestingModule({});
    localStorage.clear();
    const state = TestBed.inject(GameStateService);
    for (let guard = 0; guard < 120 && !state.data().trophies.includes('cup-legend'); guard++) {
      const m = state.nextMission();
      expect(m, `stuck at level ${state.level()} with ${state.data().xp} XP after ${state.missionsDone()} missions`).not.toBeNull();
      const c = buildSession('mission', m!.id, state.data())!;
      expect(c, m!.id).not.toBeNull();
      const match = c.mode === 'match' || c.mode === 'shootout';
      // An average child: four of five answers right on the first try.
      const q = FILES.general.find((x) => x.difficulty === c.difficulty)!;
      if (!match && c.mode !== 'academy' && c.mode !== 'memory') for (let i = 0; i < c.rounds; i++) state.answer(q, i % 5 !== 0, true);
      if (c.mode === 'memory') for (let i = 0; i < c.rounds; i++) state.memoryRound(c.difficulty);
      for (let i = 0; i < 3; i++) state.goal();
      state.finishSession(c, result({ mode: c.mode, won: true, goals: 3, conceded: 1, answered: match ? 0 : c.rounds, correct: match ? 0 : c.rounds - 1 }));
    }
    expect(state.data().trophies).toEqual(TOURNAMENTS.map((t) => t.id));
    expect(state.level()).toBe(8);
    expect(state.data().cities).toHaveLength(9);
    expect(state.missionsDone()).toBe(ALL_MISSIONS.length);
  });
});

describe('adaptive difficulty', () => {
  it('rises after four right answers and falls after two wrong ones', () => {
    let a = newAdaptive();
    for (let i = 0; i < 4; i++) a = adapt(a, true);
    expect(a.level).toBe(1);
    a = adapt(adapt(a, false), false);
    expect(a.level).toBe(0);
    expect(adapt(a, false).level).toBe(0);
  });

  it('offers easier questions to a struggling child, harder ones to a strong one', () => {
    expect(pickDifficulty('auto', 'medium', undefined)).toBe('medium');
    expect(pickDifficulty('auto', 'medium', { level: 0, right: 0, wrong: 2 })).toBe('easy');
    expect(pickDifficulty('auto', 'easy', { level: 2, right: 1, wrong: 0 })).toBe('medium');
    expect(pickDifficulty('hard', 'easy', { level: 0, right: 0, wrong: 5 })).toBe('hard');
  });

  it('makes rivals one step gentler by default', () => {
    expect(rivalDifficulty('hard', 'easy')).toBe('medium');
    expect(rivalDifficulty('easy', 'easy')).toBe('easy');
    expect(rivalDifficulty('medium', 'hard')).toBe('hard');
  });
});

describe('sessions', () => {
  it('refuses locked and unknown addresses', () => {
    const s = newSave();
    expect(buildSession('mission', 'legend-cup', s)).toBeNull();
    expect(buildSession('cup', 'cup-world', s)).toBeNull();
    expect(buildSession('mission', 'nope', s)).toBeNull();
    expect(buildSession('mode', 'nope', s)).toBeNull();
    expect(buildSession('mission', 'academy-basics', s)?.mode).toBe('academy');
    expect(buildSession('city', 'garni', s)).toMatchObject({ mode: 'armenia', city: 'garni' });
  });

  it('continues a cup in the saved round', () => {
    const s = { ...newSave(), tournaments: { 'cup-academy': 1 } };
    expect(buildSession('cup', 'cup-academy', s)).toMatchObject({ tournamentRound: 1, opponent: { id: 'swallows' }, missionId: 'academy-cup' });
    expect(roundName(1, 2)).toBe('cup.round.final');
  });
});

describe('GameStateService', () => {
  let state: GameStateService;
  const cup: SessionConfig = { mode: 'match', title: '', stadium: 'academy', difficulty: 'easy', rounds: 2, tournamentId: 'cup-academy', tournamentRound: 0, missionId: 'academy-cup' };
  const q = FILES.mathematics[0];

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    state = TestBed.inject(GameStateService);
  });

  it('never takes rewards away for a wrong answer and counts the first try only', () => {
    state.answer(q, true, true);
    const { xp, coins } = state.data();
    state.answer(q, false, true);
    state.answer(q, true, false);
    expect(state.data().coins).toBeGreaterThan(coins);
    expect(state.data().xp).toBeGreaterThan(xp);
    expect(state.data().counters).toMatchObject({ answered: 2, correct: 1 });
    expect(state.data().missed[q.id]).toBe(1);
  });

  it('unlocks achievements once and queues them', () => {
    state.goal();
    state.goal();
    expect(state.unlockedQueue()).toEqual(['first-goal']);
    expect(Object.keys(state.data().achievements)).toEqual(['first-goal']);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });

  it('moves through a cup, lifts the trophy and unlocks the golden kit', () => {
    const first = state.finishSession(cup, result({ mode: 'match', won: true, goals: 2 }));
    expect(first).toMatchObject({ cupAdvanced: true, trophy: null });
    expect(state.data().tournaments['cup-academy']).toBe(1);
    const final = state.finishSession({ ...cup, tournamentRound: 1 }, result({ mode: 'match', won: true, goals: 1 }));
    expect(final.trophy).toBe('cup-academy');
    expect(state.data().owned).toContain('kit-champion');
    expect(state.data().missions['academy-cup'].stars).toBe(3);
  });

  it('starts the cup again after a lost match but keeps everything earned', () => {
    state.finishSession(cup, result({ mode: 'match', won: true, goals: 2 }));
    const coins = state.data().coins;
    state.finishSession({ ...cup, tournamentRound: 1 }, result({ mode: 'match', won: false, conceded: 1 }));
    expect(state.data().tournaments['cup-academy']).toBe(0);
    expect(state.data().coins).toBeGreaterThan(coins);
  });

  it('sells items for coins only when the level allows it', () => {
    expect(state.buy('kit-away')).toBe(false);
    state.earn({ xp: 0, coins: 100 });
    expect(state.canBuy('kit-training')).toBe('level');
    expect(state.canBuy('kit-champion')).toBe('trophy');
    expect(state.buy('kit-away')).toBe(true);
    expect(state.data()).toMatchObject({ coins: 40, equipped: { kit: 'kit-away' } });
  });

  it('resets progress but keeps the parent settings', () => {
    state.updateSettings({ playLimit: 30 });
    state.goal();
    state.reset();
    expect(state.data()).toMatchObject({ xp: 0, coins: 0, settings: { playLimit: 30 } });
  });
});

describe('saved progress', () => {
  let storage: ProgressStorageService;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    storage = TestBed.inject(ProgressStorageService);
  });

  it('survives a round trip through LocalStorage and through a file', () => {
    const s: SaveData = { ...newSave(), xp: 320, coins: 77, missions: done(4), stars: 4, unlockedWorlds: ['academy', 'yerevan'] };
    expect(storage.save(s)).toBe(true);
    expect(storage.load()).toEqual({ data: s, status: 'loaded' });
    expect(storage.import(storage.export(s))).toEqual(s);
  });

  it('recovers from broken data and keeps a copy of it', () => {
    localStorage.setItem(STORAGE_KEY, '{broken');
    expect(storage.load().status).toBe('recovered');
    expect(localStorage.getItem(BACKUP_KEY)).toBe('{broken');
  });

  it('rejects foreign files and data from a newer version', () => {
    expect(storage.import('[]')).toBeNull();
    expect(storage.import('{"app":"other","save":{}}')).toBeNull();
    expect(parseSave({ version: 99 })).toBeNull();
    expect(parseSave(null)).toBeNull();
  });

  it('cleans impossible values instead of trusting them', () => {
    const s = parseSave({
      version: 2, xp: -5, coins: 'many', trophies: ['cup-academy', 'fake'], missions: { 'academy-basics': { stars: 9, plays: 1 }, fake: { stars: 3 } },
      owned: ['kit-away', 'fake'], equipped: { kit: 'kit-training', ball: 'kit-away' }, performance: { mathematics: { easy: { answered: 3, correct: 50 } } },
      profile: { firstName: '', number: 10 }, settings: { music: 7, difficulty: 'impossible' }, history: 'no',
    })!;
    expect(s).toMatchObject({ xp: 0, coins: 0, trophies: ['cup-academy'], stars: 3, equipped: { kit: 'kit-home', ball: 'ball-classic' }, profile: { firstName: 'Աշոտ', number: 20 }, settings: { music: 1, difficulty: 'auto' }, history: [] });
    expect(Object.keys(s.missions)).toEqual(['academy-basics']);
    expect(s.performance.mathematics?.easy).toEqual({ answered: 3, correct: 3 });
  });

  it('lifts the first layout to the current one', () => {
    expect(parseSave({ version: 1, playerName: 'Արամ', outfit: 'kit-home', coins: 12 })).toMatchObject({ version: 2, coins: 12, profile: { firstName: 'Արամ', number: 20 }, equipped: { kit: 'kit-home' } });
  });
});

describe('Armenian texts', () => {
  it('puts the stress mark on the last vowel when calling a name', () => {
    expect(vocative('Աշոտ')).toBe('Աշո՛տ');
    expect(vocative('Անի')).toBe('Անի՛');
    expect(vocative('Սամվել')).toBe('Սամվե՛լ');
    expect(vocative('Տիրուհի')).toBe('Տիրուհի՛');
    expect(vocative('Հարություն')).toBe('Հարությու՛ն');
  });

  it('fills placeholders', () => {
    expect(translate('play.round', { i: 2, n: 5 })).toBe('2 / 5');
  });
});
