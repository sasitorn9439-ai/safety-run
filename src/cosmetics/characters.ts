/**
 * Custom skins: the mascot becomes another character. Each recolours the mascot (like any skin) and adds a Figure: parts on
 * the head and the back, drawn inside the body's transform so they lean, squash and tuck with every pose. A custom skin drops
 * the crystal from the head. Seen from behind, as in the game: a tail points toward the camera.
 */
import { rr, type Ctx } from '../render/draw.js';
import { DEFAULT_PALETTE, palette, tone } from './skins.js';
import { portraitImage } from './portrait.js';
import { vectorSkin } from './vector-skin.js';
import type { Figure, FrontFigure, Rarity, Skin } from './types.js';

const TAU = Math.PI * 2;
const tri = (c: Ctx, pts: readonly (readonly [number, number])[], fill: string) => {
  c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0]![0], pts[0]![1]); for (const p of pts.slice(1)) c.lineTo(p[0], p[1]); c.closePath(); c.fill();
};
const ell = (c: Ctx, x: number, y: number, rx: number, ry: number, fill: string, rot = 0) => {
  c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill();
};
/** An angular inset with two lit planes. Used at different sizes for ears, studs and tufts. */
function facet(c: Ctx, x: number, y: number, rx: number, ry: number, base: string) {
  const a = x - rx, b = x + rx, top = y - ry, bottom = y + ry;
  tri(c, [[a, y], [a + rx * .43, top], [x + rx * .48, top], [b, y], [x + rx * .44, bottom], [a + rx * .40, bottom]], base);
  tri(c, [[a, y], [a + rx * .43, top], [x + rx * .48, top], [x, y + ry * .13]], tone(base, .24));
  tri(c, [[a, y], [x, y + ry * .13], [b, y], [x + rx * .44, bottom], [a + rx * .40, bottom]], tone(base, -.19));
}

function spike(c: Ctx, y: number, r: number) {
  tri(c, [[-r, y + r], [0, y - r * 1.2], [r, y + r]], '#ffb300');
  tri(c, [[0, y - r * 1.2], [r, y + r], [0, y + r * .55]], '#d57b15');
}

const blink = (t: number, on: string, off: string) => (Math.sin(t * TAU * 2) > 0 ? on : off);

const dino: Figure = {
  head(c) { for (const y of [-.8, -.7, -.6]) spike(c, y, .05); },
  back(c, t, crouch = 0) {
    c.save(); c.translate(0, -.22 - .10 * crouch); c.rotate(Math.sin(t * TAU) * .25 - crouch);
    tri(c, [[-.135,-.025], [.09,-.04], [.13,.075], [.305,.235], [.102,.204], [-.045,.124]], '#3d7d2c');
    tri(c, [[-.135,-.025], [.09,-.04], [.13,.075], [.305,.235], [.066,.132]], '#73bc53');
    tri(c, [[-.135,-.025], [.066,.132], [.102,.204], [-.045,.124]], '#51a146');
    for (const [x, y] of [[-.02,.06], [.07,.13], [.16,.18]] as const) {
      tri(c, [[x - .027,y + .014], [x + .014,y - .057], [x + .044,y + .031]], '#ffb300');
      tri(c, [[x + .014,y - .057], [x + .044,y + .031], [x + .012,y + .008]], '#d9841a');
    }
    c.restore();
    for (const y of [-.44, -.36, -.28]) spike(c, y, .045);
  },
};

const robot: Figure = {
  head(c, t) {
    for (const s of [-1, 1]) {
      facet(c, s * .275, -.6, .059, .066, '#455a64');
      facet(c, s * .307, -.6, .026, .027, blink(t, '#29b6f6', '#0d47a1'));
    }
    for (const [x, y] of [[-.15,-.7], [.15,-.7], [-.18,-.52], [.18,-.52]] as const) facet(c, x, y, .014, .014, '#90a4ae');
  },
  back(c, t) {
    const panel = [[-.12,-.43], [-.084,-.48], [.088,-.48], [.12,-.43], [.12,-.28], [.085,-.25], [-.098,-.25]] as const;
    tri(c, panel, '#37474f');
    tri(c, [panel[0], panel[1], panel[2], panel[3], [.07,-.397], [-.088,-.409]], '#546e7a');
    tri(c, [panel[3], panel[4], panel[5], [.07,-.29], [.07,-.397]], '#263238');
    for (const y of [-.406, -.370, -.334]) tri(c, [[-.075,y], [.06,y], [.039,y + .016], [-.075,y + .016]], '#202d33');
    facet(c, .064, -.296, .019, .019, blink(t, '#76ff03', '#33691e'));
  },
};

