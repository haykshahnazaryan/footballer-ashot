import type { CityId } from '../../app/core/models/game';
import type { StadiumTheme } from '../config/stadiums';

type Ctx = CanvasRenderingContext2D;

/** Small repeatable noise, so a stadium looks the same every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function sky(c: Ctx, w: number, h: number, colors: readonly [string, string]): void {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

function cloud(c: Ctx, x: number, y: number, s: number): void {
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath();
  for (const [dx, dy, r] of [[-34, 4, 18], [-12, -8, 24], [16, -4, 21], [38, 5, 16]] as const) {
    c.moveTo(x + (dx + r) * s, y + dy * s);
    c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
  }
  c.rect(x - 34 * s, y + 2 * s, 74 * s, 19 * s);
  c.fill();
}

function peak(c: Ctx, x: number, base: number, w: number, h: number, color: string, snow: string | null): void {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - w / 2, base);
  c.quadraticCurveTo(x - w * 0.16, base - h * 0.55, x - w * 0.05, base - h);
  c.quadraticCurveTo(x, base - h * 1.05, x + w * 0.06, base - h * 0.98);
  c.quadraticCurveTo(x + w * 0.2, base - h * 0.5, x + w / 2, base);
  c.fill();
  if (!snow) return;
  c.fillStyle = snow;
  c.beginPath();
  c.moveTo(x - w * 0.05, base - h);
  c.quadraticCurveTo(x, base - h * 1.05, x + w * 0.06, base - h * 0.98);
  c.quadraticCurveTo(x + w * 0.11, base - h * 0.8, x + w * 0.16, base - h * 0.62);
  c.lineTo(x + w * 0.09, base - h * 0.7);
  c.lineTo(x + w * 0.05, base - h * 0.56);
  c.lineTo(x, base - h * 0.7);
  c.lineTo(x - w * 0.05, base - h * 0.55);
  c.lineTo(x - w * 0.09, base - h * 0.68);
  c.lineTo(x - w * 0.14, base - h * 0.6);
  c.quadraticCurveTo(x - w * 0.09, base - h * 0.8, x - w * 0.05, base - h);
  c.fill();
}

export function tree(c: Ctx, x: number, y: number, s: number, kind: 'pine' | 'round', color = '#2f8f4e'): void {
  c.fillStyle = '#6b4526';
  c.fillRect(x - 3 * s, y - 14 * s, 6 * s, 14 * s);
  c.fillStyle = color;
  c.beginPath();
  if (kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      const b = y - (10 + i * 15) * s;
      const w = (21 - i * 5) * s;
      c.moveTo(x - w, b);
      c.lineTo(x, b - 26 * s);
      c.lineTo(x + w, b);
    }
  } else {
    for (const [dx, dy, r] of [[-11, -24, 14], [11, -24, 14], [0, -36, 16]] as const) {
      c.moveTo(x + (dx + r) * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2);
    }
  }
  c.fill();
}

/** Armenian church: walls, gabled roof, drum and the pointed dome. */
function church(c: Ctx, x: number, y: number, s: number, wall: string, roof: string): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  const dark = 'rgba(30,18,12,.55)';
  const side = 'rgba(0,0,0,.14)';
  c.fillStyle = wall;
  c.fillRect(-46, -52, 92, 52);
  c.beginPath();
  c.moveTo(-26, -52);
  c.lineTo(0, -72);
  c.lineTo(26, -52);
  c.fill();
  c.fillRect(-19, -100, 38, 40);
  c.fillStyle = side;
  c.fillRect(16, -52, 30, 52);
  c.fillRect(6, -100, 13, 40);
  c.fillStyle = roof;
  c.beginPath();
  c.moveTo(-51, -50);
  c.lineTo(-40, -62);
  c.lineTo(-20, -56);
  c.lineTo(0, -76);
  c.lineTo(20, -56);
  c.lineTo(40, -62);
  c.lineTo(51, -50);
  c.lineTo(26, -50);
  c.lineTo(0, -69);
  c.lineTo(-26, -50);
  c.fill();
  c.beginPath();
  c.moveTo(-23, -98);
  c.lineTo(0, -142);
  c.lineTo(23, -98);
  c.fill();
  c.strokeStyle = roof;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -140);
  c.lineTo(0, -153);
  c.moveTo(-4, -148);
  c.lineTo(4, -148);
  c.stroke();
  c.fillStyle = dark;
  for (const dx of [-11, 0, 11]) {
    c.beginPath();
    c.roundRect(dx - 2.4, -92, 4.8, 20, 2.4);
    c.fill();
  }
  c.beginPath();
  c.roundRect(-8, -26, 16, 26, [8, 8, 0, 0]);
  c.fill();
  for (const dx of [-32, 32]) {
    c.beginPath();
    c.roundRect(dx - 3, -36, 6, 16, 3);
    c.fill();
  }
  c.restore();
}

