import { DEFAULT_LOOK, tone } from '../../cosmetics/skins.js';
import type { Look, Palette } from '../../cosmetics/types.js';
import type { Ctx } from '../draw.js';
import type { Foot, Pose2D, Pt } from './puppet.js';
import { puff } from './slide.js';

// The vertices use the left panel of the character reference, with the feet as the game anchor.
const ART_UNIT = 900;
const CENTER = 370;
const GROUND = 957;
const NECK = 587;

// Shade each piece from its own base so colours on two-tone skins stay independent.
function facets(pal: Palette) {
  return {
    head: [0, .38, .13, -.03, .62, .05, -.09, -.13, -.16, -.06, -.10, -.17, -.14, -.23, -.27].map(k => tone(pal.head, k)),
    sleeve: [pal.sleeve, tone(pal.sleeve, .19), tone(pal.sleeve, -.17)],
    body: [pal.body, pal.edge],
    cape: [pal.capeD, tone(pal.capeL, .14), tone(pal.capeL, -.08), pal.capeL,
      tone(pal.capeL, -.19), tone(pal.capeD, -.13), tone(pal.capeD, -.06),
      tone(pal.capeD, -.21), tone(pal.capeD, -.16), tone(pal.capeD, -.24)],
    shoe: [pal.shoeD, pal.shoeL, tone(pal.shoeL, -.14), tone(pal.shoeD, -.16), tone(pal.shoeD, -.33)],
    mitt: [tone(pal.mitt, -.19), pal.mitt, tone(pal.mitt, -.32)],
    gem: [pal.gemEdge, pal.gemL, pal.gemHi, pal.gemR, tone(pal.gemR, -.17), tone(pal.gemEdge, -.17)],
  };
}

type Facets = ReturnType<typeof facets>;
const palettes = new WeakMap<Palette, Facets>();

function paintFor(pal: Palette) {
  let paint = palettes.get(pal);
  if (!paint) {
    paint = facets(pal);
    palettes.set(pal, paint);
  }
  return paint;
}

function plane(c: Ctx, color: string, points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function head(c: Ctx, paint: Facets, look: Look) {
  const h = paint.head, g = paint.gem;
  // From behind, the crown covers the lower tip of the crystal.
  if (!look.figure) {
    plane(c, g[0], [372,82, 490,238, 478,283, 266,283, 251,237]);
    plane(c, g[1], [372,82, 371,183, 251,237]);
    plane(c, g[2], [372,82, 350,182, 287,216]);
    plane(c, g[3], [372,82, 490,238, 371,183]);
    plane(c, g[4], [372,82, 446,204, 490,238, 371,183]);
    plane(c, g[5], [371,183, 490,238, 478,283, 371,239]);
  }

  if (look.figure?.egg) {
    plane(c, h[0], [371,224, 457,248, 532,320, 574,422, 572,505, 527,560,
      454,585, 371,593, 272,585, 195,551, 162,497, 166,418, 212,319, 283,249]);
    plane(c, h[4], [371,224, 312,282, 283,427, 166,418, 212,319, 283,249]);
    plane(c, h[5], [371,224, 457,248, 532,320, 465,376, 283,427, 312,282]);
    plane(c, h[8], [532,320, 574,422, 572,505, 515,534, 465,376]);
    plane(c, h[6], [283,427, 465,376, 515,534, 344,569]);
    plane(c, h[10], [166,418, 283,427, 344,569, 195,551, 162,497]);
    plane(c, h[13], [195,551, 344,569, 515,534, 572,505, 527,560, 454,585, 371,593, 272,585]);
    return;
  }

  plane(c, h[0], [372,222, 423,243, 463,268, 505,307, 546,353, 578,419, 600,485,
    586,524, 555,554, 511,574, 446,584, 376,593, 313,591, 249,582, 199,567, 176,554,
    139,524, 130,487, 158,421, 190,370, 224,324, 268,279, 323,243]);
  plane(c, h[1], [372,222, 289,309, 224,324, 268,279, 323,243]);
  plane(c, h[2], [372,222, 427,331, 289,309]);
  plane(c, h[3], [372,222, 423,243, 463,268, 507,315, 506,356, 427,331]);
  plane(c, h[4], [224,324, 289,309, 187,471, 158,421, 190,370]);
  plane(c, h[5], [289,309, 427,331, 347,470, 187,471]);
  plane(c, h[6], [427,331, 506,356, 548,475, 497,512, 347,470]);
  plane(c, h[7], [507,315, 546,353, 578,419, 548,475, 506,356]);
  plane(c, h[8], [578,419, 600,485, 548,475]);
  plane(c, h[9], [158,421, 187,471, 139,524, 130,487]);
  plane(c, h[10], [187,471, 347,470, 272,576, 244,570]);
  plane(c, h[11], [187,471, 244,570, 176,554, 139,524]);
  plane(c, h[12], [347,470, 497,512, 430,576, 272,576]);
  plane(c, h[13], [497,512, 548,475, 600,485, 586,524, 555,554, 511,574, 430,576]);
  plane(c, h[14], [176,554, 244,570, 272,576, 430,576, 511,574, 446,584, 376,593,
    313,591, 249,582, 199,567]);
}

function cape(c: Ctx, pose: Pose2D['cape'], colors: Facets['cape']) {
  const { tipL, tipR, mid, spread } = pose;
  const facet = (color: string, points: number[]) => {
    const moved = [];
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i], y = points[i + 1], side = (x - CENTER) / 227;
      const hem = Math.max(0, (y - 600) / 180);
      const lift = mid * (1 - Math.abs(side)) + (side < 0 ? tipL : tipR) * Math.abs(side);
      moved.push(x + side * spread * hem * ART_UNIT, y + lift * hem * ART_UNIT);
    }
    plane(c, color, moved);
  };
  facet(colors[0], [230,577, 491,580, 595,746, 558,775, 520,784, 466,749, 360,780, 260,760, 207,776, 145,758]);
  facet(colors[1], [236,588, 307,604, 263,725, 145,758]);
  facet(colors[2], [307,604, 369,616, 361,770, 263,725]);
  facet(colors[3], [369,616, 432,606, 465,737, 361,770]);
  facet(colors[4], [432,606, 492,584, 595,746, 524,765, 465,737]);
  facet(colors[5], [145,758, 263,725, 260,760, 207,776]);
  facet(colors[6], [263,725, 361,770, 260,760]);
  facet(colors[7], [361,770, 465,737, 466,749, 360,780]);
  facet(colors[8], [465,737, 524,765, 595,746, 558,775, 520,784, 466,749]);
  plane(c, colors[9], [227,576, 302,583, 378,589, 454,580, 498,577, 490,598, 433,611,
    375,618, 314,610, 258,598]);
}

