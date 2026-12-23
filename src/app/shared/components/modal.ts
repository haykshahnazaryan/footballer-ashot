import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, input, output, viewChild } from '@angular/core';

/** Native dialog: it traps focus and closes with Escape without extra code. */
@Component({
  selector: 'app-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #d class="panel" [attr.aria-label]="label()" (cancel)="onCancel($event)">
      <ng-content />
    </dialog>
  `,
  styles: `
    dialog { width: min(34rem, calc(100vw - 1.6rem)); max-height: calc(100dvh - 1.6rem); overflow: auto; padding: 1.4rem; color: #fff; text-align: center; animation: pop .28s cubic-bezier(.3, 1.5, .6, 1); }
    dialog::backdrop { background: rgb(6 14 40 / .66); }
    @keyframes pop { from { transform: scale(.86); opacity: 0; } }
  `,
})
export class Modal {
  readonly label = input.required<string>();
  /** Without it Escape does nothing. */
  readonly closable = input(false);
  readonly closed = output();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('d');

  constructor() {
    afterNextRender(() => {
      const d = this.dialog().nativeElement;
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    });
  }

  protected onCancel(e: Event): void {
    e.preventDefault();
    if (this.closable()) this.closed.emit();
  }
}
