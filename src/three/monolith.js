import * as THREE from 'three';
import {
  BOX_DEPTH,
  BOX_WIDTH,
  FRONT_FACE_Z,
  POKE_SPOT_POS,
  REST_LEDGES,
  SUMMIT_Y,
  SWORD_PLINTH_POS,
  TOWER_HEIGHT,
} from '../core/constants.js';
import {
  createMeadowGroundTexture,
  createMonolithFrontTexture,
  createMonolithSideTexture,
  createSummitGroundTexture,
  createWoodDeckTexture,
} from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildMonolithWorld(scene) {
  const root = new THREE.Group();
  scene.add(root);

  const frontTex = createMonolithFrontTexture();
  const sideTex = createMonolithSideTexture();
  const woodTex = createWoodDeckTexture();
  const summitTex = createSummitGroundTexture();
  const meadowTex = createMeadowGroundTexture();

  // Giant rectangular box with distinct biome-painted front face and ruler-ticked sides
  const sideMat = new THREE.MeshStandardMaterial({
    map: sideTex,
    roughness: 0.68,
    metalness: 0.14,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.62,
    metalness: 0.16,
  });
  const topMat = new THREE.MeshStandardMaterial({
    map: summitTex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const bottomMat = new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.9 });

  // BoxGeometry face order: +x, -x, +y, -y, +z (front), -z (back)
  const boxGeo = new THREE.BoxGeometry(BOX_WIDTH, TOWER_HEIGHT, BOX_DEPTH);
  const monolithMesh = new THREE.Mesh(boxGeo, [
    sideMat,
    sideMat,
    topMat,
    bottomMat,
    frontMat,
    sideMat,
  ]);
  monolithMesh.position.set(0, TOWER_HEIGHT / 2, 0);
  monolithMesh.receiveShadow = true;
  monolithMesh.castShadow = true;
  root.add(monolithMesh);

  // Corner steel angle brackets framing the towering box silhouette
  const cornerMat = new THREE.MeshStandardMaterial({
    color: 0x3b444f,
    roughness: 0.42,
    metalness: 0.65,
  });
  const cornerGeo = new THREE.BoxGeometry(1.15, TOWER_HEIGHT + 0.4, 1.15);
  const corners = [
    [-BOX_WIDTH / 2, -BOX_DEPTH / 2],
    [BOX_WIDTH / 2, -BOX_DEPTH / 2],
    [-BOX_WIDTH / 2, BOX_DEPTH / 2],
    [BOX_WIDTH / 2, BOX_DEPTH / 2],
  ];
  for (const [cx, cz] of corners) {
    const rail = new THREE.Mesh(cornerGeo, cornerMat);
    rail.position.set(cx, TOWER_HEIGHT / 2, cz);
    rail.castShadow = true;
    rail.receiveShadow = true;
    root.add(rail);
  }

  // Instanced corner bolts for dramatic scale sensation
  const boltGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.25, 6);
  boltGeo.rotateX(Math.PI / 2);
  const boltMat = new THREE.MeshStandardMaterial({ color: 0x8d97a4, metalness: 0.72, roughness: 0.35 });
  const boltRows = 40;
  const boltInst = new THREE.InstancedMesh(boltGeo, boltMat, boltRows * 4);
  const dummy = new THREE.Object3D();
  let bIdx = 0;
  for (let i = 0; i < boltRows; i++) {
    const by = 4 + i * 4.9;
    const positions = [
      [-BOX_WIDTH / 2 + 0.15, by, FRONT_FACE_Z + 0.56],
      [BOX_WIDTH / 2 - 0.15, by, FRONT_FACE_Z + 0.56],
      [-BOX_WIDTH / 2 + 0.75, by, FRONT_FACE_Z + 0.08],
      [BOX_WIDTH / 2 - 0.75, by, FRONT_FACE_Z + 0.08],
    ];
    for (const [px, py, pz] of positions) {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boltInst.setMatrixAt(bIdx++, dummy.matrix);
    }
  }
  boltInst.instanceMatrix.needsUpdate = true;
  root.add(boltInst);

  // Ground Meadow & Toy-Base Apron
  const groundGeo = new THREE.CircleGeometry(420, 48);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: meadowTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  root.add(ground);

  // Concrete / timber foundation plinth around the giant box
  const plinthGeo = new THREE.BoxGeometry(BOX_WIDTH + 9, 0.85, BOX_DEPTH + 10);
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xcab596, roughness: 0.86 });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.set(0, 0.15, 1.5);
  plinth.receiveShadow = true;
  root.add(plinth);

  // Welcome miniature flag archway at ground start (framed cleanly behind start holds)
  const archMat = new THREE.MeshStandardMaterial({ color: 0xef5b3a, roughness: 0.4, metalness: 0.1 });
  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 4.9, 8);
  for (const sx of [-4.6, 4.6]) {
    const post = new THREE.Mesh(postGeo, archMat);
    post.position.set(sx, 2.55, FRONT_FACE_Z + 4.4);
    post.castShadow = true;
    root.add(post);
  }
  const archCanvas = document.createElement('canvas');
  archCanvas.width = 512;
  archCanvas.height = 96;
  const actx = archCanvas.getContext('2d');
  actx.fillStyle = '#f5c84c';
  actx.fillRect(0, 0, 512, 96);
  actx.fillStyle = '#d99824';
  actx.fillRect(0, 0, 512, 8);
  actx.fillRect(0, 88, 512, 8);
  actx.fillStyle = '#332014';
  actx.font = '900 32px "Inter", system-ui, sans-serif';
  actx.textAlign = 'center';
  actx.textBaseline = 'middle';
  actx.fillText('BASE CAMP  ▲  1000m', 256, 50);
  const archTex = new THREE.CanvasTexture(archCanvas);
  archTex.colorSpace = THREE.SRGBColorSpace;
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.85, 0.24),
    new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.45 })
  );
  banner.position.set(0, 4.65, FRONT_FACE_Z + 4.4);
  banner.castShadow = true;
  root.add(banner);

  // Surrounding stylized pine trees & boulders for massive 1:1000 scale feeling
  buildMeadowProps(root);

  // Build protruding 3D climbing holds (InstancedMesh)
  const holds = buildClimbingHolds(root);

  // Build 5 Rest Ledges with waving pennant flags & lanterns
  const ledgeFlags = [];
  const woodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.78 });
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x454e59, roughness: 0.45, metalness: 0.55 });
  const lanternLights = [];

  for (const ledge of REST_LEDGES) {
    const group = new THREE.Group();
    group.position.set(ledge.x, ledge.y, FRONT_FACE_Z + ledge.depth / 2);

    // Main deck slab
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(ledge.width, 0.9, ledge.depth),
      woodMat
    );
    deck.position.y = -0.45;
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Bright edge trim for clear visual readability when climbing
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(ledge.width + 0.16, 0.24, ledge.depth + 0.16),
      new THREE.MeshStandardMaterial({ color: ledge.flagColor, roughness: 0.45 })
    );
    trim.position.y = -0.08;
    group.add(trim);

    // Support brackets underneath
    for (const bx of [-ledge.width * 0.36, 0, ledge.width * 0.36]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, ledge.depth * 1.1), bracketMat);
      strut.position.set(bx, -1.65, -0.55);
      strut.rotation.x = 0.55;
      group.add(strut);
    }

    // Little decorative supply crate on ledge corner
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.95, 1.05),
      new THREE.MeshStandardMaterial({ color: 0xdf9c55, roughness: 0.75 })
    );
    crate.position.set(ledge.width / 2 - 1.4, 0.48, -ledge.depth / 2 + 1.1);
    crate.castShadow = true;
    group.add(crate);

    // Waving Flag Pole & Flag (shows wind direction/strength diegetically!)
    const poleX = -ledge.width / 2 + 1.25;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 4.3, 8),
      new THREE.MeshStandardMaterial({ color: 0xdedede, metalness: 0.6, roughness: 0.35 })
    );
    pole.position.set(poleX, 2.15, ledge.depth / 2 - 0.8);
    group.add(pole);

    const flagGeo = new THREE.PlaneGeometry(2.3, 0.95, 5, 1);
    flagGeo.translate(1.15, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({
      color: ledge.flagColor,
      side: THREE.DoubleSide,
      roughness: 0.55,
    });
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(poleX, 3.7, ledge.depth / 2 - 0.8);
    group.add(flag);
    ledgeFlags.push({ mesh: flag, basePositions: Float32Array.from(flagGeo.attributes.position.array), seed: ledge.y });

    // Glowing Camp Lantern
    const lanternStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 1.3, 8),
      bracketMat
    );
    lanternStand.position.set(poleX + 1.35, 0.65, -ledge.depth / 2 + 1.0);
    group.add(lanternStand);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({
        color: 0xfff3be,
        emissive: 0xffa83d,
        emissiveIntensity: 2.0,
        roughness: 0.2,
      })
    );
    bulb.position.set(poleX + 1.35, 1.48, -ledge.depth / 2 + 1.0);
    group.add(bulb);

    const pt = new THREE.PointLight(0xffb454, 10, 14, 1.6);
    pt.position.copy(bulb.position);
    group.add(pt);
    lanternLights.push(pt);

    root.add(group);
  }

  // Summit Sanctuary Props (Sword plinth, lanterns, twigs, glowing poke zone)
  const summitGroup = buildSummitSanctuary(root, lanternLights);

  // Floating Cumulus Cloud Layer & Storm Cloud Ring
  const clouds = buildCloudRings(root);

  return {
    root,
    holds,
    ledgeFlags,
    clouds,
    lanternLights,
    swordPlinth: summitGroup.swordPlinth,
    plinthSword: summitGroup.plinthSword,
    pokeRing: summitGroup.pokeRing,
    noisyPatches: summitGroup.noisyPatches,
    qualityLightsEnabled: true,
    setQuality(quality) {
      this.qualityLightsEnabled = quality === 'high';
      if (!this.qualityLightsEnabled) {
        for (const l of lanternLights) l.visible = false;
      }
    },
    updateLights(focusY) {
      if (!this.qualityLightsEnabled) return;
      for (const l of lanternLights) {
        const wy = l.parent?.position?.y ?? 0;
        l.visible = Math.abs(wy - focusY) < 42;
      }
    },
  };
}