function temple(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#8d8478';
  for (let i = 0; i < 4; i++) c.fillRect(-74 + i * 5, -8 - i * 7, 148 - i * 10, 8);
  c.fillStyle = '#6d665c';
  c.fillRect(-46, -92, 92, 62);
  for (let i = 0; i < 6; i++) {
    const cx = -50 + i * 20;
    const g = c.createLinearGradient(cx - 5, 0, cx + 5, 0);
    g.addColorStop(0, '#cfc6b6');
    g.addColorStop(1, '#9d9486');
    c.fillStyle = g;
    c.fillRect(cx - 5, -96, 10, 66);
    c.fillStyle = '#d8d0c1';
    c.fillRect(cx - 7, -99, 14, 6);
    c.fillRect(cx - 7, -34, 14, 5);
  }
  c.fillStyle = '#bdb4a4';
  c.fillRect(-62, -110, 124, 12);
  c.beginPath();
  c.moveTo(-66, -110);
  c.lineTo(0, -140);
  c.lineTo(66, -110);
  c.fill();
  c.fillStyle = '#958c7e';
  c.beginPath();
  c.moveTo(-46, -113);
  c.lineTo(0, -133);
  c.lineTo(46, -113);
  c.fill();
  c.restore();
}

function republicSquare(c: Ctx, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  for (const [bx, w, h] of [[-150, 110, 74], [40, 110, 74], [-42, 84, 86]] as const) {
    c.fillStyle = '#e8b39c';
    c.fillRect(bx, -h, w, h);
    c.fillStyle = '#c98871';
    c.fillRect(bx - 3, -h - 6, w + 6, 8);
    c.fillStyle = '#8f5646';
    for (let i = 0; i < Math.floor(w / 17); i++) {
      c.beginPath();
      c.roundRect(bx + 7 + i * 17, -30, 10, 30, [5, 5, 0, 0]);
      c.fill();
      c.fillRect(bx + 8 + i * 17, -58, 8, 14);
    }
  }
  c.fillStyle = '#e8b39c';
  c.fillRect(-16, -128, 32, 44);
  c.fillStyle = '#c98871';
  c.fillRect(-20, -132, 40, 7);
  c.fillStyle = '#fff8e8';
  c.beginPath();
  c.arc(0, -107, 11, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#5a342a';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, -107, 11, 0, Math.PI * 2);
  c.moveTo(0, -107);
  c.lineTo(0, -114);
  c.moveTo(0, -107);
  c.lineTo(5, -104);
  c.stroke();
  c.strokeStyle = 'rgba(190,235,255,.9)';
  c.lineWidth = 2.5;
  for (let i = -5; i <= 5; i++) {
    c.beginPath();
    c.moveTo(i * 11, 4);
    c.quadraticCurveTo(i * 14, -34 + Math.abs(i) * 3, i * 17, 6);
    c.stroke();
  }
  c.restore();
}

function stonePillars(c: Ctx, x: number, y: number, s: number): void {
  const r = seeded(9);
  for (let i = 0; i < 11; i++) {
    const w = (22 + r() * 22) * s;
    const h = (90 + r() * 130) * s;
    const px = x + (i - 5) * 44 * s + r() * 12;
    const g = c.createLinearGradient(px - w, 0, px + w, 0);
    g.addColorStop(0, '#d9b98c');
    g.addColorStop(1, '#9c7750');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(px - w, y);
    c.quadraticCurveTo(px - w * 0.55, y - h * 0.6, px - w * 0.12, y - h);
    c.quadraticCurveTo(px + w * 0.1, y - h * 1.04, px + w * 0.22, y - h * 0.94);
    c.quadraticCurveTo(px + w * 0.6, y - h * 0.5, px + w, y);
    c.fill();
    if (i % 3 === 1) {
      c.fillStyle = 'rgba(60,38,22,.6)';
      c.beginPath();
      c.roundRect(px - 4, y - h * 0.4, 8, 14, [4, 4, 0, 0]);
      c.fill();
    }
  }
}

/** Far background for one Armenian city, 1500×720. The horizon is at y = 470. */
export function paintCity(c: Ctx, id: CityId, w: number, h: number): void {
  const base = 480;
  const skies: Record<CityId, [string, string]> = {
    yerevan: ['#3f9df2', '#ffe3cf'], gyumri: ['#5aa6e8', '#eef3fa'], vanadzor: ['#3c9ae0', '#d5f3e4'], sevan: ['#2787e0', '#c8f0ff'],
    dilijan: ['#59b1e2', '#e6f8d8'], goris: ['#5f9fe0', '#ffe9c4'], kapan: ['#4397de', '#dcefd6'], garni: ['#4c9ee4', '#fbe6c6'], tatev: ['#4a90de', '#e3ecff'],
  };
  sky(c, w, h, skies[id]);
  cloud(c, 230, 90, 1.2);
  cloud(c, 760, 60, 0.9);
  cloud(c, 1230, 120, 1.3);
  const ground = (color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, base + 6);
    for (let x = 0; x <= w; x += 125) c.quadraticCurveTo(x + 62, base - 22 + ((x / 125) % 2) * 26, x + 125, base + 6);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
  };
  const r = seeded(id.length * 31 + id.charCodeAt(0));
  const forest = (color: string, n: number, kind: 'pine' | 'round', y = base + 14) => {
    for (let i = 0; i < n; i++) tree(c, (i + r() * 0.8) * (w / n), y + r() * 22, 0.9 + r() * 0.7, kind, color);
  };
  switch (id) {
    case 'yerevan':
      peak(c, 480, base, 760, 330, '#8fa6cf', '#ffffff');
      peak(c, 900, base, 430, 210, '#9db2d6', '#ffffff');
      ground('#c9d9a4');
      republicSquare(c, 1130, base + 14, 1.35);
      forest('#5aa55a', 9, 'round');
      break;
    case 'gyumri':
      peak(c, 1050, base, 820, 250, '#9fb0cf', '#ffffff');
      ground('#b9c78f');
      church(c, 470, base + 12, 1.55, '#4a4544', '#2d2a2a');
      church(c, 830, base + 12, 0.95, '#c98f5f', '#8c5a3a');
      forest('#7aa25a', 7, 'round');
      break;
    case 'vanadzor':
      peak(c, 260, base, 760, 270, '#5f9a7c', null);
      peak(c, 800, base, 820, 330, '#4d8a6c', null);
      peak(c, 1300, base, 700, 260, '#6aa587', null);
      ground('#7fbf6a');
      forest('#2f7d4a', 16, 'pine');
      church(c, 780, base + 20, 1.05, '#e0a478', '#a8623c');
      break;
    case 'sevan': {
      peak(c, 240, base - 40, 700, 190, '#8fb0cc', '#f4fbff');
      peak(c, 1180, base - 40, 820, 230, '#86a8c8', '#f4fbff');
      const g = c.createLinearGradient(0, base - 60, 0, base + 60);
      g.addColorStop(0, '#2f8fd8');
      g.addColorStop(1, '#0f5fae');
      c.fillStyle = g;
      c.fillRect(0, base - 50, w, 120);
      c.strokeStyle = 'rgba(255,255,255,.4)';
      c.lineWidth = 3;
      for (let i = 0; i < 26; i++) {
        const x = r() * w;
        const y = base - 34 + r() * 60;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 18, y - 6, x + 36, y);
        c.stroke();
      }
      c.fillStyle = '#86a35e';
      c.beginPath();
      c.moveTo(480, base + 30);
      c.quadraticCurveTo(720, base - 110, 1000, base + 30);
      c.fill();
      church(c, 690, base - 32, 0.95, '#5e5048', '#8c4a38');
      church(c, 800, base - 20, 0.72, '#6a5a50', '#8c4a38');
      break;
    }
    case 'dilijan':
      peak(c, 320, base, 900, 260, '#4f9a5c', null);
      peak(c, 1100, base, 960, 310, '#438b51', null);
      ground('#6fb75a');
      forest('#3d9a4a', 15, 'round', base);
      forest('#2c7a41', 13, 'pine', base + 24);
      church(c, 720, base + 22, 1.15, '#d3a77c', '#8a5a3c');
      break;
    case 'garni':
      peak(c, 260, base, 760, 240, '#c0a27c', null);
      peak(c, 1180, base, 860, 280, '#b2926c', null);
      ground('#a9b56c');
      temple(c, 760, base + 16, 1.75);
      forest('#7d9a4c', 7, 'round');
      break;
    case 'goris':
      peak(c, 740, base, 1300, 230, '#a9b98a', null);
      ground('#93b264');
      stonePillars(c, 760, base + 14, 1.15);
      forest('#5f9a4c', 8, 'round');
      break;
    case 'kapan':
      peak(c, 420, base, 700, 260, '#5f8f6a', null);
      peak(c, 860, base, 620, 390, '#6c86a8', '#ffffff');
      peak(c, 1260, base, 720, 240, '#558562', null);
      ground('#6aae58');
      forest('#357f48', 17, 'round');
      break;
    case 'tatev': {
      peak(c, 280, base, 860, 330, '#6f9a86', null);
      peak(c, 1180, base, 860, 290, '#7da592', null);
      c.fillStyle = '#5c7f63';
      c.beginPath();
      c.moveTo(560, base + 40);
      c.lineTo(620, base - 120);
      c.lineTo(980, base - 128);
      c.lineTo(1060, base + 40);
      c.fill();
      ground('#6d9f5a');
      c.fillStyle = '#b89c78';
      c.fillRect(630, base - 158, 340, 36);
      for (const x of [640, 930]) c.fillRect(x, base - 186, 30, 64);
      church(c, 800, base - 124, 1.12, '#cdb08a', '#8d6a4a');
      c.strokeStyle = '#3a3f4a';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 190);
      c.quadraticCurveTo(400, 320, 640, base - 170);
      c.stroke();
      c.fillStyle = '#e2352f';
      c.beginPath();
      c.roundRect(268, 270, 62, 40, 8);
      c.fill();
      c.fillStyle = '#cfeaff';
      c.fillRect(276, 278, 46, 14);
      break;
    }
  }
}