function boot(c: Ctx, sole: Pt, side: number, tilt: number, colors: Facets['shoe']) {
  c.save();
  c.translate(sole.x, sole.y);
  c.scale(side, 1);
  c.rotate(tilt);
  plane(c, colors[0], [-46,-77, -21,-90, 28,-83, 52,-65, 47,-24, 27,-7, -12,0, -49,-16, -66,-36]);
  plane(c, colors[1], [-46,-77, -21,-90, 28,-83, 52,-65, 18,-53, -28,-62]);
  plane(c, colors[2], [-46,-77, -28,-62, -38,-31, -66,-36]);
  plane(c, colors[3], [18,-53, 52,-65, 47,-24, 27,-7, -12,0, -38,-31]);
  plane(c, colors[4], [-28,-62, 18,-53, 27,-7, -12,0, -38,-31]);
  c.restore();
}

// Give both halves of the leg their own axis. Overlap at the knee so it stays solid at deep bends.
function limb(c: Ctx, from: Pt, to: Pt, width: number, colors: Facets['sleeve']) {
  const dx = to.x - from.x, dy = to.y - from.y, length = Math.hypot(dx, dy);
  const x = width * dy / length, y = -width * dx / length;
  plane(c, colors[0], [from.x - x, from.y - y, from.x + x, from.y + y, to.x + x, to.y + y, to.x - x, to.y - y]);
  plane(c, x > 0 ? colors[1] : colors[2], [from.x - x, from.y - y, from.x, from.y, to.x, to.y, to.x - x, to.y - y]);
}

function leg(c: Ctx, side: number, foot: Foot, pose: Pose2D, paint: Facets) {
  const { depth = 0, stance = 0 } = pose.crouch ?? {};
  const lift = foot.lift * ART_UNIT;
  const sole = {
    x: CENTER + side * (69 + stance * 66 + lift * .14) + foot.dx * ART_UNIT,
    y: GROUND - lift,
  };
  const ankle = { x: sole.x, y: sole.y - 61 };
  const hip = { x: CENTER + side * 67, y: GROUND - 204 };
  if (pose.crouch) hip.y = GROUND - 204 * pose.sy - pose.dy * ART_UNIT;
  const knee = {
    x: CENTER + side * (75 + 142 * depth + lift * .26),
    y: GROUND - 137 - 16 * depth - lift * .42,
  };
  limb(c, hip, knee, 42, paint.sleeve);
  limb(c, knee, ankle, 40, paint.sleeve);
  plane(c, paint.sleeve[0], [knee.x - 43,knee.y - 10, knee.x - 24,knee.y - 34, knee.x + 20,knee.y - 32,
    knee.x + 42,knee.y - 8, knee.x + 24,knee.y + 24, knee.x - 24,knee.y + 26]);
  boot(c, sole, side, -(foot.tilt ?? 0) + foot.lift * 1.65, paint.shoe);
}

