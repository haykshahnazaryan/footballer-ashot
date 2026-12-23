import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TPipe } from '../pipes/t.pipe';

@Component({
  selector: 'app-logo',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="sr-only">{{ 'app.title' | t }}</h1>
    <svg viewBox="0 0 560 250" aria-hidden="true">
      <defs>
        <linearGradient id="lg-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6" /><stop offset=".5" stop-color="#ffc928" /><stop offset="1" stop-color="#e08a0a" /></linearGradient>
        <linearGradient id="lg-red" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ef4444" /><stop offset="1" stop-color="#a51620" /></linearGradient>
        <linearGradient id="lg-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f62d9" /><stop offset="1" stop-color="#152c7a" /></linearGradient>
      </defs>
      <g transform="rotate(-4 280 130)">
        <path d="M96 52 Q280 4 470 46 Q498 52 492 80 L488 108 Q524 116 516 148 L510 184 Q504 208 476 206 L88 214 Q56 214 56 184 L58 146 Q60 122 84 118 L76 84 Q74 58 96 52Z" fill="url(#lg-red)" stroke="url(#lg-gold)" stroke-width="9" stroke-linejoin="round" />
        <path d="M104 62 Q280 16 464 55 Q484 59 480 80 L476 104 Q280 78 94 114 L86 84 Q86 66 104 62Z" fill="url(#lg-blue)" />
        <text x="284" y="93" class="one">{{ 'app.logo1' | t }}</text>
        <text x="284" y="190" class="two">{{ 'app.logo2' | t }}</text>
        <g transform="translate(74 122)">
          <circle r="40" fill="#fff" stroke="#14204d" stroke-width="5" />
          <path d="M0 -15 L14 -5 L9 12 L-9 12 L-14 -5Z M0 -40 L11 -33 L0 -26 L-11 -33Z M38 -12 L34 3 L25 -6 L28 -18Z M-38 -12 L-34 3 L-25 -6 L-28 -18Z M23 32 L10 34 L14 23 L25 20Z M-23 32 L-10 34 L-14 23 L-25 20Z" fill="#14204d" />
        </g>
        <g transform="translate(486 60)">
          <path d="M-24 -34 h48 q-2 44 -18 50 v10 h-12 v-10 q-16 -6 -18 -50Z" fill="url(#lg-gold)" stroke="#7a4d00" stroke-width="4" />
          <path d="M-24 -26 q-20 0 -14 16 q5 13 20 13 M24 -26 q20 0 14 16 q-5 13 -20 13" fill="none" stroke="#e8a516" stroke-width="6" />
          <rect x="-18" y="25" width="36" height="13" rx="3" fill="#5a3514" />
        </g>
      </g>
    </svg>
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; height: 100%; filter: drop-shadow(0 7px 0 rgb(8 18 54 / .35)); overflow: visible; }
    text { font-family: 'Noto Sans Armenian', sans-serif; font-weight: 900; text-anchor: middle; paint-order: stroke; stroke-linejoin: round; }
    .one { font-size: 47px; fill: #fff; stroke: #101d52; stroke-width: 11px; }
    .two { font-size: 100px; fill: url(#lg-gold); stroke: #6d1010; stroke-width: 14px; }
  `,
})
export class Logo {}