/** Sky, skyline and floodlights behind a stadium. `horizon` is where the stand begins. */
export function paintSkyline(c: Ctx, w: number, horizon: number, t: StadiumTheme, floodlights = true): void {
  sky(c, w, horizon + 40, t.sky);
  const r = seeded(77);
  if (t.night) {
    for (let i = 0; i < 90; i++) {
      c.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`;
      c.fillRect(r() * w, r() * horizon * 0.75, 2, 2);
    }
  } else {
    cloud(c, w * 0.2, horizon * 0.35, 1.3);
    cloud(c, w * 0.62, horizon * 0.22, 1);
    cloud(c, w * 0.86, horizon * 0.45, 1.2);
  }
  switch (t.skyline) {
    case 'ararat':
      peak(c, w * 0.36, horizon + 20, w * 0.52, horizon * 0.72, t.hills, t.hillTops);
      peak(c, w * 0.66, horizon + 20, w * 0.3, horizon * 0.46, t.hills, t.hillTops);
      break;
    case 'forest':
      for (let i = 0; i < 24; i++) tree(c, (i + r()) * (w / 24), horizon + 26, 1.6 + r(), i % 3 ? 'round' : 'pine', i % 2 ? t.hills : t.hillTops);
      break;
    case 'castle':
      c.fillStyle = t.hills;
      for (let i = 0; i < 12; i++) {
        const x = i * (w / 11) - 40;
        const bh = 60 + r() * 120;
        c.fillRect(x, horizon + 20 - bh, 70, bh);
        c.beginPath();
        c.moveTo(x - 8, horizon + 20 - bh);
        c.lineTo(x + 35, horizon - 50 - bh);
        c.lineTo(x + 78, horizon + 20 - bh);
        c.fill();
      }
      break;
    case 'city':
      for (let i = 0; i < 26; i++) {
        const x = i * (w / 25) - 20;
        const bh = 60 + r() * 190;
        c.fillStyle = i % 2 ? t.hills : t.hillTops;
        c.fillRect(x, horizon + 20 - bh, w / 28, bh);
        c.fillStyle = 'rgba(255,226,122,.65)';
        for (let k = 0; k < bh / 22; k++) if (r() > 0.45) c.fillRect(x + 8 + r() * 30, horizon + 12 - bh + k * 22, 6, 8);
      }
      break;
    case 'sunset':
      c.fillStyle = 'rgba(255,240,190,.9)';
      c.beginPath();
      c.arc(w * 0.5, horizon - 30, 90, 0, Math.PI * 2);
      c.fill();
      peak(c, w * 0.24, horizon + 20, w * 0.5, horizon * 0.6, t.hills, t.hillTops);
      peak(c, w * 0.78, horizon + 20, w * 0.46, horizon * 0.5, t.hills, t.hillTops);
      break;
    case 'stars':
      break;
  }
  if (!floodlights) return;
  for (const x of [w * 0.09, w * 0.91]) {
    c.fillStyle = '#5b6478';
    c.fillRect(x - 5, horizon * 0.25, 10, horizon);
    c.fillStyle = '#39405a';
    c.beginPath();
    c.roundRect(x - 62, horizon * 0.25 - 46, 124, 56, 8);
    c.fill();
    for (let i = 0; i < 8; i++) {
      const lx = x - 44 + (i % 4) * 29;
      const ly = horizon * 0.25 - 31 + Math.floor(i / 4) * 26;
      const g = c.createRadialGradient(lx, ly, 2, lx, ly, t.night ? 34 : 15);
      g.addColorStop(0, '#fffef2');
      g.addColorStop(0.35, 'rgba(255,250,215,.85)');
      g.addColorStop(1, 'rgba(255,250,215,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(lx, ly, t.night ? 34 : 15, 0, Math.PI * 2);
      c.fill();
    }
  }
}

/** One repeatable block of fans, 480×110. Two of them bobbing against each other look alive. */
export function paintCrowd(c: Ctx, w: number, colors: readonly string[], seed: number): void {
  const r = seeded(seed);
  const skins = ['#f2b586', '#e0a077', '#f6c9a0', '#9a6540'];
  const step = 24;
  for (let row = 0; row < 3; row++) {
    for (let x = 0; x < w; x += step) {
      const px = x + (row % 2 ? step / 2 : 0);
      const y = 34 + row * 32;
      const shirt = colors[Math.floor(r() * colors.length)];
      const cheering = r() > 0.62;
      const skin = skins[Math.floor(r() * skins.length)];
      const hair = ['#2b1b14', '#5b3a22', '#1a1512', '#c98a3c'][Math.floor(r() * 4)];
      // A fan on the edge is drawn on both sides, so the block repeats without a seam.
      for (const ox of [px - w, px, px + w]) {
        if (ox < -16 || ox > w + 16) continue;
        c.fillStyle = shirt;
        c.beginPath();
        c.roundRect(ox - 9, y, 18, 34, [8, 8, 0, 0]);
        c.fill();
        if (cheering) {
          c.strokeStyle = shirt;
          c.lineWidth = 5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(ox - 7, y + 6);
          c.lineTo(ox - 12, y - 14);
          c.moveTo(ox + 7, y + 6);
          c.lineTo(ox + 12, y - 14);
          c.stroke();
        }
        c.fillStyle = skin;
        c.beginPath();
        c.arc(ox, y - 7, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = hair;
        c.beginPath();
        c.arc(ox, y - 9, 8, Math.PI, 0);
        c.fill();
      }
    }
  }
}