function arm(c: Ctx, side: number, hand: Pt, paint: Facets) {
  c.save();
  const x = CENTER + hand.x * ART_UNIT, y = GROUND + hand.y * ART_UNIT;
  const shoulderX = CENTER + side * 157, shoulderY = 600;
  const dx = shoulderX - x, dy = shoulderY - y;
  c.translate(x, y);
  c.rotate(Math.atan2(dx, -dy));
  const sleeve = Math.hypot(dx, dy);
  plane(c, paint.sleeve[0], [-32,-sleeve, 12,-sleeve-4, 36,-sleeve+14, 43,-32, 11,-18, -35,-31]);
  plane(c, paint.sleeve[1], [-32,-sleeve, 12,-sleeve-4, 17,-39, -35,-31]);
  plane(c, paint.mitt[0], [-34,-37, 11,-45, 41,-29, 47,9, 24,34, -15,36, -44,17, -49,-7]);
  plane(c, paint.mitt[1], [-34,-37, 11,-45, 37,-27, 4,-11, -49,-7]);
  plane(c, paint.mitt[2], [4,-11, 37,-27, 47,9, 24,34, -15,36]);
  c.restore();
}

/** The rear-view low-poly mascot follows the same poses, equipment and frame anchors as the flat puppet. */
export function drawFacetedMascot(c: Ctx, pose: Pose2D, look: Look = DEFAULT_LOOK, t = 0) {
  const paint = paintFor(look.pal);
  const cy = -(.45 * pose.sy + pose.dy);
  look.hat?.behind?.(c, cy);
  look.effect?.back?.(c, t, cy);
  for (const dust of pose.fx?.dust ?? []) if (!dust.front) puff(c, dust);
  c.save();

  const legs = () => {
    const raisedLeft = pose.footL.lift > pose.footR.lift;
    leg(c, raisedLeft ? -1 : 1, raisedLeft ? pose.footL : pose.footR, pose, paint);
    leg(c, raisedLeft ? 1 : -1, raisedLeft ? pose.footR : pose.footL, pose, paint);
  };

  if (pose.crouch) {
    c.save(); c.scale(1 / ART_UNIT, 1 / ART_UNIT); c.translate(-CENTER, -GROUND);
    legs();
    c.restore();
    c.translate(0, -pose.dy);
  }
  c.rotate(pose.rot);
  c.scale(pose.sx / ART_UNIT, pose.sy / ART_UNIT);
  c.translate(-CENTER, -GROUND);
  if (!pose.crouch) {
    legs();
    c.translate(0, -pose.dy * ART_UNIT);
  }

  const hipRaise = 50 * (pose.crouch?.depth ?? 0);
  plane(c, paint.body[0], [246,632, 475,629, 499,737, 447,791 - hipRaise, 368,816 - hipRaise, 284,790 - hipRaise, 242,748]);
  plane(c, paint.body[1], [246,632, 475,629, 499,737, 447,791 - hipRaise, 368,816 - hipRaise, 400,749]);
  arm(c, -1, pose.handL, paint);
  arm(c, 1, pose.handR, paint);
  if (!look.figure?.capeless) cape(c, pose.cape, paint.cape);

  c.save();
  c.translate(CENTER, GROUND); c.scale(ART_UNIT, ART_UNIT);
  look.figure?.arm?.(c, -1, pose.handL.x, pose.handL.y);
  look.figure?.arm?.(c, 1, pose.handR.x, pose.handR.y);
  look.figure?.back?.(c, t, pose.crouch?.depth);
  c.restore();

  c.translate(CENTER + pose.head.dx * ART_UNIT, NECK - pose.head.dy * ART_UNIT);
  c.rotate(pose.head.rot);
  const keep = pose.headKeep ?? 0;
  c.scale(1 + keep * (1 / pose.sx - 1), 1 + keep * (1 / pose.sy - 1));
  c.translate(-CENTER, -NECK);
  head(c, paint, look);
  c.translate(CENTER, GROUND + 32); c.scale(ART_UNIT, ART_UNIT);
  look.figure?.head?.(c, t);
  look.hat?.draw(c);
  c.restore();
  for (const dust of pose.fx?.dust ?? []) if (dust.front) puff(c, dust);
  look.effect?.front?.(c, t, cy);
}