const ninja: Figure = {
  head(c, t) {
    tri(c, [[-.255,-.638], [-.18,-.657], [.18,-.657], [.255,-.629], [.265,-.572], [.14,-.579], [-.265,-.583]], '#c62828');
    tri(c, [[-.255,-.638], [-.18,-.657], [.18,-.657], [.255,-.629], [.043,-.607], [-.265,-.617]], '#ef4541');
    const w = Math.sin(t * TAU) * .032;
    tri(c, [[0,-.626], [.19,-.644 + w], [.374,-.601 - w], [.328,-.557 - w], [.176,-.59 + w], [0,-.582]], '#c62828');
    tri(c, [[0,-.606], [.15,-.554 - w], [.323,-.522 + w], [.284,-.478 + w], [.13,-.511 - w], [0,-.57]], '#a51f25');
    facet(c, .028, -.598, .045, .037, '#e53935');
  },
  back(c) {
    c.save(); c.translate(0, -.34); c.rotate(-.7);
    tri(c, [[-.246,0], [-.21,-.031], [.118,-.027], [.125,.029], [-.209,.027]], '#3e2723');
    tri(c, [[-.246,0], [-.21,-.031], [.118,-.027], [.108,-.004]], '#694238');
    tri(c, [[.12,-.032], [.248,-.029], [.271,-.008], [.258,.029], [.123,.03]], '#212121');
    for (const x of [.15, .19, .23]) tri(c, [[x,-.031], [x + .015,-.031], [x + .028,.027], [x + .013,.027]], '#e53935');
    tri(c, [[.095,-.052], [.118,-.05], [.13,.048], [.103,.047]], '#ffca28');
    c.restore();
  },
};

const bear: Figure = {
  head(c) {
    for (const s of [-1, 1]) {
      facet(c, s * .203, -.785, .081, .075, '#8d6e63');
      facet(c, s * .207, -.785, .042, .039, '#6d4c41');
    }
  },
  back(c, _t, crouch = 0) { facet(c, 0, -.202 - .07 * crouch, .067, .058, '#d7ccc8'); },
};

const bee: Figure = {
  head(c) {
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1);
      tri(c, [[.069,-.814], [.108,-.934], [.185,-.998], [.213,-.996], [.131,-.925], [.092,-.816]], '#242124');
      facet(c, .199, -1.001, .032, .031, '#484049');
      c.restore();
    }
  },
  back(c, t, crouch = 0) {
    tri(c, [[-.195,-.411], [.191,-.411], [.212,-.359], [-.221,-.359]], '#ffd54f');
    tri(c, [[-.22,-.327], [.225,-.328], [.245,-.279], [.174,-.265], [-.159,-.266]], '#efab2c');
    const y = -.08 * crouch;
    tri(c, [[-.035,-.2 + y], [.035,-.2 + y], [0,-.12 + y]], '#343238');
    const f = .78 + .22 * Math.sin(t * TAU * 4);
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * .155, -.401); c.scale(s * f, 1); c.globalAlpha *= .89;
      tri(c, [[0,.033], [.062,-.052], [.214,-.106], [.315,-.044], [.285,.046], [.136,.083]], '#a0c9d7');
      tri(c, [[0,.033], [.062,-.052], [.214,-.106], [.315,-.044], [.152,.011]], '#e2f6fa');
      tri(c, [[.152,.011], [.315,-.044], [.285,.046], [.136,.083]], '#badbe9');
      c.restore();
    }
  },
};

