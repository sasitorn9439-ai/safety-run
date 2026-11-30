/**
 * The mascot sets the game can draw, rasterised to a texture per frame at the size the screen needs:
 *   'flat'    the customisable 2D mascot with low-poly shading, drawn by code (src/render/flat/), the default
 *   'smooth'  the stubby mascot as smooth outlined curves   (assets/mascot-vector/vector.json)
 *   'pixel'   the stubby mascot as exact pixel rectangles   (assets/mascot-pixel/vector.json)
 *   'low-poly' the original mascot drawn with flat polygon faces (assets/mascot-low-poly/)
 * Each set says how many frames it has and which ranges are takeoff/rise/…/recover (FrameConfig), so the frame picker is generic.
 */
import { DEFAULT_LOOK } from '../cosmetics/skins.js';
import { ringPhase } from '../cosmetics/effects.js';
import type { Look } from '../cosmetics/types.js';
import type { Ctx } from './draw.js';
import { DEFAULT_SLIDE, type SlideId } from './flat/ids.js';
import type { MascotVariant } from './flat/mascot-variant.js';
import type { FrameConfig, PixelAnim, Range } from './pixel-frames.js';
import type { Art } from './sprites.js';

export type MascotStyle = 'flat' | 'smooth' | 'pixel' | 'low-poly';

export interface MascotSet {
  style: MascotStyle;
  cfg: FrameConfig;
  /** pixel art must not be smoothed when it is drawn */ crisp: boolean;
  count(anim: PixelAnim): number;
  /** how to rasterise for a lane width of `base` device pixels (the Art scale) */ scaleFor(base: number): number;
  /** `look` dresses the flat set (default: `look` below); the other sets ignore it */
  art(anim: PixelAnim, i: number, scale: number, look?: Look): Art;
  /** what the flat mascot wears (the other sets ignore it); change it through the renderer's setLook so the frames are redrawn */
  look: Look;
  /**
   * Frame `i` of RING_FRAMES of the rings `look` wears (Effect.ring), the half behind the mascot or the half in front, anchored at
   * the feet like the mascot frames. Null when it wears none (and always for the sets other than flat).
   */
  ring(look: Look, i: number, front: boolean, scale: number): Art | null;
}

/** frames of a ring's sweep (Effect.ring); the renderer picks one by time, RING_MS a loop */
export const RING_FRAMES = 24;
/** which ring frame to show at time `now` (ms) */
export const ringFrame = (now: number) => Math.floor(ringPhase(now) * RING_FRAMES) % RING_FRAMES;
/** the ring frames' box around the feet, for a standing body (cy −0.45): wide enough for the ring, from above the head to the ankles */
const RING_BOX: Art['box'] = [-.52, -1.12, .52, .02];

/**
 * The flat frames' cell, in game units around the feet: the 384 px cell they were designed in (300 px per unit, feet at 192, 330),
 * taller when a hat sits on the crystal, wider and deeper when an effect surrounds the body. Only the paint changes; the anchor
 * (the feet) stays put, so the mascot stands and moves exactly where it always does.
 */
export function flatBox(look: Look): Art['box'] {
  const top = Math.min(look.hat ? -1.5 : -330 / 300, look.effect ? -Math.max(1.42, look.effect.above ?? 0) : 0);
  return look.effect ? [-.75, top, .75, Math.max(.34, look.effect.below ?? 0)] : [-192 / 300, top, 192 / 300, 54 / 300];
}

type Layer = [fill: string, d: string, stroke?: string, strokeWidth?: number];
type Frames = Record<PixelAnim, Layer[][]>;
const ANIMS: PixelAnim[] = ['idle', 'run', 'jump', 'slide'];

function configFrom(counts: Record<PixelAnim, number>, tags: Record<string, Range>, idleMs: number): FrameConfig {
  const t = (k: string) => tags[k] as Range;
  return {
    idle: counts.idle, idleMs, run: counts.run, metresPerLoop: 6.28,
    jump: { takeoff: t('takeoff'), rise: t('rise'), apex: t('apex'), fall: t('fall'), land: t('land') },
    slide: { drop: t('drop'), hold: t('hold'), recover: t('recover') },
  };
}