function buildMeadowProps(root) {
  const rand = seededRand(42);
  const treeCount = 72;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.52, 3.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x734e32, roughness: 0.9 });
  const foliageGeo = new THREE.ConeGeometry(2.1, 5.2, 7);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b7d4e, roughness: 0.8 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
  trunks.castShadow = true;
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 34 + rand() * 145;
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    const s = 0.7 + rand() * 1.45;
    dummy.position.set(tx, 1.5 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 4.9 * s, tz);
    dummy.scale.set(s, s * (0.9 + rand() * 0.35), s);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  root.add(trunks, crowns);

  // Decorative toy blocks scattered around base meadow
  const blockGeo = new THREE.BoxGeometry(2.6, 1.8, 2.6);
  const blockColors = [0xef5b3a, 0x2c74b3, 0xf2c14e, 0x5aa469];
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(
      blockGeo,
      new THREE.MeshStandardMaterial({ color: blockColors[i % blockColors.length], roughness: 0.38, metalness: 0.05 })
    );
    const a = rand() * Math.PI * 2;
    const d = 29 + rand() * 22;
    if (Math.sin(a) > 0.65 && Math.abs(Math.cos(a)) < 0.35) continue;
    m.position.set(Math.cos(a) * d, 0.9, Math.sin(a) * d);
    m.rotation.y = rand() * Math.PI;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
  }
}