const fox: Figure = {
  head(c) {
    for (const s of [-1, 1]) {
      tri(c, [[s * .112,-.789], [s * .218,-.993], [s * .253,-.953], [s * .286,-.712], [s * .217,-.725]], '#e65100');
      tri(c, [[s * .112,-.789], [s * .218,-.993], [s * .197,-.812], [s * .217,-.725]], '#ff8a26');
      tri(c, [[s * .151,-.784], [s * .219,-.938], [s * .247,-.764]], '#ffe0b2');
      tri(c, [[s * .184,-.925], [s * .218,-.993], [s * .253,-.953], [s * .264,-.893]], '#3e2723');
    }
  },
  back(c, t, crouch = 0) {
    c.save(); c.translate(0, -.22 - .065 * crouch); c.rotate(Math.sin(t * TAU) * .3 - crouch * 1.25);
    tri(c, [[-.081,-.018], [.05,-.029], [.175,.082], [.249,.201], [.213,.333], [.135,.346], [.071,.275], [-.049,.156]], '#df580b');
    tri(c, [[-.081,-.018], [.05,-.029], [.175,.082], [.249,.201], [.11,.177]], '#ff8a25');
    tri(c, [[-.081,-.018], [.11,.177], [.071,.275], [-.049,.156]], '#ba4408');
    tri(c, [[.071,.275], [.11,.24], [.216,.231], [.249,.201], [.213,.333], [.135,.346]], '#fff3e5');
    tri(c, [[.071,.275], [.151,.292], [.213,.333], [.135,.346]], '#d4c3b7');
    c.restore();
  },
};

const penguin: Figure = {
  head(c) {
    tri(c, [[-.144,-.744], [-.071,-.785], [-.026,-.755], [-.09,-.704]], '#545964');
    for (const s of [-1, 1]) {
      tri(c, [[s * .204,-.62], [s * .253,-.603], [s * .279,-.547], [s * .249,-.503], [s * .209,-.52]], '#e8ebed');
      tri(c, [[s * .209,-.564], [s * .279,-.547], [s * .249,-.503], [s * .209,-.52]], '#aeb5bf');
    }
  },
  back(c, t, crouch = 0) {
    const root = -.2 - .08 * crouch;
    const tip = root + .09 + Math.sin(t * TAU * 2) * .02;
    tri(c, [[-.072,root], [.076,root], [.054,tip - .021], [0,tip], [-.054,tip - .03]], '#1c1f26');
    tri(c, [[-.072,root], [.076,root], [0,tip - .022], [-.054,tip - .03]], '#454953');
  },
};

const alien: Figure = {
  head(c) {
    for (const s of [-1, 1]) {
      tri(c, [[s * .196,-.677], [s * .378,-.828], [s * .306,-.613], [s * .246,-.542]], '#64cd30');
      tri(c, [[s * .196,-.677], [s * .378,-.828], [s * .281,-.651], [s * .246,-.542]], '#aade58');
    }
    for (const [x, y, r] of [[-.1,-.72,.03], [.08,-.66,.022], [.12,-.76,.018], [-.05,-.58,.02]] as const) facet(c, x, y, r, r * .84, '#448337');
  },
  back(c, t) {
    tri(c, [[-.139,-.354], [-.091,-.448], [.08,-.448], [.138,-.362], [.102,-.301], [-.103,-.3]], '#8b9ca5');
    tri(c, [[-.139,-.354], [-.091,-.448], [.08,-.448], [.138,-.362], [.057,-.374]], '#c4d4d9');
    facet(c, 0, -.382, .052, .056, blink(t, '#e040fb', '#7c4dff'));
    tri(c, [[-.086,-.307], [.085,-.307], [.109,-.259], [.017,-.28], [-.084,-.259]], '#cb74e4');
  },
};

const RAINBOW = ['#ff8a80', '#ffd180', '#ffff8d', '#b9f6ca', '#80d8ff', '#ea80fc'];
const unicorn: Figure = {
  head(c, t) {
    tri(c, [[-.045,-.838], [0,-1.04], [.044,-.845]], '#ffd54f');
    tri(c, [[0,-1.04], [.044,-.845], [0,-.857]], '#d39828');
    for (const y of [-.93, -.884]) tri(c, [[-.018,y], [.019,y - .028], [.025,y - .01], [-.025,y + .021]], '#ffedac');
    RAINBOW.forEach((col, i) => facet(c, Math.sin(t * TAU + i) * .026, -.817 + i * .065, .072, .043, col));
  },
  back(c, t, crouch = 0) {
    c.save(); c.translate(0, -.22 - .095 * crouch); c.rotate(Math.sin(t * TAU) * .2 - crouch * 1.5);
    RAINBOW.forEach((col, i) => {
      const x = (i - 2.5) * .026, flare = x * 1.36;
      tri(c, [[x - .024,-.025], [x + .023,-.031], [flare + .023,.164], [flare,.227], [flare - .023,.171]], col);
      tri(c, [[x + .023,-.031], [flare + .023,.164], [flare,.227], [x + .002,.087]], tone(col, -.14));
    });
    c.restore();
  },
};

