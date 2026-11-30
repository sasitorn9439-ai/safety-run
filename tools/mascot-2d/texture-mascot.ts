import type { Pose2D } from '../../src/render/flat/puppet.js';
import { puff } from '../../src/render/flat/slide.js';
import type { MascotVariant } from '../../src/render/flat/mascot-variant.js';
import { drawCrouchLegs, drawRunStride } from './run-stride.js';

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

const FIRST_VARIANT_ARM_MASKS = [
  [[313, 731], [454, 731], [455, 750], [420, 819], [390, 871], [369, 900], [313, 898]],
  [[796, 731], [905, 731], [908, 886], [873, 885], [854, 858], [819, 814], [793, 750]],
] as const;

// Ease both forearms up at takeoff, hold a little lift at the apex, then lower on the way down.
const JUMP_ARM_LIFT = [0, 0, .16, .36, .60, .79, .94, 1, .93, .74, .48, .24, .09, 0, 0, 0];
const CROUCH_DEPTH = [0, .08, .38, .76, 1, .99, .97, .96, .97, .99, .74, .40, .13, 0];
const CROUCH_STANCE = [0, .22, .78, 1, 1, 1, 1, 1, 1, 1, 1, .88, .40, 0];

type Cut = readonly (readonly [number, number])[];

// Trace each reference's neckline and hips so the head can tuck and the knees can bend independently.
const crouchShapes: Record<MascotVariant, {
  head: Cut; hips: Cut; neck: number; headDrop: number; bodyDrop: number;
  legWidth: number; legHeight: number; hipOverlap: number;
}> = {
  '1': {
    head: [[0, 641], [310, 641], [350, 665], [375, 689], [400, 707], [440, 722], [475, 729],
      [525, 735], [600, 738], [650, 738], [700, 736], [750, 732], [790, 726], [825, 716],
      [850, 706], [875, 686], [900, 661], [945, 641], [1254, 641]],
    hips: [[0, 982], [450, 973], [508, 960], [558, 976], [585, 991], [618, 1001],
      [658, 995], [694, 974], [737, 968], [776, 982], [1254, 982]],
    neck: -.42, headDrop: .292, bodyDrop: .190, legWidth: 1, legHeight: 1, hipOverlap: 0,
  },
  '2': {
    head: [[0, 650], [338, 650], [375, 679], [400, 706], [425, 722], [465, 736],
      [500, 743], [550, 749], [625, 750], [700, 748], [750, 743], [800, 731],
      [825, 721], [850, 705], [875, 679], [912, 650], [1254, 650]],
    hips: [[0, 949], [490, 949], [526, 950], [555, 967], [595, 985], [640, 994],
      [682, 984], [730, 955], [750, 946], [1254, 949]],
    neck: -.39, headDrop: .264, bodyDrop: .166, legWidth: .96, legHeight: .94, hipOverlap: 0,
  },
  '3': {
    head: [[0, 646], [325, 646], [350, 671], [375, 694], [400, 712], [450, 731],
      [500, 743], [550, 749], [600, 751], [650, 751], [700, 748], [750, 742],
      [800, 731], [825, 724], [850, 711], [875, 692], [900, 669], [925, 643], [1254, 643]],
    hips: [[0, 995], [441, 995], [472, 983], [520, 977], [561, 997], [594, 1020],
      [643, 1032], [692, 1015], [730, 991], [766, 987], [1254, 994]],
    neck: -.40, headDrop: .280, bodyDrop: .179, legWidth: 1.04, legHeight: 1, hipOverlap: 0,
  },
  '4': {
    head: [[0, 696], [182, 696], [200, 717], [225, 745], [250, 765], [275, 780], [300, 791],
      [350, 807], [400, 818], [450, 825], [500, 830], [550, 833], [625, 834],
      [700, 833], [750, 830], [800, 824], [850, 816], [900, 804], [950, 787],
      [975, 776], [1000, 759], [1025, 739], [1050, 705], [1066, 696], [1254, 696]],
    hips: [[0, 1048], [442, 1048], [502, 1043], [520, 1032], [571, 1059],
      [615, 1071], [666, 1062], [726, 1034], [786, 1046], [815, 1052], [1254, 1052]],
    neck: -.296, headDrop: .205, bodyDrop: .115, legWidth: 1.26, legHeight: .67, hipOverlap: 0,
  },
  '5': {
    head: [[0, 568], [268, 568], [290, 610], [325, 647], [350, 665], [375, 675],
      [425, 691], [475, 699], [525, 704], [575, 705], [625, 702], [675, 694],
      [725, 682], [775, 667], [800, 655], [825, 637], [850, 614], [872, 578],
      [900, 557], [1254, 557]],
    hips: [[0, 886], [415, 886], [458, 896], [509, 911], [557, 935], [617, 947],
      [635, 926], [650, 915], [681, 904], [713, 907], [753, 902], [800, 882], [1254, 886]],
    neck: -.415, headDrop: .284, bodyDrop: .166, legWidth: .99, legHeight: 1.09, hipOverlap: .06,
  },
};

function drawPath(c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[]) {
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) c.lineTo(x, y);
  c.closePath();
}