const paths = new Map<Layer[], Path2D[]>();
const pathsOf = (layers: Layer[]) => {
  let p = paths.get(layers);
  if (!p) { p = layers.map(l => new Path2D(l[1])); paths.set(layers, p); }
  return p;
};

interface Vector { cell: { w: number; h: number }; anchor: { x: number; y: number }; unit: number; animations: Frames }
interface Meta { animations: Record<string, { frames: number; tags: Record<string, Range> }> }

async function loadVector(style: 'smooth' | 'pixel'): Promise<MascotSet> {
  const [vec, meta] = (style === 'pixel'
    ? await Promise.all([import('../../assets/mascot-pixel/vector.json'), import('../../assets/mascot-pixel/mascot.json')])
    : await Promise.all([import('../../assets/mascot-vector/vector.json'), import('../../assets/mascot-vector/mascot.json')])
  ).map(m => m.default) as unknown as [Vector, Meta];
  const m = meta.animations;
  const tags = { ...m.jump!.tags, ...m.slide!.tags };
  const counts = Object.fromEntries(ANIMS.map(a => [a, vec.animations[a].length])) as Record<PixelAnim, number>;
  return {
    style, crisp: style === 'pixel', cfg: configFrom(counts, tags, 166), look: DEFAULT_LOOK,
    count: a => vec.animations[a].length, ring: () => null,
    // pixel art: a whole number of texture pixels per art pixel (no seams, no uneven pixels); smooth: simply 1:1
    scaleFor: base => { if (style === 'smooth') return 1; const k = Math.max(1, Math.round(base / vec.unit)); return vec.unit * k / base; },
    art(anim, i, scale) {
      const layers = vec.animations[anim][i]!;
      return {
        box: [-vec.anchor.x / vec.unit, -vec.anchor.y / vec.unit, (vec.cell.w - vec.anchor.x) / vec.unit, (vec.cell.h - vec.anchor.y) / vec.unit],
        draw(c: Ctx, u: number) {
          const k = u / vec.unit;                        // pixels per art unit
          const ps = pathsOf(layers);                     // built on first draw
          c.save(); c.scale(k, k); c.translate(-vec.anchor.x, -vec.anchor.y);
          c.lineJoin = 'round'; c.lineCap = 'round';
          layers.forEach(([fill, , stroke, sw], j) => {
            if (fill && fill !== 'none') { c.fillStyle = fill; c.fill(ps[j]!); }
            if (stroke) { c.strokeStyle = stroke; c.lineWidth = sw ?? 1; c.stroke(ps[j]!); }
          });
          c.restore();
        },
        scale, mips: false,
      };
    },
  };
}

