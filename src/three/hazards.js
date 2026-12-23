import * as THREE from 'three';
import { FRONT_FACE_Z, HERO_WALL_Z } from '../core/constants.js';

function buildBirdMesh() {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x2a6c9e, roughness: 0.45 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf4a024, roughness: 0.35 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.72), bodyMat);
  body.castShadow = true;
  g.add(body);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 4), beakMat);
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.85, 0.05, 0);
  g.add(beak);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.55), accentMat);
  tail.position.set(-0.78, 0.12, 0);
  g.add(tail);

  const lWing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.45), accentMat);
  lWing.position.set(0, 0.24, 0.85);
  g.add(lWing);
  const rWing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 1.45), accentMat);
  rWing.position.set(0, 0.24, -0.85);
  g.add(rWing);

  // Bright exclamation telegraph marker hovering above hazard
  const warn = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({ color: 0xff4b38 })
  );
  warn.position.set(0, 0.95, 0);
  g.add(warn);

  return { group: g, lWing, rWing, warn };
}

function buildCritterMesh() {
  // Playful mischievous gecko/monkey critter that clings to your ankles and pulls downward!
  const g = new THREE.Group();
  const furMat = new THREE.MeshStandardMaterial({ color: 0xb85e38, roughness: 0.62 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xf2c894, roughness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1c1410 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), furMat);
  body.scale.set(1.0, 1.15, 0.72);
  g.add(body);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bellyMat);
  face.position.set(0, 0.22, 0.2);
  g.add(face);
  for (const sx of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), eyeMat);
    eye.position.set(sx, 0.3, 0.44);
    g.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.08, 6, 12, Math.PI * 1.4), furMat);
  tail.position.set(0, -0.45, -0.1);
  g.add(tail);

  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), furMat);
  lArm.position.set(-0.46, 0.35, 0);
  lArm.rotation.z = 0.5;
  g.add(lArm);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.16), furMat);
  rArm.position.set(0.46, 0.35, 0);
  rArm.rotation.z = -0.5;
  g.add(rArm);

  return { group: g, lArm, rArm };
}

function buildRivalMesh(colorHex = 0x2fa872) {
  // Competing Lego-style rival climber trying to yank you down!
  const g = new THREE.Group();
  const suitMat = new THREE.MeshPhysicalMaterial({ color: colorHex, roughness: 0.28, clearcoat: 0.5 });
  const skinMat = new THREE.MeshPhysicalMaterial({ color: 0xffd23f, roughness: 0.25, clearcoat: 0.5 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0xd94336, roughness: 0.32 });

  const legs = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.26), new THREE.MeshStandardMaterial({ color: 0x2f3b47 }));
  legs.position.y = -0.26;
  g.add(legs);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.46, 0.3), suitMat);
  torso.position.y = 0.18;
  g.add(torso);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12), skinMat);
  head.position.y = 0.6;
  g.add(head);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), helmetMat);
  helmet.position.y = 0.67;
  g.add(helmet);

  // Rope trailing upward so rivals rappel dramatically into view!
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 16, 6),
    new THREE.MeshStandardMaterial({ color: 0xe8d9b5, roughness: 0.85 })
  );
  rope.position.y = 8.6;
  g.add(rope);

  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.16), suitMat);
  lArm.position.set(-0.36, 0.36, 0.08);
  lArm.rotation.z = 0.45;
  g.add(lArm);
  const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.16), suitMat);
  rArm.position.set(0.36, 0.36, 0.08);
  rArm.rotation.z = -0.45;
  g.add(rArm);

  return { group: g, lArm, rArm };
}