const dragon: Figure = {
  head(c) {
    for (const s of [-1, 1]) {
      tri(c, [[s * .088,-.752], [s * .18,-.919], [s * .312,-.994], [s * .246,-.894], [s * .151,-.732]], '#ffcc80');
      tri(c, [[s * .088,-.752], [s * .18,-.919], [s * .312,-.994], [s * .201,-.877]], '#ffebaf');
      tri(c, [[s * .201,-.877], [s * .312,-.994], [s * .246,-.894], [s * .151,-.732]], '#d78540');
    }
  },
  back(c, t, crouch = 0) {
    const f = .82 + .18 * Math.sin(t * TAU * 2);
    for (const s of [-1, 1]) {
      c.save(); c.translate(s * .12, -.44); c.scale(s * f, 1);
      tri(c, [[0,0], [.158,-.049], [.32,-.18], [.30,.02], [.22,-.02], [.18,.08], [.10,.04]], '#97191a');
      tri(c, [[0,0], [.158,-.049], [.32,-.18], [.22,-.02], [.10,.04]], '#d03d38');
      tri(c, [[.158,-.049], [.22,-.02], [.18,.08]], '#6f171d');
      c.restore();
    }
    c.save(); c.translate(0, -.22 - .075 * crouch); c.rotate(Math.sin(t * TAU) * .25 - crouch * .9);
    tri(c, [[-.10,-.02], [.088,-.025], [.127,.068], [.22,.18], [.095,.174], [.013,.118]], '#c62828');
    tri(c, [[-.10,-.02], [.088,-.025], [.127,.068], [.22,.18], [.074,.098]], '#ef5350');
    tri(c, [[.204,.175], [.244,.119], [.298,.103], [.285,.16], [.323,.212], [.267,.244], [.211,.217]], '#ff720f');
    tri(c, [[.204,.175], [.262,.138], [.252,.18], [.291,.218], [.246,.218]], '#ffd05a');
    c.restore();
  },
};

const monk: Figure = {
  egg: true,
  head(c) { tri(c, [[-.19,-.741], [-.10,-.795], [-.033,-.777], [-.065,-.729], [-.156,-.71]], '#ffe4cf'); },
  back(c) {
    tri(c, [[-.19,-.49], [-.057,-.49], [.19,-.299], [.19,-.217], [.042,-.251], [-.139,-.403]], '#a5512c');
    tri(c, [[-.19,-.49], [-.107,-.49], [.096,-.337], [.19,-.299], [.127,-.268], [-.139,-.403]], '#e0854f');
  },
};