async function loadFlat(slide: SlideId): Promise<MascotSet> {
  const [{ animsWith }, { drawPuppet }, { drawFacetedMascot }, { drawSideSlide }, { crouchMotion }] = await Promise.all([
    import('./flat/anims.js'), import('./flat/puppet.js'), import('./flat/faceted-mascot.js'),
    import('./flat/slide.js'), import('./flat/slides.js'),
  ]);
  const sets = animsWith(slide);
  const by = Object.fromEntries(sets.map(a => [a.name, a])) as Record<PixelAnim, (typeof sets)[number]>;
  const counts = Object.fromEntries(ANIMS.map(a => [a, by[a].frames])) as Record<PixelAnim, number>;
  const tags = { ...by.jump.tags, ...by.slide.tags } as Record<string, Range>;
  const set: MascotSet = {
    style: 'flat', crisp: false, cfg: configFrom(counts, tags, 100), look: DEFAULT_LOOK,
    count: a => by[a].frames, scaleFor: () => 1,
    art(anim, i, scale, worn) {
      const look = worn ?? set.look, t = i / by[anim].frames;
      const vector = look.figure?.vector, frame = vector?.frames?.[anim][i];
      if (frame) {
        const f = frame.box, box = flatBox(look);
        const depth = anim === 'slide' ? crouchMotion(i).depth : 0;
        const fig = look.figure?.fit;
        const fit = fig && { shoulder: fig.shoulder + (fig.slide - fig.shoulder) * depth, size: fig.size };
        return {
          box: [Math.min(box[0], f[0]), Math.min(box[1], f[1]), Math.max(box[2], f[2]), Math.max(box[3], f[3])],
          draw(c, u) {
            const cy = -.45 + .14 * depth;
            c.save(); c.scale(u, u); look.effect?.back?.(c, t, cy, fit); c.restore();
            frame.draw(c, u);
            c.save(); c.scale(u, u); look.effect?.front?.(c, t, cy, fit); c.restore();
          },
          scale, mips: false,
        };
      }
      if (vector && !vector.frames) void vector.load();
      const pose = by[anim].pose(i);
      return {
        box: flatBox(look),
        draw(c: Ctx, u: number) {
          c.save(); c.scale(u, u);
          if ('side' in pose) drawSideSlide(c, pose.side, look, t);
          else if (vector) drawPuppet(c, pose, look, t);
          else if (anim === 'jump') {
            const raisedHand = ({ x, y }: typeof pose.handL) => ({
              x: Math.sign(x) * (.213 + (Math.abs(x) - .213) * .73),
              y: -.286 + (y + .286) * .42,
            });
            drawFacetedMascot(c, { ...pose, handL: raisedHand(pose.handL), handR: raisedHand(pose.handR) }, look, t);
          } else drawFacetedMascot(c, pose, look, t);
          c.restore();
        },
        scale, mips: false,
      };
    },
    ring(look, i, front, scale) {
      const ring = look.effect?.ring;
      if (!ring) return null;
      const draw = front ? ring.front : ring.back, t = i / RING_FRAMES;
      return { box: RING_BOX, draw(c: Ctx, u: number) { c.save(); c.scale(u, u); draw(c, t, -.45); c.restore(); }, scale, mips: false };
    },
  };
  return set;
}

async function loadLowPoly(variant?: MascotVariant): Promise<MascotSet> {
  const { default: manifest } = await import('../../assets/mascot-low-poly/mascot.json');
  const urls = import.meta.glob<string>(['../../assets/mascot-low-poly/*/*.png', '../../assets/mascot-low-poly/options/*/*/*.png'], { eager: true, query: '?url', import: 'default' });
  const folder = variant ? `options/${variant}/` : '';
  const size = (window.devicePixelRatio || 1) > 1.75 ? '384' : '256';
  const { unit, anchor, cell } = manifest.variants[size];
  const { animations } = manifest;
  const sheets = new Map(await Promise.all(ANIMS.map(async anim => {
    const sheet = new Image();
    sheet.src = urls[`../../assets/mascot-low-poly/${folder}${size}/${animations[anim].image}`];
    await sheet.decode();
    return [anim, sheet] as const;
  })));
  const range = (frames: number[]): Range => [frames[0], frames[1]];
  const tags = Object.fromEntries(Object.entries({ ...animations.jump.tags, ...animations.slide.tags }).map(([key, value]) => [key, range(value)]));
  const counts = { idle: animations.idle.frames, run: animations.run.frames, jump: animations.jump.frames, slide: animations.slide.frames };
  const box: Art['box'] = [-anchor.x / unit, -anchor.y / unit, (cell.w - anchor.x) / unit, (cell.h - anchor.y) / unit];

  return {
    style: 'low-poly', crisp: false, cfg: configFrom(counts, tags, 1000 / animations.idle.fps), look: DEFAULT_LOOK,
    count: anim => counts[anim], scaleFor: () => 1, ring: () => null,
    art(anim, i, scale) {
      const { cols } = animations[anim];
      const x = (i % cols) * cell.w, y = Math.floor(i / cols) * cell.h;
      return { box, scale, mips: false, draw(c, u) {
        const k = u / unit;
        c.drawImage(sheets.get(anim)!, x, y, cell.w, cell.h, -anchor.x * k, -anchor.y * k, cell.w * k, cell.h * k);
      } };
    },
  };
}

/** Loads a set on demand (each is its own chunk), so devices that don't use it never download it. `slide` picks the flat set's down-key animation. */
export function loadMascot(style: MascotStyle = 'flat', slide: SlideId = DEFAULT_SLIDE, variant?: MascotVariant): Promise<MascotSet> {
  if (style === 'low-poly') return loadLowPoly(variant);
  return style === 'flat' ? loadFlat(slide) : loadVector(style);
}
