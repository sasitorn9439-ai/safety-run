/**
 * The Safety Run mascot as a small 3D rig: egg head with a red gem, round body, bell-shaped red cape, red mitts and shoes.
 * Proportions follow the old 2D art (1 unit = 1 game unit `u`; the mascot is ~0.94 u tall, feet at y = 0).
 * The camera looks from behind and slightly above, like the game camera, so +Z is toward the camera and the mascot faces -Z.
 */
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export interface Limb { /** rotation about X, + swings the limb forward (away from camera) */ swing: number; /** rotation about Z, + moves it outward */ out: number }
export interface Leg { thigh: number; shin: number }

export interface Pose {
  /** extra hip height */ y: number;
  /** vertical squash about the feet (1 = none); width compensates */ squash: number;
  /** body pitch about X at the hips, + tips the head toward the camera */ pitch: number;
  roll: number; yaw: number;
  headPitch: number; headRoll: number; headYaw: number;
  legL: Leg; legR: Leg; armL: Limb; armR: Limb;
  /** cape: wave phase (radians), wave amplitude, how much the hem flares out, how much the hem lifts */
  cape: { phase: number; amp: number; flare: number; lift: number };
}

export const neutral = (): Pose => ({
  y: 0, squash: 1, pitch: 0, roll: 0, yaw: 0, headPitch: 0, headRoll: 0, headYaw: 0,
  legL: { thigh: 0, shin: 0 }, legR: { thigh: 0, shin: 0 },
  armL: { swing: 0, out: .08 }, armR: { swing: 0, out: .08 },
  cape: { phase: 0, amp: .012, flare: 0, lift: 0 },
});

const HIP_Y = .25;
const mat = (color: number, rough = .55, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });

const M = {
  head: mat(0xfff9f6, .5), body: mat(0xeee6e3, .6), limb: mat(0xfff7f4, .55),
  gem: mat(0xf0414a, .25, { flatShading: true }), cape: mat(0xea3b43, .6, { side: THREE.DoubleSide }),
  scarf: mat(0xf0454d, .6), mitt: mat(0xf03d46, .5), shoe: mat(0xd02a33, .5), shoeTop: mat(0xf2474f, .45),
};

const FACETED = {
  head: mat(0xfff9f4, .85, { flatShading: true }), body: mat(0xf7eee9, .83, { flatShading: true }),
  limb: mat(0xfff8f4, .85, { flatShading: true }), gem: mat(0xeb211e, .62, { flatShading: true }),
  cape: mat(0xd9292b, .82, { flatShading: true, side: THREE.DoubleSide }),
  scarf: mat(0xe72e30, .8, { flatShading: true }), mitt: mat(0xe52d2c, .8, { flatShading: true }),
  shoe: mat(0xd62929, .82, { flatShading: true }), shoeTop: mat(0xed3432, .78, { flatShading: true }),
};

function egg(rx: number, ry: number, segs = 48): THREE.BufferGeometry {
  // wider at the bottom, slightly pointed at the top
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segs; i++) {
    const phi = (i / segs) * Math.PI, yn = -Math.cos(phi);
    pts.push(new THREE.Vector2(Math.sin(phi) * rx * (1 - .14 * yn), yn * ry * (1 + .06 * Math.max(0, yn))));
  }
  return new THREE.LatheGeometry(pts, 64);
}

function ellipsoid(rx: number, ry: number, rz: number, material: THREE.Material, lowPoly = false) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, lowPoly ? 8 : 40, lowPoly ? 5 : 28), material);
  m.scale.set(rx, ry, rz);
  return m;
}

function capsule(r: number, len: number, material: THREE.Material, lowPoly: boolean) {
  return new THREE.Mesh(new THREE.CapsuleGeometry(r, len, lowPoly ? 2 : 10, lowPoly ? 8 : 24), material);
}

