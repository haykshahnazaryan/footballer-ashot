import type * as Phaser from 'phaser';
import type { CityId, StadiumId } from '../../app/core/models/game';
import { STADIUMS } from '../config/stadiums';
import { paintCity, paintCrowd, paintSkyline } from './scenery';
import { drawTrophy } from './rig';

type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

/** Props are painted at double size, so they stay sharp on dense screens. */
export const PX = 2;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, paint: Paint, k = PX): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, Math.ceil(w * k), Math.ceil(h * k));
  if (!t) return;
  const c = t.getContext();
  c.scale(k, k);
  paint(c, w, h);
  t.refresh();
}

export function paintBall(c: CanvasRenderingContext2D, r: number, color: string, accent: string): void {
  c.save();
  c.translate(r, r);
  c.beginPath();
  c.arc(0, 0, r - 1.2, 0, Math.PI * 2);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, color);
  g.addColorStop(1, '#b8bccb');
  c.fillStyle = g;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = accent;
  c.strokeStyle = accent;
  c.lineWidth = r * 0.07;
  const penta = (x: number, y: number, s: number, a: number) => {
    c.beginPath();
    for (let i = 0; i < 5; i++) {
      const t = a + (i * Math.PI * 2) / 5;
      c.lineTo(x + Math.cos(t) * s, y + Math.sin(t) * s);
    }
    c.closePath();
    c.fill();
  };
  penta(0, 0, r * 0.34, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    c.beginPath();
    c.moveTo(Math.cos(a) * r * 0.34, Math.sin(a) * r * 0.34);
    c.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    c.stroke();
    penta(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.32, a + Math.PI);
  }
  c.restore();
  c.beginPath();
  c.arc(0, 0, r - 1.2, 0, Math.PI * 2);
  c.strokeStyle = '#1a1c2e';
  c.lineWidth = Math.max(1, r * 0.07);
  c.stroke();
  c.restore();
}

export function makeProps(scene: Phaser.Scene, ball: { color: string; accent: string }): void {
  canvas(scene, 'ball', 44, 44, (c) => paintBall(c, 22, ball.color, ball.accent));
  canvas(scene, 'shadow', 64, 22, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.setTransform(PX, 0, 0, PX * (h / w), 0, PX * (h / 2 - (h * h) / (2 * w)));
    c.fillStyle = g;
    c.fillRect(0, 0, w, w);
  });
  canvas(scene, 'coin', 34, 34, (c) => {
    c.fillStyle = '#c07c05';
    c.beginPath();
    c.arc(17, 18, 15, 0, Math.PI * 2);
    c.fill();
    const g = c.createLinearGradient(4, 4, 30, 30);
    g.addColorStop(0, '#fff0a0');
    g.addColorStop(0.5, '#ffc928');
    g.addColorStop(1, '#f0a30c');
    c.fillStyle = g;
    c.beginPath();
    c.arc(17, 16, 14.5, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#d18f0a';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(17, 16, 10, 0, Math.PI * 2);
    c.stroke();
    star(c, 17, 16, 6.5, '#d18f0a');
  });
  canvas(scene, 'star', 40, 40, (c) => star(c, 20, 21, 17, '#ffd22e', '#b97a05'));
  canvas(scene, 'cone', 40, 44, (c) => cone(c, '#ff7a1a'));
  for (const [k, v] of Object.entries(CONE_COLORS)) canvas(scene, `cone-${k}`, 40, 44, (c) => cone(c, v));
  canvas(scene, 'trophy', 70, 70, (c) => drawTrophy(c, 35, 68, 1.15));
  canvas(scene, 'flag', 46, 74, (c) => {
    c.fillStyle = '#e8ecf6';
    c.fillRect(3, 2, 4, 72);
    ['#d42a2f', '#1f3f9e', '#f59a1b'].forEach((k, i) => {
      c.fillStyle = k;
      c.beginPath();
      c.moveTo(7, 4 + i * 10);
      c.quadraticCurveTo(20, 9 + i * 10, 42, 4 + i * 10);
      c.lineTo(42, 14 + i * 10);
      c.quadraticCurveTo(20, 19 + i * 10, 7, 14 + i * 10);
      c.fill();
    });
  });
  canvas(scene, 'spark', 16, 16, (c) => {
    const g = c.createRadialGradient(8, 8, 0, 8, 8, 8);
    g.addColorStop(0, '#fff');
    g.addColorStop(0.4, 'rgba(255,255,255,.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 16);
  });
  canvas(scene, 'paper', 10, 14, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 10, 14);
  });
  canvas(scene, 'hurdle', 64, 48, (c) => {
    c.fillStyle = '#3b4258';
    c.fillRect(6, 10, 6, 38);
    c.fillRect(52, 10, 6, 38);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.roundRect(0, 4, 64, 16, 4);
    c.fill();
    c.fillStyle = '#e23b3b';
    for (let i = 0; i < 4; i++) c.fillRect(4 + i * 16, 4, 8, 16);
  });
  canvas(scene, 'balloon', 40, 60, (c) => {
    c.strokeStyle = '#ffffffaa';
    c.beginPath();
    c.moveTo(20, 40);
    c.quadraticCurveTo(26, 50, 19, 60);
    c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(20, 21, 16, 20, 0, 0, Math.PI * 2);
    c.fill();
  });
}

