import { ChangeDetectionStrategy, Component, ElementRef, inject, output, signal } from '@angular/core';
import { TPipe } from '../../shared/pipes/t.pipe';

const RADIUS = 52;

/** A stick for the thumb. It reports a direction with a length of at most 1. */
@Component({
  selector: 'app-joystick',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="base" data-testid="joystick" role="img" [attr.aria-label]="'control.joystick' | t"
      (pointerdown)="down($event)" (pointermove)="track($event)" (pointerup)="up($event)" (pointercancel)="up($event)" (lostpointercapture)="up($event)">
      <i class="knob" [style.translate]="knob().x + 'px ' + knob().y + 'px'"></i>
    </div>
  `,
  styles: `
    .base { position: relative; width: 9.2rem; height: 9.2rem; border-radius: 50%; background: radial-gradient(rgb(255 255 255 / .16), rgb(13 31 79 / .5)); border: 4px solid rgb(255 255 255 / .6); touch-action: none; user-select: none; }
    .knob { position: absolute; inset: 50% auto auto 50%; width: 4.3rem; height: 4.3rem; margin: -2.15rem; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, #c9dcff 60%, #6fa3e6); box-shadow: 0 5px 10px rgb(6 14 40 / .5); pointer-events: none; }
  `,
})
export class Joystick {
  readonly moved = output<{ x: number; y: number }>();
  protected readonly knob = signal({ x: 0, y: 0 });
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private pointer: number | null = null;

  protected down(e: PointerEvent): void {
    e.preventDefault();
    this.pointer = e.pointerId;
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone; the stick still follows the moves it gets.
    }
    this.track(e);
  }

  protected track(e: PointerEvent): void {
    if (e.pointerId !== this.pointer) return;
    const r = this.host.nativeElement.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2);
    let y = e.clientY - (r.top + r.height / 2);
    const l = Math.hypot(x, y);
    if (l > RADIUS) {
      x *= RADIUS / l;
      y *= RADIUS / l;
    }
    this.knob.set({ x, y });
    this.moved.emit({ x: x / RADIUS, y: y / RADIUS });
  }

  protected up(e: PointerEvent): void {
    if (e.pointerId !== this.pointer) return;
    this.pointer = null;
    this.knob.set({ x: 0, y: 0 });
    this.moved.emit({ x: 0, y: 0 });
  }
}