function facetedHead() {
  const head = new THREE.Group();
  const profile = [[0, -.228], [.15, -.214], [.241, -.168], [.273, -.099], [.227, .012], [.164, .121], [.083, .198], [0, .238]];
  const skull = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10), FACETED.head);
  skull.scale.z = .85;
  head.add(skull);

  // The crystal leans toward the face, leaving a pointed red wedge visible above the white crown from behind.
  const gemPoints = [[0, .355, -.055], [-.108, .239, -.055], [.108, .239, -.055],
    [0, .133, -.15], [0, .238, -.191], [0, .241, .021]];
  head.add(new THREE.Mesh(new ConvexGeometry(gemPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))), FACETED.gem));

  const ink = new THREE.MeshBasicMaterial({ color: 0x20161b });
  const shine = new THREE.MeshBasicMaterial({ color: 0xfff8f0 });
  const blush = new THREE.MeshBasicMaterial({ color: 0xf4a3a8 });
  for (const side of [-1, 1]) {
    const eye = ellipsoid(.038, .046, .015, ink, true);
    eye.position.set(side * .09, -.046, -.182);
    const glint = ellipsoid(.010, .013, .005, shine, true);
    glint.position.set(side * .09 + .008, -.032, -.196);
    const cheek = ellipsoid(.030, .015, .011, blush, true);
    cheek.position.set(side * .137, -.115, -.185);
    head.add(eye, glint, cheek);
  }
  const smile = ellipsoid(.039, .027, .010, ink, true);
  smile.position.set(0, -.127, -.218);
  const tongue = ellipsoid(.020, .010, .005, new THREE.MeshBasicMaterial({ color: 0xf26064 }), true);
  tongue.position.set(0, -.137, -.226);
  head.add(smile, tongue);
  return head;
}

export class Mascot {
  readonly root = new THREE.Group();
  private hips = new THREE.Group();
  private head = new THREE.Group();
  private legs = { L: { thigh: new THREE.Group(), shin: new THREE.Group(), foot: new THREE.Group() }, R: { thigh: new THREE.Group(), shin: new THREE.Group(), foot: new THREE.Group() } };
  private arms = { L: new THREE.Group(), R: new THREE.Group() };
  private cape: THREE.Mesh;
  private capeBase: Float32Array;
  private capePoints: number;

