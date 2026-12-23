import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { GameStateService } from '../services/game-state.service';
import { buildSession } from '../services/session-builder';

/** Only opens sessions the child has unlocked; everything else leads back to the map. */
export const playGuard: CanActivateFn = (route) => {
  const s = inject(GameStateService).data();
  return buildSession(route.paramMap.get('kind') ?? '', route.paramMap.get('id') ?? '', s) ? true : inject(Router).parseUrl('/map');
};
