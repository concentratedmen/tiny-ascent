import * as THREE from 'three';
import { DINO_POS } from '../core/constants.js';
import { createDinoScaleTexture } from './textures.js';

function createZSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '900 94px "Inter", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#253c66';
  ctx.strokeText('Z', 64, 68);
  ctx.fillStyle = '#fff0a6';
  ctx.fillText('Z', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSleepingDinosaur(scene) {
  const root = new THREE.Group();
  root.position.set(DINO_POS.x, DINO_POS.y, DINO_POS.z);

  const scaleTex = createDinoScaleTexture();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: scaleTex,
    roughness: 0.62,
    metalness: 0.04,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xe6d4a3,
    roughness: 0.72,
  });
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0xe38b3e,
    roughness: 0.48,
  });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xfbf5e6, roughness: 0.35 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffa229, emissiveIntensity: 0.6 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x1e130c });
  const eyelidMat = new THREE.MeshStandardMaterial({ color: 0x2e6646, roughness: 0.65 });

  // Torso group (breathes up and down!)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 2.3, 0);
  root.add(torsoGroup);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(2.55, 4.4, 10, 18), bodyMat);
  torso.rotation.z = Math.PI / 2;
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(2.05, 4.1, 8, 14), bellyMat);
  belly.rotation.z = Math.PI / 2;
  belly.position.set(0, -0.78, 0.28);
  torsoGroup.add(belly);

  // Dorsal spine plates along the back
  for (let i = -3; i <= 3; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.35, 5), ridgeMat);
    spike.position.set(i * 0.95, 2.65, -0.15);
    spike.rotation.z = i * -0.06;
    torsoGroup.add(spike);
  }

  // Folded muscular back legs
  for (const sz of [-2.1, 2.1]) {
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(1.85, 12, 10), bodyMat);
    thigh.scale.set(1.25, 0.85, 0.72);
    thigh.position.set(2.1, -0.85, sz * 0.85);
    thigh.castShadow = true;
    torsoGroup.add(thigh);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.25), bodyMat);
    foot.position.set(0.8, -1.9, sz * 0.95);
    torsoGroup.add(foot);
  }

  // Cute stubby arms tucked under chin
  for (const sz of [-1.5, 1.5]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.65), bodyMat);
    arm.position.set(-2.6, -1.0, sz * 0.85);
    arm.rotation.z = 0.25;
    torsoGroup.add(arm);
  }

  // Curled segmented Tail extending out to the right-back (near the poke spot!)
  const tailPivot = new THREE.Group();
  tailPivot.position.set(3.5, 1.6, -0.2);
  root.add(tailPivot);

  const tailSegs = [];
  for (let i = 0; i < 5; i++) {
    const r = 1.65 - i * 0.24;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), bodyMat);
    seg.scale.set(1.45, 0.88, 0.95);
    const ang = i * 0.36;
    seg.position.set(Math.cos(ang) * (i * 1.45 + 0.9), -i * 0.22, -Math.sin(ang) * (i * 1.8));
    seg.castShadow = true;
    tailPivot.add(seg);
    tailSegs.push(seg);

    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 5), ridgeMat);
    ridge.position.set(seg.position.x, seg.position.y + r * 0.92, seg.position.z);
    tailPivot.add(ridge);
  }

  // Head & Neck resting toward the left-front
  const headPivot = new THREE.Group();
  headPivot.position.set(-3.9, 2.35, 0.2);
  root.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.0, 2.4, 12), bodyMat);
  neck.rotation.z = Math.PI / 2 - 0.15;
  neck.position.set(-0.6, 0.35, 0);
  headPivot.add(neck);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.95, 2.55), bodyMat);
  skull.position.set(-2.2, 0.35, 0);
  skull.castShadow = true;
  headPivot.add(skull);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 2.0), bodyMat);
  snout.position.set(-4.3, 0.2, 0);
  snout.castShadow = true;
  headPivot.add(snout);

  // Hinged jaw
  const jawPivot = new THREE.Group();
  jawPivot.position.set(-2.4, -0.45, 0);
  headPivot.add(jawPivot);
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.62, 1.85), bellyMat);
  jaw.position.set(-1.3, -0.25, 0);
  jawPivot.add(jaw);

  // Iconic goofy-fierce teeth
  for (let i = 0; i < 4; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 5), toothMat);
    tooth.rotation.x = Math.PI;
    tooth.position.set(-3.5 - i * 0.52, -0.48, 0.85);
    headPivot.add(tooth);
    const tooth2 = tooth.clone();
    tooth2.position.z = -0.85;
    headPivot.add(tooth2);
  }

  // Expressive Eyes + Sleeping Eyelids
  const eyelids = [];
  for (const sz of [-1.28, 1.28]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), eyeWhiteMat);
    eye.position.set(-2.85, 0.72, sz);
    headPivot.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), pupilMat);
    pupil.position.set(-2.95, 0.72, sz + Math.sign(sz) * 0.26);
    headPivot.add(pupil);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.8, 0.24), eyelidMat);
    lid.position.set(-2.85, 0.72, sz + Math.sign(sz) * 0.14);
    headPivot.add(lid);
    eyelids.push(lid);
  }

  // Floating white surrender flag (hidden until poked & defeated!)
  const flagGroup = new THREE.Group();
  flagGroup.position.set(0.2, 4.9, 0);
  flagGroup.visible = false;
  const fPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6),
    new THREE.MeshStandardMaterial({ color: 0xdedede })
  );
  fPole.position.y = 1.6;
  flagGroup.add(fPole);
  const fCloth = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 1.25, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
  );
  fCloth.position.set(1.05, 2.5, 0);
  flagGroup.add(fCloth);
  root.add(flagGroup);

  // Floating Zzz sprites above nostrils
  const zTex = createZSpriteTexture();
  const zSprites = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: zTex, transparent: true, opacity: 0.85, depthWrite: false })
    );
    sp.position.set(-4.6, 2.4 + i * 1.4, 0.4);
    root.add(sp);
    zSprites.push({ sp, phase: i * 0.25 });
  }

  scene.add(root);

  return {
    root,
    mode: 'sleeping', // 'sleeping' | 'roar' | 'defeated'
    modeTime: 0,
    setMode(m) {
      this.mode = m;
      this.modeTime = 0;
      flagGroup.visible = m === 'defeated';
    },
    update(dt, time, wakefulness = 0) {
      this.modeTime += dt;

      if (this.mode === 'sleeping') {
        const breathRate = 1.15 + wakefulness * 1.65;
        const breathAmp = 0.065 + wakefulness * 0.055;
        const b = Math.sin(time * breathRate);
        torsoGroup.scale.set(1 + b * breathAmp * 0.35, 1 + b * breathAmp, 1 + b * breathAmp * 0.65);
        headPivot.position.y = 2.35 + Math.max(0, wakefulness - 0.35) * 1.35 + b * 0.14;
        headPivot.rotation.z = wakefulness > 0.6 ? Math.sin(time * 9) * 0.04 : b * 0.03;
        jawPivot.rotation.z = Math.max(0, b) * (0.06 + wakefulness * 0.16);

        // Tail twitches nervously when wakefulness climbs!
        tailPivot.rotation.y = wakefulness > 0.3 ? Math.sin(time * (2.5 + wakefulness * 6)) * wakefulness * 0.22 : Math.sin(time * 0.9) * 0.04;

        // Eyelids crack open subtly past 45% wakefulness
        const squint = Math.max(0, Math.min(0.62, (wakefulness - 0.42) * 1.1));
        for (const lid of eyelids) {
          lid.position.y = 0.72 + squint * 0.55;
        }
        eyeWhiteMat.emissiveIntensity = 0.35 + wakefulness * 1.8;

        for (const z of zSprites) {
          z.sp.visible = wakefulness < 0.88;
          z.phase = (z.phase + dt * (0.28 + wakefulness * 0.2)) % 1;
          z.sp.position.set(
            -4.6 - z.phase * 1.8 + Math.sin(z.phase * Math.PI * 2) * 0.45,
            2.2 + z.phase * 4.8,
            0.6
          );
          const s = 0.55 + z.phase * 0.85;
          z.sp.scale.set(s, s, 1);
          z.sp.material.opacity = Math.sin(z.phase * Math.PI) * (1 - wakefulness * 0.6);
        }
      } else if (this.mode === 'roar') {
        const t = Math.min(1, this.modeTime * 2.2);
        torsoGroup.scale.set(1, 1.18, 1);
        headPivot.position.y = 2.35 + t * 2.95;
        headPivot.rotation.z = -0.35 * t + Math.sin(time * 24) * 0.1;
        jawPivot.rotation.z = 0.55 * t;
        tailPivot.rotation.y = Math.sin(time * 16) * 0.45;
        for (const lid of eyelids) lid.position.y = 1.45;
        eyeWhiteMat.emissiveIntensity = 3.2;
        for (const z of zSprites) z.sp.visible = false;
      } else if (this.mode === 'defeated') {
        const hop = Math.max(0, Math.sin(Math.min(1, this.modeTime * 2.4) * Math.PI)) * 1.4;
        torsoGroup.position.y = 2.0 + hop;
        torsoGroup.scale.set(1.06, 0.86, 1.06);
        headPivot.position.y = 2.1 + hop * 0.9;
        headPivot.rotation.z = 0.14;
        jawPivot.rotation.z = 0.18 + Math.sin(time * 5) * 0.04;
        for (const lid of eyelids) lid.position.y = 1.25;
        eyeWhiteMat.emissiveIntensity = 0.5;
        flagGroup.rotation.z = Math.sin(time * 4.2) * 0.12;
        for (const z of zSprites) z.sp.visible = false;
      }
    },
  };
}
