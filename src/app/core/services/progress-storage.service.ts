import { Injectable } from '@angular/core';
import type { SaveData } from '../models/progress';
import { newSave, parseSave } from './save-data';

export const STORAGE_KEY = 'footballer-ashot.save';
export const BACKUP_KEY = 'footballer-ashot.backup';

export interface LoadResult { data: SaveData; status: 'new' | 'loaded' | 'recovered' }

/** The only place that touches LocalStorage. Progress stays in this browser. */
@Injectable({ providedIn: 'root' })
export class ProgressStorageService {
  load(): LoadResult {
    const raw = this.read();
    if (raw === null) return { data: newSave(), status: 'new' };
    const data = this.parse(raw);
    if (data) return { data, status: 'loaded' };
    // Keep the unreadable text aside instead of silently overwriting it.
    this.write(BACKUP_KEY, raw);
    return { data: newSave(), status: 'recovered' };
  }

  save(data: SaveData): boolean {
    return this.write(STORAGE_KEY, JSON.stringify(data));
  }

  export(data: SaveData): string {
    return JSON.stringify({ app: 'footballer-ashot', exportedAt: new Date().toISOString(), save: data }, null, 2);
  }

  import(text: string): SaveData | null {
    try {
      const raw = JSON.parse(text) as { app?: unknown; save?: unknown };
      return raw && raw.app === 'footballer-ashot' ? parseSave(raw.save) : null;
    } catch {
      return null;
    }
  }

  private parse(raw: string): SaveData | null {
    try {
      return parseSave(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  private read(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private write(key: string, value: string): boolean {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}