/** each custom skin from the front, for avatars (src/cosmetics/front.ts draws the face between `skin` and `over`) */
const FRONT: Record<string, FrontFigure> = {
  monk: {
    over(c) {
      ell(c, -.09, -.76, .07, .035, 'rgba(255,255,255,.4)', -.5);                // the shine on the shaved head
      tri(c, [[-.19, -.43], [-.08, -.43], [.19, -.27], [.19, -.19]], '#a5512c');  // the robe's fold across the chest
    },
  },
  'dino': {
    behind(c) { for (const [x, y, r] of [[-.15, -.8, .055], [0, -.87, .065], [.15, -.8, .055]] as const) tri(c, [[x - r, y + r], [x, y - r * 1.4], [x + r, y + r]], '#ffb300'); },
    over(c) { for (const s of [-1, 1]) ell(c, s * .045, -.545, .012, .008, '#3d7d2c'); },
  },
  'robot': {
    over(c) {
      for (const s of [-1, 1]) { rr(c, s * .27 - .045, -.66, .09, .12, .03, '#455a64'); ell(c, s * .3, -.6, .022, .022, '#29b6f6'); }
      c.strokeStyle = '#455a64'; c.lineWidth = .02; c.beginPath(); c.moveTo(0, -.86); c.lineTo(0, -.97); c.stroke();
      ell(c, 0, -.98, .03, .03, '#ff5252');
      for (const [x, y] of [[-.17, -.74], [.17, -.74]] as const) ell(c, x, y, .014, .014, '#90a4ae');
    },
    eyes: 'led',
  },
  'ninja': {
    skin(c) { rr(c, -.25, -.66, .5, .12, .05, '#f3d9c6'); },                     // the gap in the mask
    over(c) {
      rr(c, -.26, -.73, .52, .065, .03, '#e53935');
      ell(c, 0, -.698, .045, .035, '#b71c1c');
    },
    mouth: false,
  },
  'bear': {
    behind(c) { for (const s of [-1, 1]) { ell(c, s * .2, -.79, .085, .08, '#8d6e63'); ell(c, s * .2, -.79, .045, .042, '#6d4c41'); } },
    skin(c) { ell(c, 0, -.52, .09, .065, '#efe4df'); ell(c, 0, -.555, .03, .02, '#3e2723'); },
  },
  'bee': {
    behind(c) {
      c.strokeStyle = '#212121'; c.lineWidth = .02; c.lineCap = 'round';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .08, -.83); c.quadraticCurveTo(s * .12, -.95, s * .2, -1.0); c.stroke(); ell(c, s * .2, -1.0, .03, .03, '#212121'); }
    },
    skin(c) { rr(c, -.26, -.72, .52, .045, .02, '#212121'); },
  },
  'fox': {
    behind(c) {
      for (const s of [-1, 1]) {
        tri(c, [[s * .1, -.8], [s * .24, -1.0], [s * .27, -.7]], '#e65100');
        tri(c, [[s * .13, -.79], [s * .23, -.95], [s * .24, -.73]], '#ffe0b2');
        tri(c, [[s * .2, -.9], [s * .24, -1.0], [s * .26, -.88]], '#3e2723');
      }
    },
    skin(c) {
      c.fillStyle = '#fff8ee'; c.beginPath();
      c.moveTo(-.27, -.56); c.quadraticCurveTo(-.12, -.6, 0, -.54); c.quadraticCurveTo(.12, -.6, .27, -.56);
      c.quadraticCurveTo(.26, -.45, 0, -.44); c.quadraticCurveTo(-.26, -.45, -.27, -.56); c.fill();
      ell(c, 0, -.55, .028, .02, '#3e2723');
    },
  },
  'penguin': {
    skin(c) {
      c.fillStyle = '#ffffff'; c.beginPath();
      c.moveTo(0, -.66); c.bezierCurveTo(-.05, -.72, -.22, -.72, -.21, -.58); c.quadraticCurveTo(-.2, -.46, 0, -.455);
      c.quadraticCurveTo(.2, -.46, .21, -.58); c.bezierCurveTo(.22, -.72, .05, -.72, 0, -.66); c.fill();
    },
    over(c) { tri(c, [[-.045, -.55], [.045, -.55], [0, -.5]], '#ff9800'); },
    mouth: false,
  },
  'alien': {
    over(c) {
      for (const s of [-1, 1]) tri(c, [[s * .2, -.66], [s * .36, -.82], [s * .25, -.55]], '#64dd17');
      for (const [x, y, r] of [[-.08, -.78, .025], [.06, -.8, .02], [.12, -.74, .016]] as const) ell(c, x, y, r, r, '#7cb342');
    },
    eyes: 'big',
  },
  'unicorn': {
    behind(c) { ['#ff8a80', '#ffd180', '#ffff8d', '#b9f6ca', '#80d8ff', '#ea80fc'].forEach((col, i) => ell(c, .2 + i * .012, -.78 + i * .06, .07, .045, col, .4)); },
    over(c) {
      tri(c, [[-.045, -.76], [0, -1.02], [.045, -.76]], '#ffd54f');
      c.strokeStyle = '#ffb300'; c.lineWidth = .012;
      for (const y of [-.8, -.86, -.92]) { const w = (y + 1.02) * .17; c.beginPath(); c.moveTo(-w, y + .01); c.lineTo(w, y - .015); c.stroke(); }
    },
  },
  'dragon': {
    behind(c) {
      c.strokeStyle = '#ffcc80'; c.lineWidth = .04; c.lineCap = 'round';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * .14, -.8); c.quadraticCurveTo(s * .2, -.95, s * .3, -.98); c.stroke(); }
    },
    over(c) { for (const s of [-1, 1]) ell(c, s * .04, -.545, .012, .008, '#8e0000'); },
  },
};

