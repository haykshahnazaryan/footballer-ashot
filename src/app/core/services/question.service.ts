import { Injectable, inject } from '@angular/core';
import { CATEGORIES, type Category, type Difficulty, type Question } from '../models/question';
import { pickDifficulty } from './adaptive';
import { GameStateService } from './game-state.service';
import { QuestionPicker } from './question-engine';

/** Loads each question file once, when a session first needs it. */
@Injectable({ providedIn: 'root' })
export class QuestionService {
  private readonly state = inject(GameStateService);
  private readonly cache = new Map<Category, Promise<Question[]>>();

  load(categories: readonly Category[] = CATEGORIES): Promise<Question[]> {
    return Promise.all(categories.map((c) => this.file(c))).then((l) => l.flat());
  }

  async picker(categories?: readonly Category[]): Promise<QuestionPicker> {
    const bank = await this.load(categories?.length ? categories : CATEGORIES);
    const recent = new Set(this.state.data().history.slice(-60).filter((h) => h.ok).map((h) => h.id));
    return new QuestionPicker(bank, recent);
  }

  difficultyFor(category: Category, mission: Difficulty): Difficulty {
    const s = this.state.data();
    return pickDifficulty(s.settings.difficulty, mission, s.adaptive[category]);
  }

  private file(c: Category): Promise<Question[]> {
    let p = this.cache.get(c);
    if (!p) {
      p = fetch(`assets/questions/${c}.json`).then((r) => {
        if (!r.ok) throw new Error(`questions/${c}: ${r.status}`);
        return r.json() as Promise<Question[]>;
      });
      p.catch(() => this.cache.delete(c));
      this.cache.set(c, p);
    }
    return p;
  }
}