function drawJumpArms(c: CanvasRenderingContext2D, lift: number) {
  const facet = (color: string, points: readonly (readonly [number, number])[]) => {
    drawPath(c, points);
    c.fillStyle = color;
    c.fill();
  };
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * .145, -.385);
    c.scale(side, 1);
    c.rotate(-lift * .66);
    // The sleeve extends beneath the cape at the shoulder and beneath the complete mitten at the cuff.
    facet('#e3d3d3', [[-.046,-.018], [.021,-.026], [.059,.013], [.104,.060], [.091,.102], [.047,.108], [.004,.048]]);
    facet('#f7ebeb', [[-.046,-.018], [.021,-.026], [.059,.013], [.083,.054], [.052,.072], [.004,.048]]);
    facet('#ce2129', [[.047,.058], [.077,.040], [.112,.048], [.139,.073], [.143,.111], [.120,.135], [.082,.142], [.052,.121], [.035,.093]]);
    facet('#ef343e', [[.047,.058], [.077,.040], [.112,.048], [.123,.066], [.096,.089], [.063,.091], [.035,.093]]);
    facet('#ac171e', [[.096,.089], [.123,.066], [.139,.073], [.143,.111], [.120,.135], [.082,.142], [.063,.091]]);
    c.restore();
  }
}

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
  const sourceTransform = (c: CanvasRenderingContext2D) => {
    c.scale(source.width / (right - left), source.height / (bottom - top));
    c.translate(-left, -top);
  };
  const crouch = crouchShapes[variant];
  const torso = canvas(source.width, source.height);
  const torsoCtx = torso.getContext('2d')!;
  sourceTransform(torsoCtx);
  drawPath(torsoCtx, [[0, 0], [original.width, 0], ...crouch.hips.toReversed()]);
  torsoCtx.clip();
  torsoCtx.drawImage(image, 0, 0);

  const head = canvas(source.width, source.height);
  const headCtx = head.getContext('2d')!;
  sourceTransform(headCtx);
  drawPath(headCtx, [[0, 0], [original.width, 0], ...crouch.head.toReversed()]);
  headCtx.clip();
  headCtx.drawImage(image, 0, 0);

  const cape = canvas(source.width, source.height);
  const capeCtx = cape.getContext('2d')!;
  sourceTransform(capeCtx);
  drawPath(capeCtx, [...crouch.head.map(([x, y]) => [x, y + 2] as const),
    [original.width, original.height], [0, original.height]]);
  capeCtx.clip();
  capeCtx.resetTransform();
  capeCtx.drawImage(torso, 0, 0);

  let jumpBody: HTMLCanvasElement | null = null;
  if (variant === '1') {
    jumpBody = canvas(source.width, source.height);
    const bodyCtx = jumpBody.getContext('2d')!;
    bodyCtx.drawImage(source, 0, 0);
    sourceTransform(bodyCtx);
    bodyCtx.globalCompositeOperation = 'destination-out';
    for (const mask of FIRST_VARIANT_ARM_MASKS) {
      drawPath(bodyCtx, mask);
      bodyCtx.fill();
    }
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

  return (ctx: CanvasRenderingContext2D, pose: Pose2D, animation: string, frame: number) => {
    if (animation === 'slide') {
      const depth = CROUCH_DEPTH[frame];
      const x = -origin / UNIT, y = -h / UNIT, w = source.width / UNIT;
      const { neck, headDrop, bodyDrop, legWidth, legHeight, hipOverlap } = crouch;
      ctx.save();
      ctx.scale(legWidth, legHeight);
      drawCrouchLegs(ctx, depth, CROUCH_STANCE[frame], hipOverlap);
      ctx.restore();
      if (!depth) {
        ctx.drawImage(torso, x, y, w, h / UNIT);
        return;
      }
      // Lean forward over the knees, projecting the cape toward the ground.
      ctx.save();
      ctx.translate(0, neck + bodyDrop * depth);
      ctx.scale(1 + .07 * depth, 1 - .36 * depth);
      ctx.drawImage(cape, x, y - neck, w, h / UNIT);
      ctx.restore();
      // The head keeps its shape as the neck tucks into the shoulders.
      ctx.drawImage(head, x, y + headDrop * depth, w, h / UNIT);
      return;
    }
    const runningTorso = animation === 'run' && variant === '1' ? torso : null;
    const armLift = jumpBody && animation === 'jump' ? JUMP_ARM_LIFT[frame] : 0;
    const texture = (armLift ? jumpBody : runningTorso) ?? source;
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
          + (armLift ? 0 : sleeve * Math.max(-.08, Math.min(.06, hand + .286)) * UNIT * .35);
        const end = Math.max(start + 1, PAD + Math.round(y1 + body + foot * footOffset));
        warp.drawImage(texture, x, y0, width, y1 - y0, x, start, width, end - start);
        start = end;
      }
    }

    for (const dust of pose.fx?.dust ?? []) if (!dust.front) puff(ctx, dust);
    ctx.save();
    ctx.rotate(pose.rot);
    ctx.scale(pose.sx, pose.sy);
    if (runningTorso) drawRunStride(ctx, frame, pose);
    ctx.translate(0, -pose.dy);
    if (armLift) drawJumpArms(ctx, armLift);
    ctx.drawImage(warped, -origin / UNIT, -(h + PAD) / UNIT, warped.width / UNIT, warped.height / UNIT);
    ctx.restore();
    for (const dust of pose.fx?.dust ?? []) if (dust.front) puff(ctx, dust);
  };
}
