import type { HeadImage, HeadName, HeroPack } from './hero-pack';
import { FRAME, type Pose } from './poses';

export interface Outfit {
  shirt: string;
  trim: string;
  shorts: string;
  socks: string;
  sockStripe: string;
  boots: string;
  number: string;
  numberColor: string;
  longSleeves?: boolean;
  gloves?: string;
  armband?: string;
  /** The picture will be shown mirrored, so the number is drawn backwards. */
  mirrored?: boolean;
}

export interface Look {
  skin: string;
  hair: string;
  style: 'fringe' | 'curly' | 'short' | 'spiky' | 'bun';
  /** Pictures of the personalised head; the drawn head is used without them. */
  heads?: Record<HeadName, HeadImage>;
}

export const ASHOT_LOOK: Look = { skin: '#f2b586', hair: '#3a251c', style: 'fringe' };
export const heroLook = (pack: HeroPack | null): Look => (pack ? { ...ASHOT_LOOK, heads: pack.heads } : ASHOT_LOOK);

const INK = '#1a1c2e';
const rad = (d: number) => (d * Math.PI) / 180;
type Pt = [number, number];

/** Lightens (amount > 0) or darkens a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(amount > 0 ? v + (255 - v) * amount : v * (1 + amount));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function bone(from: Pt, angle: number, length: number): Pt {
  return [from[0] + Math.sin(rad(angle)) * length, from[1] + Math.cos(rad(angle)) * length];
}

function line(c: CanvasRenderingContext2D, pts: Pt[], width: number, color: string): void {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.stroke();
}

const mix = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const HIP = -33;
const TORSO = 31;

/** Draws one character frame. The origin is between the feet; one unit is one pixel at scale 1. */
export function drawCharacter(c: CanvasRenderingContext2D, pose: Pose, o: Outfit, look: Look): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.translate(0, -(pose.up ?? 0));
  if (pose.turn) {
    c.translate(0, HIP);
    c.rotate(rad(pose.turn));
    c.translate(0, -HIP);
  }
  const sideView = pose.view === 'side';
  const lean = pose.lean ?? 0;
  const hipGap = sideView ? 2 : 6.2;
  const shoulderGap = sideView ? 3 : 12.2;
  const hip: Pt = [0, HIP];
  const neck = bone(hip, 180 - lean, TORSO + 3);
  const chest = bone(hip, 180 - lean, TORSO - 4);

  const leg = (dir: -1 | 1, a: [number, number]) => drawLeg(c, [hip[0] + dir * hipGap, hip[1] + 1], a, o, sideView, dir, look.skin);
  const arm = (dir: -1 | 1, a: [number, number]) => drawArm(c, [chest[0] + dir * shoulderGap * (sideView ? -1 : 1), chest[1] + 1], a, o, look.skin, dir === 1);

  if (sideView) {
    arm(-1, pose.armL);
    leg(-1, pose.legL);
    leg(1, pose.legR);
    drawTorso(c, hip, lean, o, true);
    drawHead(c, neck, pose, look);
    arm(1, pose.armR);
  } else {
    leg(-1, pose.legL);
    leg(1, pose.legR);
    const raised = Math.abs(pose.armL[0]) > 100 || Math.abs(pose.armR[0]) > 100;
    if (!raised) {
      arm(-1, pose.armL);
      arm(1, pose.armR);
    }
    drawTorso(c, hip, lean, o, false);
    if (raised) {
      arm(-1, pose.armL);
      arm(1, pose.armR);
    }
    drawHead(c, neck, pose, look);
    if (pose.trophy) {
      const elbow = bone([chest[0] - shoulderGap, chest[1] + 1], pose.armL[0], 12);
      const hand = bone(elbow, pose.armL[0] + pose.armL[1], 12);
      drawTrophy(c, hand[0] - 1, hand[1] - 1, 0.62);
    }
  }
  c.restore();
}

