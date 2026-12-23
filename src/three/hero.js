import * as THREE from 'three';
import { SUIT_PALETTES } from '../core/constants.js';
import { createSwordMesh } from './monolith.js';
import { createHeroFaceTexture } from './textures.js';

export function createHero(scene, initialSuitKey = 'vermilion') {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const happyFaceTex = createHeroFaceTexture('happy');
  const panicFaceTex = createHeroFaceTexture('panic');

  const plastic = (hex, rough = 0.28) =>
    new THREE.MeshPhysicalMaterial({
      color: hex,
      roughness: rough,
      metalness: 0.04,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    });

  const palette = SUIT_PALETTES[initialSuitKey] ?? SUIT_PALETTES.vermilion;

  const torsoMat = plastic(palette.torso, 0.3);
  const pantsMat = plastic(palette.pants, 0.32);
  const capMat = plastic(palette.cap, 0.26);
  const bootsMat = plastic(palette.boots, 0.45);
  const strapMat = plastic(palette.strap, 0.45);
  const leftHandMat = plastic(palette.skin, 0.24);
  const rightHandMat = plastic(palette.skin, 0.24);
  const headMat = new THREE.MeshPhysicalMaterial({
    map: happyFaceTex,
    roughness: 0.24,
    metalness: 0.03,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
  });

  // Hip & Legs
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.28), pantsMat);
  hips.position.y = 0.44;
  hips.castShadow = true;
  bodyPivot.add(hips);

  function buildLeg(sideX) {
    const legPivot = new THREE.Group();
    legPivot.position.set(sideX, 0.42, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.24), pantsMat);
    thigh.position.y = -0.15;
    thigh.castShadow = true;
    legPivot.add(thigh);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.32), bootsMat);
    boot.position.set(0, -0.34, 0.04);
    boot.castShadow = true;
    legPivot.add(boot);
    bodyPivot.add(legPivot);
    return legPivot;
  }
  const leftLeg = buildLeg(-0.13);
  const rightLeg = buildLeg(0.13);

  // Classic Lego tapered-style Torso + Climbing Harness detail
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.44, 0.28), torsoMat);
  torso.position.y = 0.72;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Harness straps across front & back
  for (const sx of [-0.14, 0.14]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.305), strapMat);
    strap.position.set(sx, 0.72, 0);
    bodyPivot.add(strap);
  }
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.31), strapMat);
  belt.position.set(0, 0.54, 0);
  bodyPivot.add(belt);

  // Tiny chalk bag on back hip
  const chalkBag = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.9 })
  );
  chalkBag.position.set(0.12, 0.52, -0.2);
  bodyPivot.add(chalkBag);

  // Neck + Cylindrical Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 10), plastic(palette.skin, 0.25));
  neck.position.y = 0.96;
  bodyPivot.add(neck);

  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 18), headMat);
  head.position.y = 1.13;
  // Align canvas UV center (x=128) toward -Z (facing wall) or +Z (facing camera on summit)
  head.rotation.y = Math.PI / 2;
  head.castShadow = true;
  bodyPivot.add(head);

  // Adventurer Cap + Headlamp
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat);
  capDome.position.y = 1.2;
  capDome.castShadow = true;
  bodyPivot.add(capDome);

  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.22), capMat);
  brim.position.set(0, 1.22, 0.17);
  bodyPivot.add(brim);

  const headlamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.07, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xfff5c0, emissive: 0xffe47a, emissiveIntensity: 1.5 })
  );
  headlamp.position.set(0, 1.29, 0.19);
  bodyPivot.add(headlamp);

  // Articulated Arms with iconic C-clamp toy hands
  function buildArm(sideX, handMat) {
    const pivot = new THREE.Group();
    pivot.position.set(sideX, 0.88, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.34, 10), torsoMat);
    sleeve.position.y = -0.15;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    // Classic curved C-clamp hand silhouette
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.36, 0.02);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), handMat);
    handGroup.add(wrist);
    const claw = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.032, 8, 12, Math.PI * 1.45),
      handMat
    );
    claw.position.y = -0.07;
    claw.rotation.z = Math.PI * 0.78;
    handGroup.add(claw);
    pivot.add(handGroup);

    bodyPivot.add(pivot);
    return { pivot, handGroup, handMat };
  }
  const leftArm = buildArm(-0.33, leftHandMat);
  const rightArm = buildArm(0.33, rightHandMat);

  // Carryable sword attached to right hand
  const heldSword = createSwordMesh();
  heldSword.position.set(0, -0.05, 0.08);
  heldSword.rotation.x = Math.PI * 0.42;
  heldSword.scale.set(0.75, 0.75, 0.75);
  heldSword.visible = false;
  rightArm.handGroup.add(heldSword);

  // Expanding stealth sound ring mesh under boots (Summit phase)
  const noiseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  noiseRing.rotation.x = -Math.PI / 2;
  noiseRing.position.y = 0.06;
  root.add(noiseRing);

  // Subtle chalk/slip particle burst pool
  const puffCount = 24;
  const puffGeo = new THREE.SphereGeometry(0.09, 6, 6);
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xfbf8f1, transparent: true, opacity: 0.75 });
  const puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, puffCount);
  puffMesh.frustumCulled = false;
  scene.add(puffMesh);
  const puffs = Array.from({ length: puffCount }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.5,
  }));
  const dummy = new THREE.Object3D();

  let puffCursor = 0;
  function spawnPuff(worldPos, count = 4, isSlip = false) {
    for (let i = 0; i < count; i++) {
      const p = puffs[puffCursor];
      puffCursor = (puffCursor + 1) % puffCount;
      p.active = true;
      p.x = worldPos.x + (Math.random() - 0.5) * 0.25;
      p.y = worldPos.y + (Math.random() - 0.5) * 0.2;
      p.z = worldPos.z + (Math.random() - 0.5) * 0.2;
      p.vx = (Math.random() - 0.5) * 2.4;
      p.vy = isSlip ? 1.0 + Math.random() * 1.4 : (Math.random() - 0.3) * 1.8;
      p.vz = 0.8 + Math.random() * 1.5;
      p.life = 0;
      p.maxLife = isSlip ? 0.36 : 0.52;
    }
  }

  let ringScale = 0.1;
  let ringAlpha = 0;
  const tmpColor = new THREE.Color();
  let skinHex = palette.skin;

  scene.add(root);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    heldSword,
    noiseRing,
    setSuit(suitKey) {
      const pal = SUIT_PALETTES[suitKey] ?? SUIT_PALETTES.vermilion;
      torsoMat.color.setHex(pal.torso);
      pantsMat.color.setHex(pal.pants);
      capMat.color.setHex(pal.cap);
      bootsMat.color.setHex(pal.boots);
      strapMat.color.setHex(pal.strap);
      skinHex = pal.skin;
    },
    setPanic(isPanic) {
      const target = isPanic ? panicFaceTex : happyFaceTex;
      if (headMat.map !== target) {
        headMat.map = target;
        headMat.needsUpdate = true;
      }
    },
    spawnPuff,
    pulseNoiseRing(strength = 0.4) {
      ringScale = 0.35;
      ringAlpha = Math.min(0.85, 0.2 + strength * 0.65);
      noiseRing.material.color.setHex(strength > 0.55 ? 0xff5a42 : 0xffe066);
    },
    setHandFeedback(side, status, pulse) {
      const mat = side === 'left' ? leftHandMat : rightHandMat;
      if (status === 'danger') {
        tmpColor.setHex(0xff3e30).lerp(new THREE.Color(skinHex), 0.2 + 0.2 * Math.sin(pulse * 18));
        mat.color.copy(tmpColor);
        mat.emissive.setHex(0xff2a1c);
        mat.emissiveIntensity = 0.45;
      } else if (status === 'slip') {
        mat.color.setHex(0xff9b38);
        mat.emissive.setHex(0xff6b1a);
        mat.emissiveIntensity = 0.28;
      } else if (status === 'stud') {
        mat.color.setHex(0xffe169);
        mat.emissive.setHex(0x45e3a4);
        mat.emissiveIntensity = 0.35;
      } else if (status === 'grab') {
        mat.color.setHex(skinHex);
        mat.emissive.setHex(0x52c2ff);
        mat.emissiveIntensity = 0.16;
      } else {
        mat.color.setHex(skinHex);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    },
    updatePoseClimbing(time, state) {
      bodyPivot.rotation.set(0, Math.PI, 0); // Face the wall (-Z)! Wait: front of hero local is +Z, facing wall is rotateY(PI)
      // Slight tremble when low stamina or slipping!
      const tremble = state.slipWarning > 0.2 ? Math.sin(time * 42) * 0.055 * state.slipWarning : 0;
      bodyPivot.position.set(tremble, 0, 0);

      // Left arm reaches up/out when gripping, lowers/swings when free
      if (state.leftGrip) {
        leftArm.pivot.rotation.set(
          -Math.PI * 0.72 + state.leftReachY * 0.35,
          0,
          0.32 - state.leftReachX * 0.25
        );
      } else {
        leftArm.pivot.rotation.set(-Math.PI * 0.35 + Math.sin(time * 5) * 0.12, 0, 0.48);
      }

      if (state.rightGrip) {
        rightArm.pivot.rotation.set(
          -Math.PI * 0.72 + state.rightReachY * 0.35,
          0,
          -0.32 + state.rightReachX * 0.25
        );
      } else {
        rightArm.pivot.rotation.set(-Math.PI * 0.35 + Math.cos(time * 5) * 0.12, 0, -0.48);
      }

      const legCycle = Math.sin(time * (4 + state.climbSpeed * 2.5));
      const kick = state.attachedCritter ? Math.sin(time * 26) * 0.55 : 0;
      leftLeg.rotation.x = state.onLedge ? 0 : -0.2 + legCycle * (state.climbSpeed > 0.2 ? 0.36 : 0.06) + kick;
      rightLeg.rotation.x = state.onLedge ? 0 : -0.2 - legCycle * (state.climbSpeed > 0.2 ? 0.36 : 0.06) - kick;
    },
    updatePoseSummit(time, moveSpeed, isSneaking, pokeAnim = 0) {
      bodyPivot.position.set(0, 0, 0);
      const stepFreq = isSneaking ? 6.5 : 13.0;
      const swing = moveSpeed > 0.1 ? Math.sin(time * stepFreq) : 0;
      const amp = isSneaking ? 0.25 : 0.62;
      bodyPivot.position.y = Math.abs(swing) * (isSneaking ? 0.03 : 0.09);
      bodyPivot.rotation.x = isSneaking ? 0.2 : 0.08;
      leftLeg.rotation.x = swing * amp;
      rightLeg.rotation.x = -swing * amp;
      leftArm.pivot.rotation.set(-swing * amp * 0.7, 0, isSneaking ? 0.22 : 0.12);
      if (pokeAnim > 0) {
        rightArm.pivot.rotation.set(-Math.PI * 0.78 - Math.sin(pokeAnim * Math.PI) * 0.45, 0, -0.1);
      } else {
        rightArm.pivot.rotation.set(heldSword.visible ? -Math.PI * 0.36 : swing * amp * 0.6, 0, -0.16);
      }
    },
    updateEffects(dt) {
      if (ringAlpha > 0.01) {
        ringScale += dt * 4.4;
        ringAlpha = Math.max(0, ringAlpha - dt * 1.1);
        noiseRing.scale.set(ringScale, ringScale, 1);
        noiseRing.material.opacity = ringAlpha;
      } else {
        noiseRing.material.opacity = 0;
      }

      let anyActive = false;
      for (let i = 0; i < puffCount; i++) {
        const p = puffs[i];
        if (!p.active) {
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          puffMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
        anyActive = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          dummy.scale.set(0, 0, 0);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const k = 1 - p.life / p.maxLife;
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.setScalar(k * 1.15);
        }
        dummy.updateMatrix();
        puffMesh.setMatrixAt(i, dummy.matrix);
      }
      if (anyActive) puffMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