function buildClimbingHolds(root) {
  const rand = seededRand(1337);
  const holdsData = [];

  // Curated zig-zag climbing path connecting ground -> every rest ledge -> summit
  const waypoints = [
    { x: 0, y: 1.5 },
    ...REST_LEDGES.map((l) => ({ x: l.x, y: l.y })),
    { x: 0, y: SUMMIT_Y - 1.5 },
  ];

  // Guarantee solid stud holds along the main path
  for (let seg = 0; seg < waypoints.length - 1; seg++) {
    const a = waypoints[seg];
    const b = waypoints[seg + 1];
    const dy = b.y - a.y;
    const steps = Math.ceil(dy / 2.25);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const baseX = a.x + (b.x - a.x) * t + Math.sin(t * Math.PI * 3 + seg * 1.4) * 3.8;
      const py = a.y + dy * t;
      const clampedX = Math.max(-18.2, Math.min(18.2, baseX));
      const isUpper = py > 135;
      const isMid = py > 85 && py <= 135;
      const roll = rand();
      const type = isUpper && roll > 0.68 ? 'ice' : isMid && roll > 0.8 ? 'loose' : i % 4 === 0 ? 'gold' : 'stud';
      holdsData.push({
        x: clampedX,
        y: py,
        radius: type === 'gold' ? 1.1 : 0.92,
        type,
        looseTimer: 0,
        falling: false,
        fallen: false,
        baseY: py,
        velY: 0,
      });

      // Paired adjacent handhold so dual-hand climbs feel super tactile!
      if (i % 2 === 0) {
        const offsetX = clampedX + (rand() > 0.5 ? 2.1 : -2.1);
        holdsData.push({
          x: Math.max(-18.5, Math.min(18.5, offsetX)),
          y: py + (rand() - 0.5) * 0.7,
          radius: 0.9,
          type: isUpper && rand() > 0.65 ? 'ice' : 'stud',
          looseTimer: 0,
          falling: false,
          fallen: false,
          baseY: py,
          velY: 0,
        });
      }
    }
  }

  // Additional scattered exploratory & speed-lane holds across the giant face
  for (let i = 0; i < 210; i++) {
    const px = -19.0 + rand() * 38.0;
    const py = 2.6 + rand() * (SUMMIT_Y - 5.2);
    // Avoid overlapping too densely
    const tooClose = holdsData.some((h) => Math.hypot(h.x - px, h.y - py) < 2.2);
    if (tooClose) continue;
    const r = rand();
    let type = 'stud';
    if (py > 142 && r > 0.58) type = 'ice';
    else if (py > 52 && r > 0.76) type = 'loose';
    else if (r < 0.14) type = 'gold';
    holdsData.push({
      x: px,
      y: py,
      radius: type === 'gold' ? 1.05 : 0.88,
      type,
      looseTimer: 0,
      falling: false,
      fallen: false,
      baseY: py,
      velY: 0,
    });
  }

  // Create InstancedMesh of toy-brick cylindrical studs!
  const holdGeo = new THREE.CylinderGeometry(0.62, 0.7, 0.52, 12);
  holdGeo.rotateX(Math.PI / 2);
  const holdMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });

  const holdMesh = new THREE.InstancedMesh(holdGeo, holdMat, holdsData.length);
  holdMesh.receiveShadow = true;
  holdMesh.castShadow = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  holdsData.forEach((h, i) => {
    dummy.position.set(h.x, h.y, FRONT_FACE_Z + 0.25);
    const s = h.type === 'gold' ? 1.18 : h.type === 'loose' ? 0.96 : 1.0;
    dummy.scale.set(s, s, h.type === 'gold' ? 1.2 : 1.0);
    dummy.updateMatrix();
    holdMesh.setMatrixAt(i, dummy.matrix);

    if (h.type === 'gold') color.setHex(0xffc93c);
    else if (h.type === 'loose') color.setHex(0xc96b45);
    else if (h.type === 'ice') color.setHex(0x88e1ff);
    else color.setHex(0x52c287);
    holdMesh.setColorAt(i, color);
    h.instanceIndex = i;
  });

  holdMesh.instanceMatrix.needsUpdate = true;
  if (holdMesh.instanceColor) holdMesh.instanceColor.needsUpdate = true;
  root.add(holdMesh);

  return {
    data: holdsData,
    mesh: holdMesh,
    update(dt) {
      let dirty = false;
      for (let i = 0; i < holdsData.length; i++) {
        const h = holdsData[i];
        if (h.falling && !h.fallen) {
          h.velY -= 22 * dt;
          h.y += h.velY * dt;
          dummy.position.set(h.x, h.y, FRONT_FACE_Z + 0.25);
          dummy.rotation.set(h.velY * 0.08, 0, h.velY * 0.12);
          dummy.scale.set(0.95, 0.95, 0.95);
          dummy.updateMatrix();
          holdMesh.setMatrixAt(i, dummy.matrix);
          dirty = true;
          if (h.y < -2) h.fallen = true;
        } else if (h.looseTimer > 0) {
          const wob = Math.sin(h.looseTimer * 48) * 0.11;
          dummy.position.set(h.x + wob, h.y, FRONT_FACE_Z + 0.25);
          dummy.rotation.set(0, 0, wob * 1.4);
          dummy.scale.set(0.96, 0.96, 1.0);
          dummy.updateMatrix();
          holdMesh.setMatrixAt(i, dummy.matrix);
          dirty = true;
        }
      }
      if (dirty) holdMesh.instanceMatrix.needsUpdate = true;
    },
    resetLoose() {
      for (let i = 0; i < holdsData.length; i++) {
        const h = holdsData[i];
        h.y = h.baseY;
        h.looseTimer = 0;
        h.falling = false;
        h.fallen = false;
        h.velY = 0;
        dummy.position.set(h.x, h.y, FRONT_FACE_Z + 0.25);
        dummy.rotation.set(0, 0, 0);
        const s = h.type === 'gold' ? 1.18 : h.type === 'loose' ? 0.96 : 1.0;
        dummy.scale.set(s, s, h.type === 'gold' ? 1.2 : 1.0);
        dummy.updateMatrix();
        holdMesh.setMatrixAt(i, dummy.matrix);
      }
      holdMesh.instanceMatrix.needsUpdate = true;
    },
  };
}