export function createHazardSystem(scene) {
  const container = new THREE.Group();
  scene.add(container);

  const entities = [];
  let spawnCooldown = 2.8;
  const rivalColors = [0x2ea874, 0xd6a124, 0x3b84c4];

  function clear() {
    for (const e of entities) container.remove(e.mesh.group);
    entities.length = 0;
    spawnCooldown = 3.2;
  }

  function spawnBird(heroPos, altitudeNorm) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const mesh = buildBirdMesh();
    const y = Math.max(8, Math.min(194, heroPos.y + (Math.random() - 0.3) * 3.8));
    const x = dir > 0 ? -28 : 28;
    mesh.group.position.set(x, y, HERO_WALL_Z + 0.3);
    mesh.group.rotation.y = dir > 0 ? 0 : Math.PI;
    container.add(mesh.group);
    entities.push({
      kind: 'bird',
      mesh,
      x,
      y,
      dir,
      speed: 10.5 + altitudeNorm * 8.5,
      hitCooldown: 0,
      dodged: false,
      age: 0,
    });
  }

  function spawnCritter(heroPos, altitudeNorm) {
    const mesh = buildCritterMesh();
    const x = Math.max(-18, Math.min(18, heroPos.x + (Math.random() - 0.5) * 14));
    const y = Math.min(196, heroPos.y + 13 + Math.random() * 5);
    mesh.group.position.set(x, y, FRONT_FACE_Z + 0.45);
    container.add(mesh.group);
    entities.push({
      kind: 'critter',
      mesh,
      x,
      y,
      speed: 3.4 + altitudeNorm * 2.4,
      attached: false,
      shakeProgress: 0,
      hitCooldown: 0,
      age: 0,
    });
  }

  function spawnRival(heroPos, altitudeNorm) {
    const color = rivalColors[Math.floor(Math.random() * rivalColors.length)];
    const mesh = buildRivalMesh(color);
    const x = Math.max(-17.5, Math.min(17.5, heroPos.x + (Math.random() - 0.5) * 11));
    const y = Math.min(195, heroPos.y + 15);
    mesh.group.position.set(x, y, HERO_WALL_Z + 0.55);
    container.add(mesh.group);
    entities.push({
      kind: 'rival',
      mesh,
      x,
      y,
      speed: 4.5 + altitudeNorm * 3.0,
      phase: 'descend', // 'descend' -> 'retreat'
      timer: 0,
      hitCooldown: 0,
      age: 0,
    });
  }

  return {
    entities,
    clear,
    kickAttached(kickPower = 1.0) {
      let kicked = false;
      for (const e of entities) {
        if (e.kind === 'critter' && e.attached) {
          e.shakeProgress += 0.42 * kickPower;
          if (e.shakeProgress >= 1.0) {
            e.attached = false;
            e.falling = true;
            e.vy = 2.0;
            kicked = true;
          }
        }
        if (e.kind === 'rival' && e.phase === 'descend' && e.nearHero) {
          e.phase = 'retreat';
          e.hitCooldown = 2.0;
          kicked = true;
        }
      }
      return kicked;
    },
    hasAttachedCritter() {
      return entities.some((e) => e.kind === 'critter' && e.attached);
    },
    update(dt, time, heroPos, onLedge, hazardRateMul, callbacks) {
      const altNorm = Math.max(0, Math.min(1, heroPos.y / 185));

      // Keep safe calm zone right on the ground (< 6m) and at summit (> 194m)
      if (heroPos.y > 7 && heroPos.y < 193 && !onLedge) {
        spawnCooldown -= dt * hazardRateMul * (0.65 + altNorm * 1.15);
        if (spawnCooldown <= 0 && entities.length < 4 + Math.floor(altNorm * 3)) {
          const r = Math.random();
          if (heroPos.y < 32) {
            spawnBird(heroPos, altNorm);
            callbacks.onSpawn?.('bird');
          } else if (heroPos.y < 55) {
            if (r < 0.6) { spawnBird(heroPos, altNorm); callbacks.onSpawn?.('bird'); }
            else { spawnCritter(heroPos, altNorm); callbacks.onSpawn?.('critter'); }
          } else {
            if (r < 0.42) { spawnBird(heroPos, altNorm); callbacks.onSpawn?.('bird'); }
            else if (r < 0.74) { spawnCritter(heroPos, altNorm); callbacks.onSpawn?.('critter'); }
            else { spawnRival(heroPos, altNorm); callbacks.onSpawn?.('rival'); }
          }
          spawnCooldown = Math.max(2.1, 6.2 - altNorm * 3.1) + Math.random() * 1.4;
        }
      }

      for (let i = entities.length - 1; i >= 0; i--) {
        const e = entities[i];
        e.age += dt;
        if (e.hitCooldown > 0) e.hitCooldown -= dt;

        if (e.falling) {
          e.vy = (e.vy ?? 0) - 24 * dt;
          e.y += e.vy * dt;
          e.mesh.group.position.set(e.x, e.y, FRONT_FACE_Z + 1.4);
          e.mesh.group.rotation.z += dt * 9;
          if (e.y < heroPos.y - 26 || e.y < -4) {
            container.remove(e.mesh.group);
            entities.splice(i, 1);
          }
          continue;
        }

        if (e.kind === 'bird') {
          e.x += e.dir * e.speed * dt;
          const flap = Math.sin(time * 18 + e.age * 4) * 0.65;
          e.mesh.lWing.rotation.x = flap;
          e.mesh.rWing.rotation.x = -flap;
          e.mesh.warn.rotation.y += dt * 6;
          e.mesh.group.position.set(e.x, e.y + Math.sin(time * 6 + i) * 0.3, HERO_WALL_Z + 0.35);

          const dx = Math.abs(e.x - heroPos.x);
          const dy = Math.abs(e.y - (heroPos.y + 0.55));
          if (!onLedge && e.hitCooldown <= 0 && dx < 1.15 && dy < 0.95) {
            e.hitCooldown = 1.6;
            callbacks.onBirdHit?.(e.dir);
          } else if (!e.dodged && e.dir * (e.x - heroPos.x) > 3.5) {
            e.dodged = true;
            callbacks.onDodge?.();
          }

          if (Math.abs(e.x) > 32) {
            container.remove(e.mesh.group);
            entities.splice(i, 1);
          }
        } else if (e.kind === 'critter') {
          if (e.attached) {
            if (onLedge || heroPos.y <= 1.2) {
              e.attached = false;
              e.falling = true;
              continue;
            }
            e.x = heroPos.x + Math.sin(time * 18) * 0.2;
            e.y = heroPos.y - 0.12;
            e.mesh.group.position.set(e.x, e.y, HERO_WALL_Z + 0.25);
            e.mesh.lArm.rotation.z = 0.5 + Math.sin(time * 22) * 0.35;
            e.mesh.rArm.rotation.z = -0.5 - Math.sin(time * 22) * 0.35;
            callbacks.onCritterPull?.(dt);
          } else {
            e.y -= e.speed * dt;
            // Gently steer horizontally toward climber
            const pullX = THREE.MathUtils.clamp(heroPos.x - e.x, -1, 1);
            e.x += pullX * 1.45 * dt;
            e.mesh.group.position.set(e.x, e.y, FRONT_FACE_Z + 0.55);
            if (!onLedge && e.hitCooldown <= 0 && Math.hypot(e.x - heroPos.x, e.y - (heroPos.y + 0.35)) < 1.15) {
              e.attached = true;
              e.shakeProgress = 0;
              callbacks.onCritterAttach?.();
            }
            if (e.y < heroPos.y - 22 || e.y < 1) {
              container.remove(e.mesh.group);
              entities.splice(i, 1);
            }
          }
        } else if (e.kind === 'rival') {
          e.timer += dt;
          if (e.phase === 'descend') {
            const targetY = heroPos.y + 0.85;
            e.y += Math.sign(targetY - e.y) * Math.min(Math.abs(targetY - e.y), e.speed * dt);
            e.x += THREE.MathUtils.clamp(heroPos.x - e.x, -1, 1) * 1.8 * dt;
            const dist = Math.hypot(e.x - heroPos.x, e.y - (heroPos.y + 0.5));
            e.nearHero = dist < 1.75;
            if (!onLedge && e.hitCooldown <= 0 && dist < 1.1) {
              e.hitCooldown = 2.1;
              e.phase = 'retreat';
              callbacks.onRivalYank?.(Math.sign(heroPos.x - e.x) || 1);
            }
            if (e.timer > 6.5) e.phase = 'retreat';
          } else {
            e.y += 6.5 * dt;
            e.nearHero = false;
          }
          e.mesh.group.position.set(e.x, e.y, HERO_WALL_Z + 0.52);
          e.mesh.lArm.rotation.z = 0.45 + Math.sin(time * 14) * 0.3;
          e.mesh.rArm.rotation.z = -0.45 - Math.sin(time * 14) * 0.3;
          if (e.phase === 'retreat' && e.y > heroPos.y + 18) {
            container.remove(e.mesh.group);
            entities.splice(i, 1);
          }
        }
      }
    },
  };
}
