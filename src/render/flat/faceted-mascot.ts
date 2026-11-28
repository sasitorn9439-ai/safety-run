import type { Ctx } from '../draw.js';
import type { Foot, Pose2D, Pt } from './puppet.js';
import { puff } from './slide.js';

// The vertices use the left panel of the character reference, with the feet as the game anchor.
const ART_UNIT = 900;
const CENTER = 370;
const GROUND = 957;
const NECK = 587;

function plane(c: Ctx, color: string, points: number[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
}

function head(c: Ctx) {
  // From behind, the white crown covers the lower tip of the red crystal.
  plane(c, '#c41d25', [372,82, 490,238, 478,283, 266,283, 251,237]);
  plane(c, '#f9414a', [372,82, 371,183, 251,237]);
  plane(c, '#ff515a', [372,82, 350,182, 287,216]);
  plane(c, '#df242c', [372,82, 490,238, 371,183]);
  plane(c, '#b8141c', [372,82, 446,204, 490,238, 371,183]);
  plane(c, '#a31218', [371,183, 490,238, 478,283, 371,239]);

  plane(c, '#e8d9d9', [372,222, 423,243, 463,268, 505,307, 546,353, 578,419, 600,485,
    586,524, 555,554, 511,574, 446,584, 376,593, 313,591, 249,582, 199,567, 176,554,
    139,524, 130,487, 158,421, 190,370, 224,324, 268,279, 323,243]);
  plane(c, '#fff6f6', [372,222, 289,309, 224,324, 268,279, 323,243]);
  plane(c, '#faeeee', [372,222, 427,331, 289,309]);
  plane(c, '#f4e7e7', [372,222, 423,243, 463,268, 507,315, 506,356, 427,331]);
  plane(c, '#fffbfa', [224,324, 289,309, 187,471, 158,421, 190,370]);
  plane(c, '#f9eded', [289,309, 427,331, 347,470, 187,471]);
  plane(c, '#ece0e0', [427,331, 506,356, 548,475, 497,512, 347,470]);
  plane(c, '#e2d4d4', [507,315, 546,353, 578,419, 548,475, 506,356]);
  plane(c, '#d9cbcc', [578,419, 600,485, 548,475]);
  plane(c, '#f2e5e5', [158,421, 187,471, 139,524, 130,487]);
  plane(c, '#ecdfdf', [187,471, 347,470, 272,576, 244,570]);
  plane(c, '#e2d3d3', [187,471, 244,570, 176,554, 139,524]);
  plane(c, '#e3d4d4', [347,470, 497,512, 430,576, 272,576]);
  plane(c, '#d0bfc0', [497,512, 548,475, 600,485, 586,524, 555,554, 511,574, 430,576]);
  plane(c, '#cdb5b7', [176,554, 244,570, 272,576, 430,576, 511,574, 446,584, 376,593,
    313,591, 249,582, 199,567]);
}

function cape(c: Ctx, pose: Pose2D['cape']) {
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
  facet('#8e161a', [230,577, 491,580, 595,746, 558,775, 520,784, 466,749, 360,780, 260,760, 207,776, 145,758]);
  facet('#ef3941', [236,588, 307,604, 263,725, 145,758]);
  facet('#d72b33', [307,604, 369,616, 361,770, 263,725]);
  facet('#e9363f', [369,616, 432,606, 465,737, 361,770]);
  facet('#c82931', [432,606, 492,584, 595,746, 524,765, 465,737]);
  facet('#a91e24', [145,758, 263,725, 260,760, 207,776]);
  facet('#ba1f27', [263,725, 361,770, 260,760]);
  facet('#9f1b21', [361,770, 465,737, 466,749, 360,780]);
  facet('#a61a21', [465,737, 524,765, 595,746, 558,775, 520,784, 466,749]);
  plane(c, '#a6161c', [227,576, 302,583, 378,589, 454,580, 498,577, 490,598, 433,611,
    375,618, 314,610, 258,598]);
}

function leg(c: Ctx, side: number, foot: Foot) {
  c.save();
  c.translate(CENTER + side * (59 + foot.lift * 220) + foot.dx * ART_UNIT, GROUND - foot.lift * ART_UNIT);
  c.scale(side, 1);
  c.rotate(-(foot.tilt ?? 0) + foot.lift * 2.2);
  plane(c, '#ecdfdf', [-53,-216, 46,-205, 38,-76, 13,-58, -43,-79]);
  plane(c, '#f5e8e8', [-53,-216, 6,-193, 13,-58, -43,-79]);
  plane(c, '#d9c9c9', [6,-193, 46,-205, 38,-76, 13,-58]);
  plane(c, '#ba1e26', [-46,-77, -21,-90, 28,-83, 52,-65, 47,-24, 27,-7, -12,0, -49,-16, -66,-36]);
  plane(c, '#e4313a', [-46,-77, -21,-90, 28,-83, 52,-65, 18,-53, -28,-62]);
  plane(c, '#cb252d', [-46,-77, -28,-62, -38,-31, -66,-36]);
  plane(c, '#a2171e', [18,-53, 52,-65, 47,-24, 27,-7, -12,0, -38,-31]);
  plane(c, '#881219', [-28,-62, 18,-53, 27,-7, -12,0, -38,-31]);
  c.restore();
}

function arm(c: Ctx, side: number, hand: Pt) {
  c.save();
  const x = CENTER + hand.x * ART_UNIT, y = GROUND + hand.y * ART_UNIT;
  const shoulderX = CENTER + side * 157, shoulderY = 600;
  const dx = shoulderX - x, dy = shoulderY - y;
  c.translate(x, y);
  c.rotate(Math.atan2(dx, -dy));
  const sleeve = Math.hypot(dx, dy);
  plane(c, '#e7d8d9', [-32,-sleeve, 12,-sleeve-4, 36,-sleeve+14, 43,-32, 11,-18, -35,-31]);
  plane(c, '#fbefef', [-32,-sleeve, 12,-sleeve-4, 17,-39, -35,-31]);
  plane(c, '#be2027', [-34,-37, 11,-45, 41,-29, 47,9, 24,34, -15,36, -44,17, -49,-7]);
  plane(c, '#e6333d', [-34,-37, 11,-45, 37,-27, 4,-11, -49,-7]);
  plane(c, '#a91820', [4,-11, 37,-27, 47,9, 24,34, -15,36]);
  c.restore();
}

/** Rear-view artwork, with the same 2D pivots and grounded feet as the default puppet. */
export function drawFacetedMascot(c: Ctx, pose: Pose2D) {
  for (const dust of pose.fx?.dust ?? []) if (!dust.front) puff(c, dust);
  c.save();
  c.rotate(pose.rot);
  c.scale(pose.sx / ART_UNIT, pose.sy / ART_UNIT);
  c.translate(-CENTER, -GROUND - pose.dy * ART_UNIT);

  c.save();
  c.translate(0, pose.dy * ART_UNIT);
  const raisedLeft = pose.footL.lift > pose.footR.lift;
  leg(c, raisedLeft ? -1 : 1, raisedLeft ? pose.footL : pose.footR);
  leg(c, raisedLeft ? 1 : -1, raisedLeft ? pose.footR : pose.footL);
  c.restore();
  plane(c, '#ddcecf', [246,632, 475,629, 499,737, 447,791, 368,816, 284,790, 242,748]);
  plane(c, '#c9b6b8', [246,632, 475,629, 499,737, 447,791, 368,816, 400,749]);
  arm(c, -1, pose.handL);
  arm(c, 1, pose.handR);
  cape(c, pose.cape);

  c.translate(CENTER + pose.head.dx * ART_UNIT, NECK - pose.head.dy * ART_UNIT);
  c.rotate(pose.head.rot);
  const keep = pose.headKeep ?? 0;
  c.scale(1 + keep * (1 / pose.sx - 1), 1 + keep * (1 / pose.sy - 1));
  c.translate(-CENTER, -NECK);
  head(c);
  c.restore();
  for (const dust of pose.fx?.dust ?? []) if (dust.front) puff(c, dust);
}