function buildSummitSanctuary(root, lanternLights) {
  const g = new THREE.Group();
  g.position.y = SUMMIT_Y;

  // Parapet stone rim studs
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcab991, roughness: 0.72 });
  const rimGeo = new THREE.BoxGeometry(2.1, 0.95, 1.15);
  for (let x = -20; x <= 20; x += 4) {
    for (const z of [-14.4, 14.4]) {
      // Leave climbing entry notch at front center!
      if (z > 0 && Math.abs(x) < 5.5) continue;
      const b = new THREE.Mesh(rimGeo, stoneMat);
      b.position.set(x, 0.48, z);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
    }
  }
  for (let z = -11; z <= 11; z += 4.4) {
    for (const x of [-21.4, 21.4]) {
      const b = new THREE.Mesh(rimGeo, stoneMat);
      b.rotation.y = Math.PI / 2;
      b.position.set(x, 0.48, z);
      b.castShadow = true;
      b.receiveShadow = true;
      g.add(b);
    }
  }

  // Warm corner braziers guiding the eye across the summit
  const brazierMat = new THREE.MeshStandardMaterial({ color: 0x3f3328, roughness: 0.6, metalness: 0.5 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfff0aa,
    emissive: 0xff9a2e,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  for (const [bx, bz] of [[-18, 11], [18, 11], [-18, -11], [18, -11]]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 1.3, 8), brazierMat);
    bowl.position.set(bx, 0.65, bz);
    g.add(bowl);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 7), flameMat);
    flame.position.set(bx, 1.75, bz);
    g.add(flame);
    const light = new THREE.PointLight(0xffb35c, 16, 26, 1.5);
    light.position.set(bx, 2.5, bz);
    g.add(light);
    lanternLights.push(light);
  }

  // Instanced golden grass tufts
  const tuftGeo = new THREE.ConeGeometry(0.24, 0.9, 5);
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xc2b955, roughness: 0.85 });
  const rand = seededRand(808);
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 90);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 90; i++) {
    const x = -19.5 + rand() * 39;
    const z = -12.5 + rand() * 25;
    if (Math.hypot(x, z + 2) < 7.2) {
      dummy.scale.set(0, 0, 0);
    } else {
      dummy.position.set(x, 0.35, z);
      dummy.scale.set(0.7 + rand() * 0.7, 0.6 + rand() * 0.9, 0.7 + rand() * 0.7);
    }
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);
  }
  tufts.instanceMatrix.needsUpdate = true;
  g.add(tufts);

  // Sword Plinth on left side of summit entrance
  const swordPlinth = new THREE.Group();
  swordPlinth.position.set(SWORD_PLINTH_POS.x, 0, SWORD_PLINTH_POS.z);
  const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.7, 0.95, 8), stoneMat);
  stoneBase.position.y = 0.48;
  stoneBase.castShadow = true;
  swordPlinth.add(stoneBase);

  const plinthRing = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.15, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  plinthRing.rotation.x = -Math.PI / 2;
  plinthRing.position.y = 0.08;
  swordPlinth.add(plinthRing);

  const plinthSword = createSwordMesh();
  plinthSword.position.set(0, 2.05, 0);
  plinthSword.rotation.z = 0.25;
  plinthSword.scale.set(1.5, 1.5, 1.5);
  swordPlinth.add(plinthSword);
  g.add(swordPlinth);

  // Glowing golden poke spot ring behind/beside the sleeping dinosaur
  const pokeRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.85, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  pokeRing.rotation.x = -Math.PI / 2;
  pokeRing.position.set(POKE_SPOT_POS.x, 0.09, POKE_SPOT_POS.z);
  g.add(pokeRing);

  // Crunchy twig patches (stepping on them raises noise!)
  const noisyCoords = [
    { x: -4.2, z: 7.4, r: 2.1 },
    { x: 6.2, z: 6.2, r: 2.0 },
    { x: -9.8, z: -3.2, r: 2.2 },
    { x: 9.8, z: -1.8, r: 2.1 },
  ];
  const noisyPatches = [];
  const twigMat = new THREE.MeshStandardMaterial({ color: 0x73492a, roughness: 0.92 });
  for (const nc of noisyCoords) {
    const patch = new THREE.Group();
    patch.position.set(nc.x, 0.05, nc.z);
    for (let k = 0; k < 9; k++) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 1.2 + rand() * 0.9), twigMat);
      tw.position.set((rand() - 0.5) * nc.r * 1.4, 0.04, (rand() - 0.5) * nc.r * 1.4);
      tw.rotation.y = rand() * Math.PI;
      patch.add(tw);
    }
    const warn = new THREE.Mesh(
      new THREE.CircleGeometry(nc.r, 18),
      new THREE.MeshBasicMaterial({ color: 0x73492a, transparent: true, opacity: 0.22 })
    );
    warn.rotation.x = -Math.PI / 2;
    warn.position.y = 0.02;
    patch.add(warn);
    g.add(patch);
    noisyPatches.push(nc);
  }

  root.add(g);
  return { swordPlinth, plinthSword, pokeRing, noisyPatches };
}