const s = (id: string, name: string, rarity: Rarity, colors: Parameters<typeof palette>[0], figure: Figure): Skin =>
  ({ id: 'skin-' + id, slot: 'skin', name, rarity, pal: palette(colors), figure: { ...figure, front: FRONT[id] } });

export const CUSTOM_SKINS: readonly Skin[] = [
  s('monk', 'พระ · Monk', 'common', { body: '#cf6739', cape: '#cf6739', sleeve: '#cf6739', head: '#f2cba8', mitt: '#f2cba8', shoe: '#8d5524' }, monk),
  s('dino', 'ไดโนเสาร์ · Dino', 'legendary', { body: '#8fd16a', cape: '#4f9a3a', head: '#a5dc84', gem: '#ffca28' }, dino),
  s('robot', 'หุ่นยนต์ · Robot', 'legendary', { body: '#b0bec5', cape: '#607d8b', head: '#cfd8dc', mitt: '#455a64', shoe: '#455a64', gem: '#29b6f6' }, robot),
  s('ninja', 'นินจา · Ninja', 'epic', { body: '#2b2f3a', cape: '#1b1e25', head: '#3a3f4c', gem: '#e53935' }, ninja),
  s('bear', 'หมีน้อย · Bear', 'epic', { body: '#a1887f', cape: '#795548', head: '#bcaaa4', mitt: '#5d4037', shoe: '#5d4037', gem: '#ffb74d' }, bear),
  s('bee', 'ผึ้ง · Bee', 'epic', { body: '#ffd54f', cape: '#212121', head: '#ffe082', mitt: '#212121', shoe: '#212121', gem: '#ffffff' }, bee),
  s('fox', 'จิ้งจอก · Fox', 'epic', { body: '#ffb74d', cape: '#ef6c00', head: '#ffcc80', mitt: '#3e2723', shoe: '#3e2723' }, fox),
  s('penguin', 'เพนกวิน · Penguin', 'epic', { body: '#2b2f3a', cape: '#1c1f26', head: '#2f3440', mitt: '#2b2f3a', shoe: '#ff9800' }, penguin),
  s('alien', 'มนุษย์ต่างดาว · Alien', 'epic', { body: '#9ccc65', cape: '#558b2f', head: '#aed581', mitt: '#7cb342', shoe: '#33691e' }, alien),
  s('unicorn', 'ยูนิคอร์น · Unicorn', 'legendary', { body: '#fafafa', cape: '#e1bee7', head: '#ffffff', mitt: '#f8bbd0', shoe: '#ce93d8' }, unicorn),
  s('dragon', 'มังกรไฟ · Fire dragon', 'legendary', { body: '#e53935', cape: '#8e0000', head: '#ef5350', mitt: '#ffcc80', shoe: '#5d0000' }, dragon),
];

/** special skins: not in the loot boxes, won by finishing runs (Cosmetic.unlock) */
export const SPECIAL_RUNS = 50;
export const SPECIAL_SKINS: readonly Skin[] = [{
  id: 'skin-boss',
  slot: 'skin',
  name: 'เอ็ม ออนิว',
  rarity: 'legendary',
  pal: DEFAULT_PALETTE,
  unlock: {
    runs: SPECIAL_RUNS,
    how: `วิ่งให้ครบ ${SPECIAL_RUNS} รอบ · Finish ${SPECIAL_RUNS} runs`,
    detail: 'สกินพิเศษ ไม่มีในกล่องสุ่ม ได้จากการวิ่งจนจบรอบเท่านั้น · A special skin: not in loot boxes, only won by finishing runs',
  },
  figure: {
    fit: { shoulder: .74, slide: .49, size: 1.25 },
    portrait: portraitImage(new URL('../../assets/skins/boss-avatar.png', import.meta.url).href),
    vector: vectorSkin(async () => (await import('../render/boss-vector.js')).loadBossFrames()),
  },
}];