export const CONE_COLORS = { red: '#ef3e3e', blue: '#2f7de0', yellow: '#ffcc1f', green: '#2fb457', violet: '#8a55e0', orange: '#ff8b1f' } as const;
export type ConeColor = keyof typeof CONE_COLORS;

function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke?: string): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 ? r * 0.48 : r;
    c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.stroke();
  }
}

function cone(c: CanvasRenderingContext2D, color: string): void {
  c.fillStyle = 'rgba(0,0,0,.22)';
  c.beginPath();
  c.ellipse(20, 39, 19, 5, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(2, 34, 36, 6, 3);
  c.fill();
  c.beginPath();
  c.moveTo(8, 35);
  c.lineTo(17, 3);
  c.quadraticCurveTo(20, 0, 23, 3);
  c.lineTo(32, 35);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.beginPath();
  c.moveTo(12.2, 20);
  c.lineTo(14.5, 12);
  c.lineTo(25.5, 12);
  c.lineTo(27.8, 20);
  c.fill();
}

export function makeStadium(scene: Phaser.Scene, id: StadiumId): void {
  const t = STADIUMS[id];
  canvas(scene, `sky-${id}`, 1600, 460, (c, w, h) => paintSkyline(c, w, h, t), 1);
  canvas(scene, `crowd-${id}-a`, 480, 110, (c, w) => paintCrowd(c, w, t.crowd, 3), 1.5);
  canvas(scene, `crowd-${id}-b`, 480, 110, (c, w) => paintCrowd(c, w, t.crowd, 8), 1.5);
  canvas(scene, `boards-${id}`, 480, 40, (c, w, h) => {
    t.boards.forEach((b, i) => {
      c.fillStyle = b;
      c.fillRect((i * w) / t.boards.length, 0, w / t.boards.length, h);
    });
    c.fillStyle = 'rgba(255,255,255,.92)';
    c.font = '900 21px "Noto Sans Armenian", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ['ՍՈՎՈՐԻՐ', 'ԽԱՂԱ', 'ՀԱՂԹԻՐ'].forEach((s, i) => c.fillText(s, (i + 0.5) * (w / 3), h / 2 + 1));
    c.fillStyle = 'rgba(0,0,0,.25)';
    c.fillRect(0, h - 4, w, 4);
  });
}

export function makeCity(scene: Phaser.Scene, id: CityId): void {
  canvas(scene, `city-${id}`, 1500, 720, (c, w, h) => paintCity(c, id, w, h), 1.25);
}

export const SOIL = { w: 592, h: 140 } as const;

/** Grass edge with the white line and pebbles below, repeating every 592 units. */
export function makeSoil(scene: Phaser.Scene): void {
  canvas(scene, 'soil', SOIL.w, SOIL.h + 52, (c, w, h) => {
    c.fillStyle = '#8a5a34';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#6f4526';
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.roundRect(i * 74 + ((i * 17) % 31), 84 + ((i * 37) % 60), 34, 12, 6);
      c.fill();
    }
    c.fillStyle = '#3fa845';
    c.fillRect(0, 0, w, 58);
    c.fillStyle = '#57c65a';
    c.fillRect(0, 0, w, 13);
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.fillRect(0, 34, w, 5);
  });
}