function drawLeg(c: CanvasRenderingContext2D, hip: Pt, [a, bend]: [number, number], o: Outfit, sideView: boolean, dir: -1 | 1, skin: string): void {
  const knee = bone(hip, a, 14);
  const ankle = bone(knee, a + bend, 13);
  const toe = sideView ? 1 : dir * 0.55;
  const footTilt = sideView ? rad(-(a + bend) * 0.75) : 0;
  const far = sideView && dir === -1;
  const tone = (h: string) => (far ? shade(h, -0.16) : h);

  // Boot
  c.save();
  c.translate(ankle[0], ankle[1] + 1);
  c.rotate(footTilt);
  c.fillStyle = tone(o.boots);
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-5, -3.5);
  c.quadraticCurveTo(-6.5, 5, -5.5, 5.4);
  c.lineTo(5 + 6 * Math.abs(toe), 5.4);
  if (sideView) c.quadraticCurveTo(12.5, 0.6, 5, -1.6);
  else c.quadraticCurveTo(9.6, 0, 5, -3);
  c.closePath();
  if (!sideView && dir === -1) {
    c.save();
    c.scale(-1, 1);
    c.fill();
    c.stroke();
    c.restore();
  } else {
    c.fill();
    c.stroke();
  }
  c.fillStyle = 'rgba(20,24,40,.55)';
  c.fillRect(sideView ? -4.5 : -4, 4.2, sideView ? 14 : 8, 1.2);
  c.restore();

  const sockTop = mix(knee, ankle, 0.3);
  line(c, [hip, knee, ankle], 10.6, INK);
  line(c, [hip, knee, sockTop], 7.8, tone(skin));
  line(c, [sockTop, mix(knee, ankle, 0.94)], 8.2, tone(o.socks));
  c.lineCap = 'butt';
  line(c, [mix(knee, ankle, 0.3), mix(knee, ankle, 0.52)], 8.2, tone(o.sockStripe));
  // Shorts
  const hem = mix(hip, knee, 0.62);
  line(c, [mix(hip, knee, -0.25), mix(hip, knee, 0.72)], 14.6, INK);
  line(c, [mix(hip, knee, -0.25), hem], 12, tone(o.shorts));
  line(c, [mix(hip, knee, 0.54), hem], 12, tone(o.trim));
  c.lineCap = 'round';
}