  constructor(lowPoly = false) {
    const { root, hips } = this;
    const materials = lowPoly ? FACETED : M;
    root.name = 'Safety Run mascot';
    hips.name = 'Hips';
    this.head.name = 'Head';
    root.add(hips);
    hips.position.y = HIP_Y;

    // body
    const torso = ellipsoid(.165, lowPoly ? .129 : .15, .15, materials.body, lowPoly);
    torso.position.y = .08;
    hips.add(torso);

    // head: egg with a gem on top
    this.head.position.y = .425;
    if (lowPoly) this.head.add(facetedHead());
    else {
      this.head.add(new THREE.Mesh(egg(.27, .235), M.head));
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.14, 0), M.gem);
      gem.position.set(.01, .165, .085);
      gem.rotation.set(.62, .12, -.06);
      gem.scale.set(1.0, 1.2, .62);
      this.head.add(gem);
    }
    hips.add(this.head);

    // legs: thigh + shin so knees can fold; red shoe at the ankle
    for (const [side, x] of [['L', -.105], ['R', .105]] as const) {
      const { thigh, shin, foot } = this.legs[side];
      thigh.name = `Thigh ${side}`; shin.name = `Shin ${side}`; foot.name = `Foot ${side}`;
      thigh.position.set(x, 0, 0);
      const t = capsule(.055, lowPoly ? .043 : .06, materials.limb, lowPoly); t.position.y = lowPoly ? -.058 : -.075; thigh.add(t);
      shin.position.y = lowPoly ? -.116 : -.14;
      const s = capsule(.052, lowPoly ? .037 : .05, materials.limb, lowPoly); s.position.y = lowPoly ? -.051 : -.06; shin.add(s);
      foot.position.y = lowPoly ? -.101 : -.115;
      const shoe = ellipsoid(.075, .052, .105, materials.shoe, lowPoly); shoe.position.set(0, 0, -.018); foot.add(shoe);
      if (!lowPoly) {
        const top = ellipsoid(.06, .036, .08, materials.shoeTop); top.position.set(0, .017, -.03); foot.add(top);
      }
      shin.add(foot);
      thigh.add(shin);
      hips.add(thigh);
    }

    // arms: hang from the shoulders, red mitts
    for (const [side, x] of [['L', -.165], ['R', .165]] as const) {
      const arm = this.arms[side];
      arm.name = `Arm ${side}`;
      arm.position.set(x, .17, 0);
      const a = capsule(.045, .1, materials.limb, lowPoly); a.position.y = -.09; arm.add(a);
      const mitt = ellipsoid(.058, .06, .056, materials.mitt, lowPoly); mitt.position.y = -.2; arm.add(mitt);
      hips.add(arm);
    }

    // cape: a flared bell, open at both ends, plus a scarf ring at the neck
    const capeProfile = lowPoly ? [[.135, .262], [.211, .205], [.306, .024]] : [[.125, .26], [.185, .23], [.245, .15], [.295, .06], [.325, 0]];
    const prof = capeProfile.map(([r, y]) => new THREE.Vector2(r, y));
    const lathe = lowPoly ? new THREE.LatheGeometry(prof, 8, -Math.PI / 2 + .10, Math.PI - .20) : new THREE.LatheGeometry(prof, 72);
    this.capePoints = prof.length;
    this.capeBase = Float32Array.from(lathe.attributes.position.array as Float32Array);
    this.cape = new THREE.Mesh(lathe, materials.cape);
    this.cape.name = 'Cape';
    this.cape.position.y = .02;
    hips.add(this.cape);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(.135, .04, lowPoly ? 5 : 20, lowPoly ? 12 : 64), materials.scarf);
    scarf.rotation.x = Math.PI / 2; scarf.position.y = .275;
    hips.add(scarf);
    if (lowPoly) {
      const neckerchief = new THREE.BufferGeometry();
      neckerchief.setAttribute('position', new THREE.Float32BufferAttribute([
        -.124, .258, -.132, 0, .249, -.171, 0, .143, -.167,
        0, .249, -.171, .124, .258, -.132, 0, .143, -.167,
      ], 3));
      neckerchief.computeVertexNormals();
      hips.add(new THREE.Mesh(neckerchief, materials.scarf));
    }
  }

  apply(p: Pose) {
    const { root, hips } = this;
    // squash about the feet; keep volume
    const sx = 1 / Math.sqrt(p.squash);
    root.scale.set(sx, p.squash, sx);
    hips.position.y = HIP_Y + p.y;
    hips.rotation.set(p.pitch, p.yaw, p.roll, 'YXZ');
    this.head.rotation.set(p.headPitch, p.headYaw, p.headRoll, 'YXZ');
    for (const [side, leg] of [['L', p.legL], ['R', p.legR]] as const) {
      this.legs[side].thigh.rotation.x = leg.thigh;
      this.legs[side].shin.rotation.x = leg.shin;
      // keep the shoe flatter than the leg (like an ankle would), otherwise it swings round into a tall oval
      this.legs[side].foot.rotation.x = -(leg.thigh + leg.shin) * .75 + p.pitch * .5;
    }
    // rotating a hanging limb by +z moves its hand toward +x, so "out" is negative z on the left arm
    this.arms.L.rotation.set(p.armL.swing, 0, -p.armL.out);
    this.arms.R.rotation.set(p.armR.swing, 0, p.armR.out);

    // cape hem wave
    const pos = this.cape.geometry.attributes.position as THREE.BufferAttribute;
    const n = this.capePoints;
    for (let i = 0; i < pos.count; i++) {
      const j = i % n, w = j / (n - 1);           // 0 at the neck, 1 at the hem
      const x0 = this.capeBase[i * 3]!, y0 = this.capeBase[i * 3 + 1]!, z0 = this.capeBase[i * 3 + 2]!;
      const ang = Math.atan2(z0, x0), r0 = Math.hypot(x0, z0);
      const wave = Math.sin(ang * 3 + p.cape.phase) * p.cape.amp * w * w;
      const r = r0 * (1 + p.cape.flare * w) + wave;
      pos.setXYZ(i, Math.cos(ang) * r, y0 + p.cape.lift * w * w + wave * .6, Math.sin(ang) * r);
    }
    pos.needsUpdate = true;
    this.cape.geometry.computeVertexNormals();
  }
}
