import type { Pose2D } from '../../src/render/flat/puppet.js';
import { puff } from '../../src/render/flat/slide.js';
import type { MascotVariant } from '../../src/render/flat/mascot-variant.js';
import { drawRunStride } from './run-stride.js';

// Measurements on the 1254px source art. The wind-swept cape extends to the right of the runner's centre.
const anchors: Record<MascotVariant, { center: number; betweenBoots: number; height: number }> = {
  '1': { center: 625, betweenBoots: 600, height: .97 },
  '2': { center: 625, betweenBoots: 602, height: .97 },
  '3': { center: 625, betweenBoots: 600, height: .97 },
  '4': { center: 624, betweenBoots: 630, height: .92 },
  '5': { center: 565, betweenBoots: 607, height: .97 },
};

const UNIT = 360;
const PAD = 56;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const blend = (a: number, b: number, t: number) => a + (b - a) * t;

function canvas(w: number, h: number) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el;
}

export async function loadTexturedMascot(variant: MascotVariant) {
  const urls = import.meta.glob<string>('./references/*.png', { eager: true, query: '?url', import: 'default' });
  const image = new Image();
  image.src = urls[`./references/${variant}.png`];
  await image.decode();
  const { center, betweenBoots, height } = anchors[variant];
  const original = canvas(image.width, image.height);
  const read = original.getContext('2d', { willReadFrequently: true })!;
  read.drawImage(image, 0, 0);
  const pixels = read.getImageData(0, 0, original.width, original.height).data;
  let left = original.width, top = original.height, right = 0, bottom = 0;
  let leftBoot = 0, rightBoot = 0;
  for (let y = 0; y < original.height; y++) {
    for (let x = 0; x < original.width; x++) {
      const alpha = pixels[(y * original.width + x) * 4 + 3];
      if (alpha > 16) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = y + 1; }
      if (alpha <= 140) continue;
      if (x < betweenBoots) leftBoot = y + 1;
      else rightBoot = y + 1;
    }
  }
  const scale = UNIT * height / (bottom - top);
  const source = canvas(Math.round((right - left) * scale), Math.round((bottom - top) * scale));
  const sourceCtx = source.getContext('2d')!;
  sourceCtx.imageSmoothingQuality = 'high';
  sourceCtx.drawImage(image, left, top, right - left, bottom - top, 0, 0, source.width, source.height);
  let torso: HTMLCanvasElement | null = null;
  if (variant === '1') {
    torso = canvas(source.width, source.height);
    const torsoCtx = torso.getContext('2d')!;
    torsoCtx.scale(source.width / (right - left), source.height / (bottom - top));
    torsoCtx.translate(-left, -top);
    // Keep the cape and hips from the reference. The legs below this edge are drawn as separate joints.
    torsoCtx.beginPath();
    torsoCtx.moveTo(0, 0);
    for (const [x, y] of [[1254, 0], [1254, 982], [776, 982], [737, 968], [694, 974], [658, 995],
      [618, 1001], [585, 991], [558, 976], [508, 960], [450, 973], [0, 982]]) torsoCtx.lineTo(x, y);
    torsoCtx.closePath();
    torsoCtx.clip();
    torsoCtx.drawImage(image, 0, 0);
  }
  const warped = canvas(source.width, source.height + 2 * PAD);
  const warp = warped.getContext('2d')!;
  const origin = (center - left) * scale;
  const separation = (betweenBoots - left) * scale;
  const bootL = (leftBoot - top) * scale, bootR = (rightBoot - top) * scale;
  const heelHeight = .076 * UNIT;
  const h = source.height;
  const rows = [...new Set([0, .24, .49, .59, .68, .75, .81, .88, .94, 1,
    (bootL - heelHeight) / h, (bootR - heelHeight) / h, bootL / h, bootR / h]
    .map(r => Math.min(h, Math.round(r * h))))].sort((a, b) => a - b);

  return (ctx: CanvasRenderingContext2D, pose: Pose2D, stride?: number) => {
    const runningTorso = stride == null ? null : torso;
    const texture = runningTorso ?? source;
    warp.clearRect(0, 0, warped.width, warped.height);
    // Warp narrow vertical strips of the original texture. Shared boundaries keep its coloured facets intact.
    for (let x = 0; x < source.width; x += 3) {
      const width = Math.min(3, source.width - x);
      const side = clamp((x + width / 2 - separation) / (UNIT * .045) + .5);
      const shoulder = clamp(Math.abs(x - origin) / (source.width * .48));
      const boot = blend(bootL, bootR, side);
      const lift = blend(pose.footL.lift, pose.footR.lift, side);
      const hand = blend(pose.handL.y, pose.handR.y, side);
      const cape = blend(pose.cape.tipL, pose.cape.tipR, side);
      const footOffset = runningTorso ? 0 : h - boot + (pose.dy - lift) * UNIT;
      let start = PAD;
      for (let i = 1; i < rows.length; i++) {
        const y0 = rows[i - 1], y1 = rows[i], depth = y1 / h;
        const sleeve = Math.max(0, 1 - Math.abs(depth - .71) / .15) * shoulder;
        const hem = Math.max(0, 1 - Math.abs(depth - .79) / .17);
        const foot = clamp((y1 - h * .74) / Math.max(boot - heelHeight - h * .74, 1));
        const body = hem * blend(pose.cape.mid, cape, shoulder) * UNIT * .35
          + sleeve * Math.max(-.08, Math.min(.06, hand + .286)) * UNIT * .35;
        const end = Math.max(start + 1, PAD + Math.round(y1 + body + foot * footOffset));
        warp.drawImage(texture, x, y0, width, y1 - y0, x, start, width, end - start);
        start = end;
      }
    }

    for (const dust of pose.fx?.dust ?? []) if (!dust.front) puff(ctx, dust);
    ctx.save();
    ctx.rotate(pose.rot);
    ctx.scale(pose.sx, pose.sy);
    if (runningTorso && stride != null) drawRunStride(ctx, stride, pose);
    ctx.translate(0, -pose.dy);
    ctx.drawImage(warped, -origin / UNIT, -(h + PAD) / UNIT, warped.width / UNIT, warped.height / UNIT);
    ctx.restore();
    for (const dust of pose.fx?.dust ?? []) if (dust.front) puff(ctx, dust);
  };
}