function drawArm(c: CanvasRenderingContext2D, shoulder: Pt, [a, bend]: [number, number], o: Outfit, skin: string, near: boolean): void {
  const elbow = bone(shoulder, a, 11.5);
  const hand = bone(elbow, a + bend, 11);
  const tone = (h: string) => (near ? h : shade(h, -0.12));
  line(c, [shoulder, elbow, hand], 9, INK);
  line(c, [shoulder, elbow, hand], 6.4, tone(o.longSleeves ? o.trim : skin));
  c.fillStyle = tone(o.gloves ?? skin);
  c.strokeStyle = INK;
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(hand[0], hand[1], o.gloves ? 5.4 : 4.1, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  const cuff = mix(shoulder, elbow, 0.78);
  line(c, [shoulder, cuff], 11, INK);
  line(c, [shoulder, cuff], 8.4, tone(o.shirt));
  c.lineCap = 'butt';
  line(c, [mix(shoulder, elbow, 0.66), mix(shoulder, elbow, 0.88)], 9.2, tone(o.trim));
  if (o.armband && !near) line(c, [mix(shoulder, elbow, 0.3), mix(shoulder, elbow, 0.58)], 9.4, o.armband);
  c.lineCap = 'round';
}

function drawTorso(c: CanvasRenderingContext2D, hip: Pt, lean: number, o: Outfit, sideView: boolean): void {
  c.save();
  c.translate(hip[0], hip[1]);
  c.rotate(rad(lean));
  const top = -TORSO;
  const w1 = sideView ? 9.5 : 14.5;
  const w2 = sideView ? 9.5 : 11.5;
  const body = new Path2D();
  body.moveTo(-w1 + 3, top);
  body.quadraticCurveTo(-w1 - 1, top + 2, -w1, top + 9);
  body.lineTo(-w2, 3);
  body.quadraticCurveTo(0, 6, w2, 3);
  body.lineTo(w1, top + 9);
  body.quadraticCurveTo(w1 + 1, top + 2, w1 - 3, top);
  body.closePath();
  const g = c.createLinearGradient(-w1, 0, w1, 0);
  g.addColorStop(0, shade(o.shirt, 0.1));
  g.addColorStop(0.6, o.shirt);
  g.addColorStop(1, shade(o.shirt, -0.2));
  c.fillStyle = g;
  c.fill(body);
  c.save();
  c.clip(body);
  c.fillStyle = o.trim;
  c.globalAlpha = 0.85;
  c.fillRect(-20, 1.2, 40, 6);
  c.globalAlpha = 0.16;
  c.beginPath();
  c.moveTo(-20, -2);
  c.lineTo(20, -20);
  c.lineTo(20, -14);
  c.lineTo(-20, 4);
  c.fill();
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 1.7;
  c.stroke(body);
  // Collar
  c.strokeStyle = o.trim;
  c.lineWidth = 2.4;
  c.beginPath();
  c.moveTo(-5.5, top + 0.6);
  c.lineTo(sideView ? 2 : 0, top + 5);
  c.lineTo(6, top + 0.6);
  c.stroke();
  c.fillStyle = o.numberColor;
  c.font = `900 ${sideView ? 10.5 : 13}px "Noto Sans Armenian", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.translate(sideView ? 1.5 : 0, top + 16.5);
  if (o.mirrored) c.scale(-1, 1);
  c.fillText(o.number, 0, 0);
  c.restore();
}

function drawHead(c: CanvasRenderingContext2D, neck: Pt, pose: Pose, look: Look): void {
  c.save();
  c.translate(neck[0], neck[1]);
  c.rotate(rad((pose.lean ?? 0) * 0.35 + (pose.head ?? 0)));
  const name: HeadName = pose.face === 'happy' ? 'happy' : pose.view === 'side' ? 'side' : 'front';
  const h = look.heads?.[name];
  if (h) {
    const s = 49 / h.faceHeight;
    c.imageSmoothingQuality = 'high';
    c.drawImage(h.image, -h.jointX * s, -h.jointY * s + 1.5, h.image.width * s, h.image.height * s);
  } else {
    line(c, [[0, 3], [0, -3]], 9, INK);
    line(c, [[0, 3], [0, -3]], 6.6, look.skin);
    c.translate(pose.view === 'side' ? 3 : 0, 0);
    c.scale(0.95, 0.93);
    drawnHead(c, look, pose.view === 'side', pose.face === 'happy');
  }
  c.restore();
}

function drawnHead(c: CanvasRenderingContext2D, l: Look, turned: boolean, happy: boolean): void {
  const s = turned ? 6 : 0;
  const ear = (x: number) => {
    c.beginPath();
    c.ellipse(x, -19, 4, 5.6, 0, 0, Math.PI * 2);
    c.fillStyle = shade(l.skin, -0.06);
    c.fill();
    c.stroke();
  };
  c.strokeStyle = INK;
  c.lineWidth = 1.6;
  if (turned) ear(-13);
  else {
    ear(-18);
    ear(18);
  }
  const face = new Path2D();
  face.moveTo(-17, -28);
  face.bezierCurveTo(-18, -10, -11, 0, turned ? 3 : 0, 0);
  face.bezierCurveTo(11, 0, 18, -10, 17, -28);
  face.bezierCurveTo(16, -44, -16, -44, -17, -28);
  c.fillStyle = l.skin;
  c.fill(face);
  c.stroke(face);
  if (turned) ear(-13.5);
  // Cheeks
  c.fillStyle = 'rgba(232,96,80,.22)';
  for (const x of [-10.5, 10.5]) {
    c.beginPath();
    c.ellipse(x + s, -11.5, 3.4, 2.2, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Eyes
  for (const d of [-1, 1]) {
    const x = d * 7.2 + s;
    const w = turned && d === 1 ? 2.9 : 3.7;
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(x, -19, w, 4.3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4b2a17';
    c.beginPath();
    c.ellipse(x + (turned ? 0.8 : 0), -18.6, 2.7, 3.4, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#0f0a08';
    c.beginPath();
    c.arc(x + (turned ? 0.8 : 0), -18.4, 1.6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(x + 1, -20, 1, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#2a1a14';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(x, -18.2, w + 0.6, Math.PI * 1.12, Math.PI * 1.88);
    c.stroke();
    c.strokeStyle = l.hair;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x - 4, -25.4 - (d === 1 ? 0.7 : 0) - (happy ? 1 : 0));
    c.quadraticCurveTo(x, -27.6 - (happy ? 1 : 0), x + 4, -25.4 - (d === -1 ? 0.7 : 0) - (happy ? 1 : 0));
    c.stroke();
  }
  c.strokeStyle = shade(l.skin, -0.3);
  c.lineWidth = 1.2;
  c.beginPath();
  c.arc(s * 1.3, -13.6, 1.7, 0.2, Math.PI * 0.85);
  c.stroke();
  if (happy) {
    c.fillStyle = '#7d2020';
    c.beginPath();
    c.moveTo(-5.5 + s, -9.4);
    c.quadraticCurveTo(s, -10.6, 5.5 + s, -9.4);
    c.quadraticCurveTo(4 + s, -2.6, s, -2.6);
    c.quadraticCurveTo(-4 + s, -2.6, -5.5 + s, -9.4);
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-4 + s, -9.7, 8, 1.8);
  } else {
    c.strokeStyle = '#8c3b2c';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(s, -10.4, 4.4, 0.35, Math.PI - 0.35);
    c.stroke();
  }
  drawHair(c, l, turned);
}

function drawHair(c: CanvasRenderingContext2D, l: Look, turned: boolean): void {
  const p = new Path2D();
  switch (l.style) {
    case 'curly':
      for (const [x, y, r] of [[-15, -33, 7], [-10, -42, 8], [0, -46, 9], [10, -42, 8], [15, -33, 7], [0, -37, 12]] as const) {
        p.moveTo(x + r, y);
        p.arc(x, y, r, 0, Math.PI * 2);
      }
      break;
    case 'spiky':
      p.moveTo(-18, -26);
      for (const [x, y] of [[-21, -38], [-13, -38], [-12, -50], [-4, -43], [2, -53], [7, -43], [15, -49], [14, -38], [21, -36], [18, -26], [12, -33], [4, -30], [-4, -34], [-12, -30]] as const) p.lineTo(x, y);
      p.closePath();
      break;
    case 'short':
      p.moveTo(-18, -24);
      p.bezierCurveTo(-22, -50, 22, -50, 18, -24);
      p.bezierCurveTo(16, -34, 8, -35, 0, -35);
      p.bezierCurveTo(-8, -35, -16, -34, -18, -24);
      break;
    case 'bun':
      p.arc(-8, -48, 7, 0, Math.PI * 2);
      p.moveTo(-18, -20);
      p.bezierCurveTo(-24, -52, 24, -52, 18, -22);
      p.bezierCurveTo(15, -34, 2, -38, -6, -34);
      p.bezierCurveTo(-14, -31, -17, -28, -18, -20);
      break;
    default: {
      // Ashot: full dark hair with a soft straight fringe.
      const t = turned ? 3 : 0;
      p.moveTo(-18.5, -18);
      p.bezierCurveTo(-23, -32, -20, -49, -4, -50.5);
      p.bezierCurveTo(12, -53, 22, -44, 20, -27);
      p.quadraticCurveTo(19.6, -21, 18, -19);
      p.quadraticCurveTo(17.6, -26, 15, -30);
      p.lineTo(11 + t, -27.8);
      p.lineTo(9 + t, -30.4);
      p.lineTo(4 + t, -27.4);
      p.lineTo(1 + t, -30.2);
      p.lineTo(-4 + t, -27.2);
      p.lineTo(-7 + t, -30);
      p.lineTo(-12, -27.4);
      p.quadraticCurveTo(-16, -25, -16.4, -17);
      p.closePath();
    }
  }
  const g = c.createLinearGradient(0, -52, 0, -22);
  g.addColorStop(0, shade(l.hair, 0.2));
  g.addColorStop(0.5, l.hair);
  g.addColorStop(1, shade(l.hair, -0.25));
  c.fillStyle = g;
  c.fill(p);
  c.strokeStyle = INK;
  c.lineWidth = 1.5;
  if (l.style !== 'curly') c.stroke(p);
  if (l.style === 'fringe') {
    c.strokeStyle = shade(l.hair, 0.26);
    c.lineWidth = 1.1;
    for (const [x1, y1, x2, y2, x3, y3] of [[-12, -34, -10, -44, 0, -47], [-4, -34, -1, -43, 8, -46], [6, -34, 9, -41, 14, -42]] as const) {
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo(x2, y2, x3, y3);
      c.stroke();
    }
  }
}

export function drawTrophy(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  const g = c.createLinearGradient(-16, 0, 16, 0);
  g.addColorStop(0, '#fff0a0');
  g.addColorStop(0.4, '#f7bf24');
  g.addColorStop(1, '#b97a05');
  c.strokeStyle = '#7a4d00';
  c.lineWidth = 2;
  for (const d of [-1, 1]) {
    c.beginPath();
    c.arc(d * 15, -38, 8, 0, Math.PI * 2);
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = '#f7bf24';
    c.lineWidth = 3;
    c.stroke();
    c.strokeStyle = '#7a4d00';
  }
  c.lineWidth = 2;
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(-17, -52);
  c.lineTo(17, -52);
  c.quadraticCurveTo(16, -22, 4, -18);
  c.lineTo(4, -10);
  c.lineTo(-4, -10);
  c.lineTo(-4, -18);
  c.quadraticCurveTo(-16, -22, -17, -52);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = '#5a3514';
  c.beginPath();
  c.roundRect(-11, -10, 22, 10, 2);
  c.fill();
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,.55)';
  c.beginPath();
  c.ellipse(-8, -40, 2.4, 8, 0.1, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Paints one frame into a canvas at the shared anchor. */
export function paintFrame(c: CanvasRenderingContext2D, x: number, y: number, pose: Pose, o: Outfit, look: Look): void {
  c.save();
  c.beginPath();
  c.rect(x, y, FRAME.w * FRAME.scale, FRAME.h * FRAME.scale);
  c.clip();
  c.translate(x + FRAME.anchorX * FRAME.scale, y + FRAME.anchorY * FRAME.scale);
  c.scale(FRAME.scale, FRAME.scale);
  drawCharacter(c, pose, o, look);
  c.restore();
}
