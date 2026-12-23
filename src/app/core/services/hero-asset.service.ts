import { Injectable, signal } from '@angular/core';
import { parseHeroPack, type HeroPack } from '../../../game/art/hero-pack';

const DB = 'footballer-ashot';
const STORE = 'hero';
const KEY = 'pack';

/**
 * Finds the personalised hero. A pack imported by a parent (kept in this browser only) wins over the
 * published one. If neither can be loaded, the game draws its own Ashot, number 20.
 */
@Injectable({ providedIn: 'root' })
export class HeroAssetService {
  readonly pack = signal<HeroPack | null>(null);
  readonly source = signal<'drawn' | 'bundled' | 'imported'>('drawn');
  /** False until it is known which hero to show, so the menu does not swap pictures. */
  readonly settled = signal(false);
  readonly ready: Promise<void> = this.load().finally(() => this.settled.set(true));

  async import(file: Blob): Promise<boolean> {
    if (file.size > 12_000_000) return false;
    try {
      const pack = await parseHeroPack(JSON.parse(await file.text()));
      if (!pack) return false;
      this.pack.set(pack);
      this.source.set('imported');
      await this.db('readwrite', (s) => s.put(pack.raw, KEY));
      return true;
    } catch {
      return false;
    }
  }

  async remove(): Promise<void> {
    await this.db('readwrite', (s) => s.delete(KEY)).catch(() => undefined);
    this.pack.set(null);
    this.source.set('drawn');
    await this.loadBundled();
  }

  private async load(): Promise<void> {
    try {
      const pack = await parseHeroPack(await this.db('readonly', (s) => s.get(KEY)));
      if (pack) {
        this.pack.set(pack);
        this.source.set('imported');
        return;
      }
    } catch {
      // Private windows may have no IndexedDB; carry on with the bundled or drawn hero.
    }
    await this.loadBundled();
  }

  private async loadBundled(): Promise<void> {
    try {
      const r = await fetch('assets/hero/ashot.heropack.json');
      const pack = r.ok ? await parseHeroPack(await r.json()) : null;
      if (pack) {
        this.pack.set(pack);
        this.source.set('bundled');
      }
    } catch {
      // The drawn hero is already the fallback.
    }
  }

  private db<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const req = run(open.result.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        req.transaction!.oncomplete = () => open.result.close();
      };
    });
  }
}
