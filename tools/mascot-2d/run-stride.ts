import type { Pose2D, Pt } from '../../src/render/flat/puppet.js';

interface Step {
  lift: number;
  spread: number;
  bend: number;
  tilt: number;
  sole: number;
}

// The right foot pushes off, folds, swings through, then takes weight. The left is half a loop behind.
const STRIDE: readonly Step[] = [
  { lift: .005, spread: .003, bend: .11, tilt: .05, sole: .26 },
  { lift: .026, spread: .013, bend: .34, tilt: .18, sole: .55 },
  { lift: .062, spread: .022, bend: .68, tilt: .24, sole: .81 },
  { lift: .083, spread: .019, bend: 1, tilt: .17, sole: .91 },
  { lift: .097, spread: .010, bend: .84, tilt: .04, sole: .85 },
  { lift: .089, spread: .002, bend: .55, tilt: -.12, sole: .64 },
  { lift: .077, spread: -.007, bend: .30, tilt: -.20, sole: .36 },
  { lift: .030, spread: -.004, bend: .13, tilt: -.12, sole: .23 },
  { lift: 0, spread: 0, bend: .04, tilt: -.07, sole: .18 },
  { lift: 0, spread: .001, bend: .06, tilt: -.035, sole: .19 },
  { lift: 0, spread: .002, bend: .08, tilt: 0, sole: .20 },
  { lift: 0, spread: .003, bend: .08, tilt: 0, sole: .20 },
  { lift: 0, spread: .004, bend: .07, tilt: .025, sole: .21 },
  { lift: 0, spread: .004, bend: .06, tilt: .04, sole: .22 },
  { lift: 0, spread: .004, bend: .07, tilt: .06, sole: .24 },
  { lift: 0, spread: .004, bend: .08, tilt: .07, sole: .25 },
];

const clonePoint = ({ x, y }: Pt, dx: number, dy: number) => ({ x: x + dx, y: y + dy });

function polygon(c: CanvasRenderingContext2D, color: string, points: readonly Pt[]) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) c.lineTo(point.x, point.y);
  c.closePath();
  c.fill();
}

const bootOutline: readonly Pt[] = [
  { x: -.058, y: -.015 }, { x: -.040, y: -.035 }, { x: .024, y: -.040 }, { x: .056, y: -.022 },
  { x: .061, y: .025 }, { x: .041, y: .048 }, { x: -.017, y: .053 }, { x: -.054, y: .037 },
];

function bootGround(angle: number, width: number, height: number) {
  return Math.max(...bootOutline.map(p => p.x * width * Math.sin(angle) + p.y * height * Math.cos(angle)));
}

function leg(c: CanvasRenderingContext2D, side: number, step: Step, bob: number) {
  const stance = side > 0 ? .064 : .081;
  const hip = { x: side * stance, y: -.205 - bob };
  const x = side * (stance + step.spread);
  const angle = step.tilt * side;
  const soleLine = .037 - step.sole * .047;
  // Match the reference boot's planted size, then show its taller sole as it turns toward the camera.
  const soleTurn = Math.max(0, (step.sole - .2) / .71);
  const bootWidth = 1.025 + soleTurn * .045;
  const bootHeight = 1.025 + soleTurn * .34;
  const ground = bootGround(angle, bootWidth, bootHeight);
  const ankle = { x, y: -step.lift - ground };
  const knee = { x: side * (stance + .007 + step.bend * .027), y: (hip.y + ankle.y) / 2 - .026 * step.bend };

  drawLeg(c, hip, knee, ankle, angle, bootWidth, bootHeight, soleLine);
}

function drawLeg(c: CanvasRenderingContext2D, hip: Pt, knee: Pt, ankle: Pt, angle: number,
  bootWidth: number, bootHeight: number, soleLine: number) {
  // Join the thigh and shin at the knee. The ankle moves with the boot as a separate, rigid piece.
  const a = clonePoint(hip, -.052, -.012), b = clonePoint(hip, .052, -.013);
  const d = clonePoint(knee, -.052, 0), e = clonePoint(knee, .054, .008);
  const f = clonePoint(ankle, -.047, -.017), g = clonePoint(ankle, .049, -.016);
  polygon(c, '#e7d7d7', [a, b, e, g, f, d]);
  polygon(c, '#f6e9e9', [a, clonePoint(hip, .010, -.014), knee, ankle, f, d]);
  polygon(c, '#cbb9ba', [b, e, g, ankle, knee]);
  drawBoot(c, ankle, angle, bootWidth, bootHeight, soleLine);
}

function drawBoot(c: CanvasRenderingContext2D, ankle: Pt, angle: number,
  bootWidth: number, bootHeight: number, soleLine: number) {
  const outline = bootOutline;
  c.save();
  c.translate(ankle.x, ankle.y);
  c.rotate(angle);
  c.scale(bootWidth, bootHeight);
  polygon(c, '#c92127', outline);
  polygon(c, '#f8323b', [outline[0], outline[1], outline[2], { x: .024, y: soleLine }, { x: -.032, y: soleLine }]);
  polygon(c, '#af171e', [outline[2], outline[3], outline[4], { x: .034, y: soleLine + .007 }, { x: .024, y: soleLine }]);
  polygon(c, '#901219', [{ x: -.032, y: soleLine }, { x: .024, y: soleLine }, { x: .054, y: soleLine + .011 },
    outline[5], outline[6], outline[7]]);
  c.restore();
}

/** The stance foot stays on the ground while the trailing boot rolls to show its sole. */
export function drawRunStride(c: CanvasRenderingContext2D, frame: number, pose: Pose2D) {
  const right = STRIDE[frame % STRIDE.length];
  const left = STRIDE[(frame + STRIDE.length / 2) % STRIDE.length];
  const order = right.lift > left.lift ? [[-1, left], [1, right]] as const : [[1, right], [-1, left]] as const;
  for (const [side, step] of order) leg(c, side, step, pose.dy);
}

function drawCrouchLimb(c: CanvasRenderingContext2D, from: Pt, to: Pt, topWidth: number, bottomWidth: number) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  const nx = dy / length, ny = -dx / length;
  const a = clonePoint(from, -nx * topWidth, -ny * topWidth);
  const b = clonePoint(from, nx * topWidth, ny * topWidth);
  const d = clonePoint(to, -nx * bottomWidth, -ny * bottomWidth);
  const e = clonePoint(to, nx * bottomWidth, ny * bottomWidth);
  polygon(c, '#e7d7d7', [a, b, e, d]);
  polygon(c, nx > 0 ? '#f6e9e9' : '#cbb9ba', [a, from, to, d]);
}

export function drawCrouchLegs(c: CanvasRenderingContext2D, depth: number, stance: number, hipOverlap: number) {
  for (const side of [-1, 1]) {
    const angle = -.08 * side * stance;
    const size = 1.025;
    const hip = { x: side * .074, y: -.205 + .121 * depth - hipOverlap };
    const knee = { x: side * (.083 + .126 * depth), y: -.127 + .007 * depth };
    const ankle = { x: side * (.074 + .079 * stance), y: -bootGround(angle, size, size) };
    drawCrouchLimb(c, hip, knee, .050, .039);
    drawCrouchLimb(c, knee, ankle, .042, .046);
    polygon(c, '#e7d7d7', [clonePoint(knee, -.036, -.021), clonePoint(knee, -.010, -.037),
      clonePoint(knee, .029, -.030), clonePoint(knee, .042, -.006), clonePoint(knee, .021, .029),
      clonePoint(knee, -.022, .033), clonePoint(knee, -.042, .010)]);
    drawBoot(c, ankle, angle, size, size, .024);
  }
}