export function createSwordMesh() {
  const sword = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2fa,
    emissive: 0x4ca6d9,
    emissiveIntensity: 0.25,
    metalness: 0.85,
    roughness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffcb42,
    metalness: 0.78,
    roughness: 0.25,
  });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.75 });

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.55, 0.06), bladeMat);
  blade.position.y = 0.92;
  sword.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 4), bladeMat);
  tip.rotation.y = Math.PI / 4;
  tip.position.y = 1.84;
  sword.add(tip);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.14), goldMat);
  guard.position.y = 0.12;
  sword.add(guard);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.36, 8), gripMat);
  hilt.position.y = -0.12;
  sword.add(hilt);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), goldMat);
  pommel.position.y = -0.32;
  sword.add(pommel);
  return sword;
}

function buildCloudRings(root) {
  const rand = seededRand(909);
  const group = new THREE.Group();
  const cloudPuffs = [];

  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf8,
    roughness: 0.92,
    metalness: 0.0,
  });
  const stormMat = new THREE.MeshStandardMaterial({
    color: 0x5d728a,
    roughness: 0.96,
    metalness: 0.0,
  });

  // Lower & mid puffy cumulus clouds framing the left/right/back horizon without blocking the climbing wall
  for (let i = 0; i < 20; i++) {
    const cg = new THREE.Group();
    const angle = (i / 20) * Math.PI * 2 + rand() * 0.2;
    const dist = 84 + rand() * 95;
    const y = i % 2 === 0 ? 74 + rand() * 24 : 114 + rand() * 18;
    cg.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
    const puffs = 3 + Math.floor(rand() * 2);
    for (let p = 0; p < puffs; p++) {
      const m = new THREE.Mesh(puffGeo, whiteMat);
      m.scale.set(9 + rand() * 7, 3.6 + rand() * 3.0, 6.5 + rand() * 6);
      m.position.set((p - puffs / 2) * 7.2, (rand() - 0.5) * 2.2, (rand() - 0.5) * 3.5);
      cg.add(m);
    }
    group.add(cg);
    cloudPuffs.push({ group: cg, angle, dist, speed: 0.006 + rand() * 0.008 });
  }

  // Dramatic storm cloud deck swirling around 155–184m right below the sunlit summit!
  for (let i = 0; i < 16; i++) {
    const cg = new THREE.Group();
    const angle = (i / 16) * Math.PI * 2;
    const dist = 76 + rand() * 58;
    const y = 152 + rand() * 28;
    cg.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
    for (let p = 0; p < 3; p++) {
      const m = new THREE.Mesh(puffGeo, stormMat);
      m.scale.set(10.5 + rand() * 7, 4.2 + rand() * 2.8, 8 + rand() * 6);
      m.position.set((p - 1) * 8.5, (rand() - 0.5) * 1.8, (rand() - 0.5) * 4.5);
      cg.add(m);
    }
    group.add(cg);
    cloudPuffs.push({ group: cg, angle, dist, speed: 0.02 + rand() * 0.02 });
  }

  root.add(group);
  return {
    update(dt, windMul = 1) {
      for (const c of cloudPuffs) {
        c.angle += c.speed * windMul * dt;
        c.group.position.x = Math.cos(c.angle) * c.dist;
        c.group.position.z = Math.sin(c.angle) * c.dist;
      }
    },
  };
}
