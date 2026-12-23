import * as THREE from 'three';
import {
  CLIMB_X_MAX,
  CLIMB_X_MIN,
  DIFFICULTY_PRESETS,
  DINO_POS,
  DISPLAY_MAX_HEIGHT,
  FRONT_FACE_Z,
  HERO_WALL_Z,
  POKE_SPOT_POS,
  REST_LEDGES,
  SCALE_TO_DISPLAY,
  SUMMIT_HALF_X,
  SUMMIT_HALF_Z,
  SUMMIT_Y,
  SWORD_PLINTH_POS,
  TOWER_HEIGHT,
} from '../core/constants.js';
import { createSleepingDinosaur } from '../three/dinosaur.js';
import { createHazardSystem } from '../three/hazards.js';
import { createHero } from '../three/hero.js';
import { buildMonolithWorld, createSwordMesh } from '../three/monolith.js';
import { createWeatherSystem } from '../three/weather.js';
import { triggerHaptic } from '../core/haptics.js';

export class TinyAscentEngine {
  constructor(canvas, save, sound, onUIEvent) {
    this.canvas = canvas;
    this.save = save;
    this.sound = sound;
    this.onUIEvent = onUIEvent;

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.25, 1600);

    // Build 3D subsystems
    this.world = buildMonolithWorld(this.scene);
    this.weather = createWeatherSystem(this.scene);
    this.hero = createHero(this.scene, save.settings.suitColor);
    this.dino = createSleepingDinosaur(this.scene);
    this.hazards = createHazardSystem(this.scene);

    // Placed sword mesh beside the sleeping dinosaur during final poke phase
    this.placedSword = createSwordMesh();
    this.placedSword.visible = false;
    this.placedSword.scale.set(1.25, 1.25, 1.25);
    this.placedSword.position.set(POKE_SPOT_POS.x - 1.5, SUMMIT_Y + 0.9, POKE_SPOT_POS.z + 1.1);
    this.placedSword.rotation.set(0.32, 0.4, 0.55);
    this.scene.add(this.placedSword);

    // Victory fireworks pool
    this.confettiGroup = new THREE.Group();
    this.confetti = [];
    const cGeo = new THREE.BoxGeometry(0.28, 0.28, 0.08);
    const cPalette = [0xffd166, 0xef5b3a, 0x45c49b, 0x4ea8de, 0xffffff];
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(
        cGeo,
        new THREE.MeshBasicMaterial({ color: cPalette[i % cPalette.length] })
      );
      m.visible = false;
      this.confettiGroup.add(m);
      this.confetti.push({ m, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }
    this.scene.add(this.confettiGroup);

    // Core simulation state
    this.mode = 'title'; // 'title' | 'climbing' | 'falling' | 'summit' | 'dinoThrow' | 'victory'
    this.paused = false;
    this.simTime = 0;
    this.runTime = 0;
    this.runFalls = 0;
    this.runPoints = 0;
    this.maxYThisRun = 0;
    this.visitedLedges = new Set();
    this.lastCheckpoint = null;

    // Hero physical state
    this.pos = new THREE.Vector3(0, 0.4, HERO_WALL_Z);
    this.vel = new THREE.Vector3();
    this.rotY = Math.PI;
    this.onLedge = true;
    this.currentLedge = null;

    // Climbing mechanics
    this.leftGrip = true;
    this.rightGrip = true;
    this.leftHold = null;
    this.rightHold = null;
    this.lastGrabHand = null;
    this.rhythmCombo = 0;
    this.stamina = 100;
    this.chalkTime = 0;
    this.chalkCooldown = 0;
    this.lungeCooldown = 0;
    this.airGraceTimer = 0;
    this.slipWarning = 0;
    this.shakeAmount = 0;
    this.fallStartY = 0;
    this.climbSpeedDisplay = 0;
    this.autoHandTimer = 0;
    this.autoNextLeft = true;
    this.slipSoundTimer = 0;
    this.hitInvuln = 0;
    this.wasBothFree = false;
    this.grabCooldownL = 0;
    this.grabCooldownR = 0;

    // Summit stealth state
    this.hasSword = false;
    this.swordPlaced = false;
    this.wakefulness = 0;
    this.noiseLevel = 0;
    this.footstepTimer = 0;
    this.snoreTimer = 2.0;
    this.pokeAnim = 0;
    this.dinoThrowTimer = 0;
    this.victoryTimer = 0;

    // Input state
    this.keys = new Set();
    this.mouseLeft = false;
    this.mouseRight = false;
    this.touchLeftGrip = false;
    this.touchRightGrip = false;
    this.touchMove = { x: 0, y: 0 };
    this.touchSneak = false;
    this.activeModalOpen = false;

    this.cameraLook = new THREE.Vector3(0, 2, FRONT_FACE_Z);
    this.cameraPos = new THREE.Vector3(0, 6, FRONT_FACE_Z + 18);
    this.uiTickTimer = 0;

    this._raf = 0;
    this._lastFrame = 0;

    this._bindEvents();
    this.applySettings();
    this.handleResize();
    this._startLoop();
  }

  _bindEvents() {
    this._onResize = () => this.handleResize();
    window.addEventListener('resize', this._onResize);

    this._onKeyDown = (e) => {
      if (this.activeModalOpen) return;
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
          e.preventDefault();
        }
      }
      this.sound.unlock();
      const isNew = !this.keys.has(code);
      this.keys.add(code);

      if (isNew) {
        if (code === 'KeyU' || code === 'KeyB') {
          this.onUIEvent('toggleShop');
        } else if (code === 'Escape' || code === 'KeyP') {
          if (this.mode !== 'title' && this.mode !== 'victory') {
            this.togglePause();
          }
        } else if (code === 'KeyC' && this.mode === 'climbing') {
          this.useChalk();
        } else if (code === 'Space' && !this.paused) {
          this.handlePrimaryAction();
        } else if ((code === 'KeyF' || code === 'KeyE') && this.mode === 'summit' && !this.paused) {
          this.handleSummitInteract();
        } else if (code === 'KeyV') {
          const modes = ['heroic', 'tight', 'low'];
          const idx = modes.indexOf(this.save.settings.cameraMode);
          this.save.settings.cameraMode = modes[(idx + 1) % modes.length];
          this.onUIEvent('toast', { text: `Camera: ${this.save.settings.cameraMode.toUpperCase()}` });
          this.onUIEvent('settingsSynced');
        }
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (this.activeModalOpen || e.target !== this.canvas) return;
      this.sound.unlock();
      if (e.button === 0) this.mouseLeft = true;
      if (e.button === 2) this.mouseRight = true;
    };

    this._onMouseUp = (e) => {
      if (e.button === 0) this.mouseLeft = false;
      if (e.button === 2) this.mouseRight = false;
    };

    this._onContextMenu = (e) => {
      if (e.target === this.canvas) e.preventDefault();
    };

    this._onBlur = () => {
      this.keys.clear();
      this.mouseLeft = false;
      this.mouseRight = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('blur', this._onBlur);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this.sound.stopFallWhistle();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('blur', this._onBlur);
    this.renderer.dispose();
  }

  handleResize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  applySettings() {
    const s = this.save.settings;
    this.sound.applySettings(s);
    this.hero.setSuit(s.suitColor);
    const pr = s.graphicsQuality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : s.graphicsQuality === 'balanced' ? 1.25 : 1.0;
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = s.graphicsQuality !== 'low';
    this.weather.setQuality(s.graphicsQuality);
    this.world.setQuality(s.graphicsQuality);
  }

  getMaxStamina() {
    return 100 + ((this.save.upgrades.stamina ?? 1) - 1) * 20;
  }

  getDifficulty() {
    return DIFFICULTY_PRESETS[this.save.settings.difficulty] ?? DIFFICULTY_PRESETS.classic;
  }

  getSlipFactor() {
    const gripLvl = this.save.upgrades.grip ?? 1;
    const chalkLvl = this.save.upgrades.chalk ?? 1;
    const diff = this.getDifficulty();
    const biomeSlip = this.weather.currentBiome?.slipFactor ?? 1.0;
    // Dramatic slipperiness at Lv 1, big rewarding drop as you upgrade!
    const gripScale = Math.pow(0.76, gripLvl - 1);
    const stormPenalty = biomeSlip > 1.0
      ? 1 + (biomeSlip - 1) * Math.max(0.28, 1 - (chalkLvl - 1) * 0.14)
      : biomeSlip;
    const chalkBonus = this.chalkTime > 0 ? 0.52 : 1.0;
    return gripScale * stormPenalty * chalkBonus * diff.slipMultiplier;
  }

  getClimbSpeed() {
    const speedLvl = this.save.upgrades.speed ?? 1;
    return 5.4 * (1 + (speedLvl - 1) * 0.16);
  }

  startNewAscent() {
    this.sound.unlock();
    this.hazards.clear();
    this.world.holds.resetLoose();
    this.mode = 'climbing';
    this.paused = false;
    this.runTime = 0;
    this.runFalls = 0;
    this.runPoints = 0;
    this.maxYThisRun = 0;
    this.visitedLedges.clear();
    this.lastCheckpoint = null;
    this.resetHeroToBase();
    this.resetSummitProps();
    // Snap camera immediately so frame 1 frames the tiny climber at the base of the box
    this.cameraPos.set(0, 3.8, FRONT_FACE_Z + 12.6);
    this.cameraLook.set(0, 2.2, FRONT_FACE_Z);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
    this.onUIEvent('modeChange', { mode: 'climbing' });
    const isTouch = Boolean(window.TinyAscentNative) || window.matchMedia?.('(pointer: coarse)').matches;
    this.onUIEvent('toast', {
      text: isTouch
        ? 'Use stick to reach, hold L/R Grip, tap Lunge or Chalk!'
        : 'Hold Q / E to grip hands, WASD to reach, SPACE to lunge, C for chalk.',
    });
  }

  resetHeroToBase() {
    this.pos.set(0, 0.55, HERO_WALL_Z);
    this.vel.set(0, 0, 0);
    this.onLedge = true;
    this.currentLedge = null;
    this.leftGrip = true;
    this.rightGrip = true;
    this.leftHold = null;
    this.rightHold = null;
    this.stamina = this.getMaxStamina();
    this.chalkTime = 0;
    this.rhythmCombo = 0;
    this.slipWarning = 0;
    this.airGraceTimer = 0;
    this.hero.setPanic(false);
    this.hero.heldSword.visible = false;
  }

  resetSummitProps() {
    this.hasSword = false;
    this.swordPlaced = false;
    this.wakefulness = 0;
    this.noiseLevel = 0;
    this.pokeAnim = 0;
    this.world.plinthSword.visible = true;
    this.placedSword.visible = false;
    this.hero.heldSword.visible = false;
    this.dino.setMode('sleeping');
    this.confetti.forEach((c) => { c.m.visible = false; });
  }

  togglePause() {
    if (this.mode === 'title' || this.mode === 'victory') return;
    this.paused = !this.paused;
    if (this.paused) this.sound.stopFallWhistle();
    this.onUIEvent('pauseChange', { paused: this.paused });
  }

  setModalOpen(open) {
    this.activeModalOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseLeft = false;
      this.mouseRight = false;
    }
  }

  setTouchGrip(side, down) {
    this.sound.unlock();
    if (side === 'left') this.touchLeftGrip = down;
    else this.touchRightGrip = down;
  }

  setTouchMove(x, y) {
    this.touchMove.x = x;
    this.touchMove.y = y;
  }

  setTouchSneak(on) {
    this.touchSneak = on;
  }

  _haptic(pattern) {
    if (this.save.settings.haptics !== false) {
      triggerHaptic(pattern);
    }
  }

  handleAppBackground(isBackground) {
    if (isBackground) {
      this.sound.stopFallWhistle();
      this.sound.ctx?.suspend?.().catch(() => {});
      this.keys.clear();
      this.touchLeftGrip = false;
      this.touchRightGrip = false;
      this.touchMove.x = 0;
      this.touchMove.y = 0;
    } else if (this.sound.ctx?.state === 'suspended') {
      this.sound.ctx.resume?.().catch(() => {});
    }
  }

  useChalk() {
    if (this.mode !== 'climbing' || this.paused) return;
    if (this.chalkCooldown > 0) return;
    const chalkLvl = this.save.upgrades.chalk ?? 1;
    this.chalkTime = 8.0 + (chalkLvl - 1) * 1.6;
    this.chalkCooldown = Math.max(8, 16 - (chalkLvl - 1) * 1.3);
    this.sound.playChalk();
    this._haptic('click');
    this.hero.spawnPuff(this.pos.clone().add(new THREE.Vector3(0, 0.9, 0.15)), 10, false);
    this.onUIEvent('toast', { text: 'Hands chalked! Grip steadied.' });
  }

  handlePrimaryAction() {
    if (this.mode === 'summit') {
      this.handleSummitInteract();
      return;
    }
    if (this.mode !== 'climbing') return;

    // Counterplay first: kick clinging animal or shove rival climber!
    const recoveryLvl = this.save.upgrades.recovery ?? 1;
    const kicked = this.hazards.kickAttached(1 + (recoveryLvl - 1) * 0.22);
    if (kicked) {
      this.sound.playKick();
      this._haptic('heavy');
      this.awardPoints(22, 'Shoved off!');
      this.shakeAmount = 0.25;
      this.hero.spawnPuff(this.pos, 7, false);
      return;
    }

    // Lunge leap upward!
    if (this.lungeCooldown > 0) return;
    if (this.stamina < 12 && !this.onLedge) return;
    this.onLedge = false;
    this.currentLedge = null;
    const speedLvl = this.save.upgrades.speed ?? 1;
    const lungePower = 6.2 * (1 + (speedLvl - 1) * 0.09);
    const ix = this._getInputX();
    this.vel.y = lungePower;
    this.vel.x = ix * 3.8;
    this.stamina = Math.max(0, this.stamina - (this.onLedge ? 4 : 11));
    this.lungeCooldown = Math.max(0.55, 1.0 - (speedLvl - 1) * 0.06);
    this.airGraceTimer = 0.42 + (recoveryLvl - 1) * 0.07;
    this.sound.playLunge();
    this._haptic('click');
    this.hero.spawnPuff(this.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 6, false);
  }

  handleSummitInteract() {
    if (this.mode !== 'summit') return;
    if (!this.hasSword) {
      const dSword = Math.hypot(this.pos.x - SWORD_PLINTH_POS.x, this.pos.z - SWORD_PLINTH_POS.z);
      if (dSword < 3.6) {
        this._collectSword();
      }
      return;
    }
    const dPoke = Math.hypot(this.pos.x - POKE_SPOT_POS.x, this.pos.z - POKE_SPOT_POS.z);
    if (!this.swordPlaced && dPoke < 3.4) {
      this.swordPlaced = true;
      this.hero.heldSword.visible = false;
      this.placedSword.visible = true;
      this.sound.playSwordPlace();
      this._haptic('gold');
      this.noiseLevel = Math.min(1, this.noiseLevel + 0.14);
      this.onUIEvent('toast', { text: 'Sword placed beside the titan! Tap [POKE] or press [SPACE]!' });
    } else if (this.swordPlaced && dPoke < 3.9) {
      this._triggerVictory();
    }
  }

  _collectSword() {
    this.hasSword = true;
    this.world.plinthSword.visible = false;
    this.hero.heldSword.visible = true;
    this.sound.playSwordGrab();
    this._haptic('gold');
    this.awardPoints(120, 'Blade Claimed!');
    this.onUIEvent('toast', { text: 'Toggle SNEAK (or Hold SHIFT) to tiptoe behind the dinosaur!' });
  }

  _triggerVictory() {
    this.mode = 'victory';
    this.victoryTimer = 0;
    this.pokeAnim = 1.0;
    this.dino.setMode('defeated');
    this.sound.playPoke();
    this._haptic('victory');
    setTimeout(() => this.sound.playVictory(), 280);

    // Burst golden victory fireworks above summit!
    for (const c of this.confetti) {
      c.m.visible = true;
      c.m.position.set(DINO_POS.x + (Math.random() - 0.5) * 8, SUMMIT_Y + 4 + Math.random() * 4, DINO_POS.z + (Math.random() - 0.5) * 8);
      c.vx = (Math.random() - 0.5) * 14;
      c.vy = 6 + Math.random() * 12;
      c.vz = (Math.random() - 0.5) * 14;
      c.rx = (Math.random() - 0.5) * 9;
      c.ry = (Math.random() - 0.5) * 9;
      c.life = 1;
    }

    const diff = this.getDifficulty();
    const bonus = Math.round(500 * diff.pointBonus);
    this.awardPoints(bonus, 'TITAN POKED! +500');
    this.save.victories += 1;
    this.save.bestHeight = DISPLAY_MAX_HEIGHT;
    if (!this.save.bestTimeSec || this.runTime < this.save.bestTimeSec) {
      this.save.bestTimeSec = this.runTime;
    }
    this.onUIEvent('victory', {
      timeSec: this.runTime,
      falls: this.runFalls,
      points: this.runPoints,
      difficulty: this.save.settings.difficulty,
    });
  }

  awardPoints(amount, toast = null) {
    const pts = Math.max(0, Math.round(amount));
    if (pts <= 0) return;
    this.runPoints += pts;
    this.save.points += pts;
    this.save.totalPointsEarned += pts;
    if (toast) this.onUIEvent('toast', { text: `${toast} (+${pts} CP)` });
  }

  _getInputX() {
    let x = this.touchMove.x;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    return THREE.MathUtils.clamp(x, -1, 1);
  }

  _getInputY() {
    let y = this.touchMove.y;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    return THREE.MathUtils.clamp(y, -1, 1);
  }

  _findNearestHold(px, py, maxDist = 1.65) {
    let best = null;
    let bestD = maxDist;
    const holds = this.world.holds.data;
    for (let i = 0; i < holds.length; i++) {
      const h = holds[i];
      if (h.falling || h.fallen) continue;
      const d = Math.hypot(h.x - px, h.y - py);
      if (d < bestD) {
        bestD = d;
        best = h;
      }
    }
    return best;
  }

  _startFall(reason = 'Grip lost!') {
    if (this.mode === 'falling' || this.mode === 'dinoThrow') return;
    this.mode = 'falling';
    this.fallStartY = this.pos.y;
    this.onLedge = false;
    this.leftGrip = false;
    this.rightGrip = false;
    this.hero.setPanic(true);
    this.shakeAmount = 0.35;
    this.onUIEvent('toast', { text: `${reason} Brace for landing!` });
  }

  _startLoop() {
    this._lastFrame = performance.now();
    const tick = (now) => {
      this._raf = requestAnimationFrame(tick);
      const rawDt = (now - this._lastFrame) / 1000;
      this._lastFrame = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (!this.paused && !this.activeModalOpen) {
        this._step(dt);
      }
      this.renderer.render(this.scene, this.camera);
    };
    this._raf = requestAnimationFrame(tick);
  }

  _step(dt) {
    this.simTime += dt;
    const diff = this.getDifficulty();
    const reduced = this.save.settings.reducedMotion;

    if (this.chalkTime > 0) this.chalkTime = Math.max(0, this.chalkTime - dt);
    if (this.chalkCooldown > 0) this.chalkCooldown = Math.max(0, this.chalkCooldown - dt);
    if (this.lungeCooldown > 0) this.lungeCooldown = Math.max(0, this.lungeCooldown - dt);
    if (this.hitInvuln > 0) this.hitInvuln = Math.max(0, this.hitInvuln - dt);
    if (this.grabCooldownL > 0) this.grabCooldownL = Math.max(0, this.grabCooldownL - dt);
    if (this.grabCooldownR > 0) this.grabCooldownR = Math.max(0, this.grabCooldownR - dt);
    if (this.shakeAmount > 0) this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.4);

    // Animate waving flags on all rest ledges + orbiting clouds
    this.world.clouds.update(dt, 0.7 + Math.abs(this.weather.windX) * 0.45);
    this.world.holds.update(dt);
    this._updateFlags(this.simTime, this.weather.windX);

    if (this.mode === 'title') {
      this._stepTitle(dt, reduced);
    } else if (this.mode === 'climbing') {
      this.runTime += dt;
      this._stepClimbing(dt, diff);
    } else if (this.mode === 'falling') {
      this.runTime += dt;
      this._stepFalling(dt);
    } else if (this.mode === 'summit') {
      this.runTime += dt;
      this._stepSummit(dt, diff);
    } else if (this.mode === 'dinoThrow') {
      this.runTime += dt;
      this._stepDinoThrow(dt);
    } else if (this.mode === 'victory') {
      this._stepVictory(dt);
    }

    // Update altitude-reactive weather, wind audio, and active lantern lights
    this.world.updateLights(this.cameraLook.y);
    this.weather.update(
      dt,
      this.simTime,
      this.cameraLook,
      this.save.settings.weatherIntensity,
      diff.windMultiplier,
      (stormAmt) => this.sound.playThunder(stormAmt),
      reduced
    );
    this.sound.updateWind(
      Math.min(1.6, Math.abs(this.weather.windX) * 0.7),
      this.weather.currentBiome.stormIntensity * this.save.settings.weatherIntensity
    );

    this.dino.update(dt, this.simTime, this.mode === 'summit' ? this.wakefulness : 0);
    this.hero.updateEffects(dt);

    // Throttled HUD snapshot push (~15Hz keeps DOM blazing fast)
    this.uiTickTimer += dt;
    if (this.uiTickTimer >= 0.065) {
      this.uiTickTimer = 0;
      this.onUIEvent('hud', this.getSnapshot());
    }
  }

  _updateFlags(time, windX) {
    const strength = 0.25 + Math.min(2.2, Math.abs(windX));
    const dir = windX >= 0 ? 1 : -1;
    for (const f of this.world.ledgeFlags) {
      f.mesh.scale.x = dir;
      const pos = f.mesh.geometry.attributes.position;
      const base = f.basePositions;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const wave = Math.sin(time * (4.5 + strength * 4.2) - bx * 2.1 + f.seed) * (bx / 2.3) * (0.14 + strength * 0.14);
        pos.setZ(i, wave);
        pos.setY(i, by + Math.sin(time * 3 + bx) * 0.025 * strength);
      }
      pos.needsUpdate = true;
    }
  }

  _stepTitle(dt, reduced) {
    // Heroic wide vista looking skyward from the meadow past the tiny climber & welcome arch up the 1:1000 box
    this.hero.root.position.set(0, 0.55, HERO_WALL_Z + 1.8);
    this.hero.updatePoseSummit(this.simTime, 0, false);
    this.hero.bodyPivot.rotation.set(0, 0, 0);

    if (reduced) {
      this.camera.position.set(20, 14, 58);
      this.camera.lookAt(0, 40, 0);
      this.cameraLook.set(0, 18, 0);
    } else {
      const sway = Math.sin(this.simTime * 0.22);
      const lift = Math.sin(this.simTime * 0.15) * 0.5 + 0.5;
      this.camera.position.set(
        18 + sway * 11,
        8.5 + lift * 16,
        56 + lift * 14
      );
      this.camera.lookAt(0, 28 + lift * 38, 0);
      this.cameraLook.set(0, 14 + lift * 14, 0);
    }
  }

  _stepClimbing(dt, diff) {
    const ix = this._getInputX();
    const iy = this._getInputY();
    const controlMode = this.save.settings.controlMode;
    const slipFactor = this.getSlipFactor();
    const baseSpeed = this.getClimbSpeed();
    const maxStamina = this.getMaxStamina();
    const windX = this.weather.windX;

    let wantLeft = this.keys.has('KeyQ') || this.mouseLeft || this.touchLeftGrip;
    let wantRight = this.keys.has('KeyE') || this.mouseRight || this.touchRightGrip;

    if (controlMode === 'standard') {
      // Friendly auto-alternating climbing mode while preserving slipperiness & hazards!
      if (Math.hypot(ix, iy) > 0.12) {
        this.autoHandTimer += dt;
        if (this.autoHandTimer > 0.24) {
          this.autoHandTimer = 0;
          this.autoNextLeft = !this.autoNextLeft;
        }
        wantLeft = this.autoNextLeft;
        wantRight = !this.autoNextLeft;
      } else {
        wantLeft = true;
        wantRight = true;
      }
    }

    // Detect fresh grabs for crisp Lego snap audio + chalk puffs!
    const prevLeft = this.leftGrip;
    const prevRight = this.rightGrip;
    this.leftGrip = wantLeft && this.grabCooldownL <= 0 && this.stamina > 0;
    this.rightGrip = wantRight && this.grabCooldownR <= 0 && this.stamina > 0;

    // Check Rest Ledges / Ground platform landing
    let landedLedge = null;
    if (this.pos.y <= 0.6 && this.vel.y <= 0.1) {
      this.pos.y = 0.55;
      this.vel.set(0, 0, 0);
      this.onLedge = true;
      this.currentLedge = null;
    } else {
      for (const ledge of REST_LEDGES) {
        const withinX = Math.abs(this.pos.x - ledge.x) <= ledge.width / 2 - 0.35;
        const nearTop = this.pos.y >= ledge.y - 0.35 && this.pos.y <= ledge.y + 0.9;
        if (withinX && nearTop && this.vel.y <= 0.8 && !(iy > 0.3 && (wantLeft || wantRight))) {
          landedLedge = ledge;
          break;
        }
      }
      if (landedLedge) {
        this.pos.y = landedLedge.y + 0.12;
        this.vel.set(0, 0, 0);
        this.onLedge = true;
        if (this.currentLedge?.id !== landedLedge.id) {
          this.currentLedge = landedLedge;
          this.lastCheckpoint = landedLedge;
          this.stamina = maxStamina;
          this.sound.playLedgeChime();
          if (!this.visitedLedges.has(landedLedge.id)) {
            this.visitedLedges.add(landedLedge.id);
            this.awardPoints(Math.round(landedLedge.bonus * diff.pointBonus), `${landedLedge.name}!`);
          } else {
            this.onUIEvent('toast', { text: `Resting on ${landedLedge.name}` });
          }
        }
      } else {
        this.onLedge = false;
        this.currentLedge = null;
      }
    }

    // Track hold attachment for both hands
    if (this.leftGrip && !prevLeft) {
      this.leftHold = this._findNearestHold(this.pos.x - 0.45, this.pos.y + 1.05);
      if (this.leftHold) {
        this.sound.playSnap(this.leftHold.type === 'gold');
        this._haptic(this.leftHold.type === 'gold' ? 'gold' : 'snap');
        this.hero.spawnPuff(new THREE.Vector3(this.pos.x - 0.4, this.pos.y + 1.0, FRONT_FACE_Z + 0.3), 3);
        if (this.leftHold.type === 'gold') {
          this.stamina = Math.min(maxStamina, this.stamina + 8);
          this.awardPoints(6);
        }
      }
      if (this.lastGrabHand === 'right' && iy > 0.1) {
        this.rhythmCombo = Math.min(10, this.rhythmCombo + 1);
      }
      this.lastGrabHand = 'left';
    }
    if (!this.leftGrip) this.leftHold = null;

    if (this.rightGrip && !prevRight) {
      this.rightHold = this._findNearestHold(this.pos.x + 0.45, this.pos.y + 1.05);
      if (this.rightHold) {
        this.sound.playSnap(this.rightHold.type === 'gold');
        this._haptic(this.rightHold.type === 'gold' ? 'gold' : 'snap');
        this.hero.spawnPuff(new THREE.Vector3(this.pos.x + 0.4, this.pos.y + 1.0, FRONT_FACE_Z + 0.3), 3);
        if (this.rightHold.type === 'gold') {
          this.stamina = Math.min(maxStamina, this.stamina + 8);
          this.awardPoints(6);
        }
      }
      if (this.lastGrabHand === 'left' && iy > 0.1) {
        this.rhythmCombo = Math.min(10, this.rhythmCombo + 1);
      }
      this.lastGrabHand = 'right';
    }
    if (!this.rightGrip) this.rightHold = null;

    // Tick loose terracotta holds under either hand
    for (const h of [this.leftHold, this.rightHold]) {
      if (h && h.type === 'loose' && !h.falling) {
        h.looseTimer += dt;
        if (h.looseTimer > 1.55) {
          h.falling = true;
          h.velY = -1.5;
          this.sound.playSlip();
          if (h === this.leftHold) { this.leftHold = null; this.grabCooldownL = 0.28; }
          if (h === this.rightHold) { this.rightHold = null; this.grabCooldownR = 0.28; }
        }
      }
    }

    const bothHeld = this.leftGrip && this.rightGrip;
    const oneHeld = this.leftGrip !== this.rightGrip;
    const noneHeld = !this.leftGrip && !this.rightGrip;
    const onSolidStud = this.leftHold?.type === 'stud' || this.leftHold?.type === 'gold' || this.rightHold?.type === 'stud' || this.rightHold?.type === 'gold';
    const onIceHold = this.leftHold?.type === 'ice' || this.rightHold?.type === 'ice';

    // Update motion on ledge vs wall
    if (this.onLedge) {
      this.stamina = Math.min(maxStamina, this.stamina + 48 * dt);
      this.slipWarning = 0;
      this.pos.x += ix * (baseSpeed * 1.15) * dt;
      if (iy > 0.2 && (this.leftGrip || this.rightGrip)) {
        this.onLedge = false;
        this.pos.y += baseSpeed * 0.9 * dt;
      }
      this.climbSpeedDisplay = Math.abs(ix) * baseSpeed;
      this.hero.setPanic(false);
    } else if (noneHeld && this.airGraceTimer <= 0) {
      // Dropped both hands outside a lunge grace window!
      this.vel.y -= 24 * dt;
      this.pos.y += this.vel.y * dt;
      this.pos.x += (this.vel.x + windX * 2.2) * dt;
      if (this.vel.y < -11.5) {
        this._startFall('Both hands slipped!');
        return;
      }
    } else {
      if (this.airGraceTimer > 0) this.airGraceTimer -= dt;

      // Movement speed: alternating one-hand reach is snappy; both hands clamped resists wind best!
      let reachMul = oneHeld ? 1.0 : bothHeld ? 0.56 : 0.35;
      if (controlMode === 'standard') reachMul = 1.02;
      if (this.rhythmCombo >= 3) reachMul *= 1.16;

      // Vertical & horizontal motion + lunging velocity decay
      const moveVy = iy * baseSpeed * reachMul + this.vel.y;
      const moveVx = ix * baseSpeed * 0.9 * reachMul + this.vel.x;
      this.vel.multiplyScalar(Math.pow(0.06, dt));

      // Wind push (stronger when only 1 hand holds!)
      const gripResist = 1 + ((this.save.upgrades.grip ?? 1) - 1) * 0.14;
      const windPush = (windX * (bothHeld ? 0.65 : 1.75)) / gripResist;

      // Hand slipperiness drift!
      let surfaceSlip = onSolidStud ? 0.18 : 1.15;
      if (this.leftHold?.type === 'gold' || this.rightHold?.type === 'gold') surfaceSlip = 0.05;
      if (onIceHold) surfaceSlip = 1.65;
      const rawSlipSpeed = 1.95 * surfaceSlip * slipFactor * (bothHeld ? 0.62 : 1.18);
      const slipSpeed = this.hazards.hasAttachedCritter() ? rawSlipSpeed + 2.25 : rawSlipSpeed;

      this.pos.y += (moveVy - (noneHeld ? 8.5 : Math.max(0, slipSpeed - (iy > 0.1 ? 0.65 : 0)))) * dt;
      this.pos.x += (moveVx + windPush) * dt;

      this.slipWarning = THREE.MathUtils.clamp((slipSpeed - 0.55) / 2.2 + (this.stamina < 28 ? 0.55 : 0), 0, 1);
      if (slipSpeed > 0.95 && !onSolidStud) {
        this.slipSoundTimer -= dt;
        if (this.slipSoundTimer <= 0) {
          this.slipSoundTimer = 0.55;
          this.sound.playSlip();
          this.hero.spawnPuff(this.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), 2, true);
        }
      }

      // Grip stamina drain
      let drain = (bothHeld ? 2.6 : 4.8) * diff.staminaDrain;
      if (onSolidStud) drain *= 0.6;
      if (Math.hypot(ix, iy) > 0.2) drain *= 1.38;
      if (Math.abs(windX) > 1.0) drain += Math.abs(windX) * (bothHeld ? 1.8 : 3.2);
      if (this.hazards.hasAttachedCritter()) drain += 9.5;
      drain /= gripResist * 0.72 + 0.28;

      if (controlMode === 'standard' && Math.hypot(ix, iy) < 0.1 && !onIceHold && Math.abs(windX) < 0.8) {
        this.stamina = Math.min(maxStamina, this.stamina + 6 * dt);
      } else {
        this.stamina = Math.max(0, this.stamina - drain * dt);
      }

      this.climbSpeedDisplay = Math.hypot(moveVx, moveVy);
      this.hero.setPanic(this.stamina < 24 || this.hazards.hasAttachedCritter() || slipSpeed > 1.85);

      if (this.stamina <= 0) {
        this._startFall('Grip stamina exhausted!');
        return;
      }
    }

    // Clamp to box front face bounds
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, CLIMB_X_MIN, CLIMB_X_MAX);
    this.pos.z = this.onLedge && this.currentLedge ? FRONT_FACE_Z + 1.4 : HERO_WALL_Z;

    // Award points as player gains new altitude!
    if (this.pos.y > this.maxYThisRun + 0.4) {
      const gainedDisplay = (this.pos.y - this.maxYThisRun) * SCALE_TO_DISPLAY;
      this.maxYThisRun = this.pos.y;
      const comboMul = 1 + this.rhythmCombo * 0.05;
      this.awardPoints(gainedDisplay * 0.55 * diff.pointBonus * comboMul);
      const dispH = Math.min(DISPLAY_MAX_HEIGHT, this.pos.y * SCALE_TO_DISPLAY);
      if (dispH > this.save.bestHeight) this.save.bestHeight = dispH;
    }

    // Update dynamic hazards (Birds, Critters, Rival Climbers)
    this.hazards.update(dt, this.simTime, this.pos, this.onLedge, diff.hazardRate, {
      onSpawn: (kind) => {
        if (kind === 'bird') this.sound.playBirdCall();
        else if (kind === 'critter') this.sound.playCritterChitter();
        else this.sound.playRivalWhistle();
      },
      onBirdHit: (dir) => {
        if (this.hitInvuln > 0) return;
        this.hitInvuln = 0.8;
        this.sound.playHit();
        this._haptic('heavy');
        const resist = 1 + ((this.save.upgrades.grip ?? 1) - 1) * 0.14;
        const knock = (bothHeld ? 4.8 : 9.4) / resist;
        this.vel.x += dir * knock;
        this.vel.y -= 2.4 / resist;
        this.stamina = Math.max(0, this.stamina - (bothHeld ? 16 : 28) / resist);
        this.shakeAmount = 0.32;
        if (!bothHeld || this.stamina <= 0) {
          this.grabCooldownL = dir > 0 ? 0.35 : 0;
          this.grabCooldownR = dir < 0 ? 0.35 : 0;
          this.onUIEvent('toast', { text: 'Bird bashed your grip!' });
          if (this.stamina <= 0) this._startFall('Knocked loose by a bird!');
        } else {
          this.onUIEvent('toast', { text: 'Bird hit! Both hands barely held!' });
        }
      },
      onCritterAttach: () => {
        this.sound.playCritterChitter();
        this._haptic('slip');
        this.onUIEvent('toast', { text: 'Critter on your legs! Tap [KICK / SPACE]!' });
      },
      onCritterPull: (stepDt) => {
        this.shakeAmount = Math.max(this.shakeAmount, 0.08);
        this.pos.y -= 0.45 * stepDt;
      },
      onRivalYank: (dir) => {
        if (this.hitInvuln > 0) return;
        this.hitInvuln = 0.9;
        this.sound.playHit();
        this._haptic('heavy');
        const resist = 1 + ((this.save.upgrades.grip ?? 1) - 1) * 0.14;
        this.vel.x += dir * (5.2 / resist);
        this.vel.y -= 5.8 / resist;
        this.stamina = Math.max(0, this.stamina - 24 / resist);
        this.shakeAmount = 0.38;
        this.onUIEvent('toast', { text: 'Rival climber yanked you down! Hold [Q+E]!' });
        if (this.stamina <= 0) this._startFall('Pulled off by a rival!');
      },
      onDodge: () => {
        this.save.hazardsDodged += 1;
        this.awardPoints(18, 'Clean dodge!');
      },
    });

    // Check summit mantle!
    if (this.pos.y >= SUMMIT_Y - 0.6) {
      this._enterSummit();
      return;
    }

    // Apply hero transforms & diegetic hand color states
    this.hero.root.position.copy(this.pos);
    this.hero.updatePoseClimbing(this.simTime, {
      leftGrip: this.leftGrip,
      rightGrip: this.rightGrip,
      leftReachX: ix,
      leftReachY: iy,
      rightReachX: ix,
      rightReachY: iy,
      climbSpeed: this.climbSpeedDisplay,
      onLedge: this.onLedge,
      slipWarning: this.slipWarning,
      attachedCritter: this.hazards.hasAttachedCritter(),
    });

    const handState = (gripped, hold) => {
      if (!gripped) return 'free';
      if (this.stamina < 25) return 'danger';
      if (this.slipWarning > 0.62) return 'slip';
      if (hold?.type === 'stud' || hold?.type === 'gold') return 'stud';
      return 'grab';
    };
    this.hero.setHandFeedback('left', handState(this.leftGrip, this.leftHold), this.simTime);
    this.hero.setHandFeedback('right', handState(this.rightGrip, this.rightHold), this.simTime);

    this._updateClimbCamera(dt);
  }

  _updateClimbCamera(dt) {
    const mode = this.save.settings.cameraMode;
    const dist = mode === 'tight' ? 7.8 : mode === 'low' ? 11.5 : 13.8;
    const yOff = mode === 'tight' ? 1.8 : mode === 'low' ? -1.8 : 2.9;
    const xOff = mode === 'low' ? 3.5 : 0;

    const desiredPos = new THREE.Vector3(
      this.pos.x * 0.72 + xOff,
      Math.max(2.6, this.pos.y + yOff),
      FRONT_FACE_Z + dist
    );
    const desiredLook = new THREE.Vector3(
      this.pos.x * 0.85,
      Math.max(2.0, this.pos.y + (mode === 'low' ? 4.2 : 2.2)),
      FRONT_FACE_Z
    );

    const k = 1 - Math.exp(-7.5 * dt);
    this.cameraPos.lerp(desiredPos, k);
    this.cameraLook.lerp(desiredLook, k);

    const shake = this.save.settings.reducedMotion ? 0 : this.shakeAmount;
    this.camera.position.set(
      this.cameraPos.x + (Math.random() - 0.5) * shake,
      this.cameraPos.y + (Math.random() - 0.5) * shake,
      this.cameraPos.z
    );
    this.camera.lookAt(this.cameraLook);
  }

  _stepFalling(dt) {
    this.vel.y -= 28 * dt;
    this.pos.y += this.vel.y * dt;
    this.pos.z = Math.min(FRONT_FACE_Z + 4.2, this.pos.z + 2.8 * dt);
    this.hero.root.position.copy(this.pos);
    if (!this.save.settings.reducedMotion) {
      this.hero.bodyPivot.rotation.x += dt * 7.5;
      this.hero.bodyPivot.rotation.z += dt * 5.2;
    }

    this.sound.setFallWhistle(true, Math.abs(this.vel.y));

    const targetY =
      this.save.settings.fallPenalty === 'checkpoint' && this.lastCheckpoint
        ? this.lastCheckpoint.y + 0.12
        : 0.55;

    if (this.pos.y <= targetY) {
      this.pos.y = targetY;
      this.vel.set(0, 0, 0);
      this.hero.bodyPivot.rotation.set(0, Math.PI, 0);
      this.sound.playImpact();
      this._haptic('impact');
      this.hazards.clear();
      this.runFalls += 1;
      this.save.falls += 1;
      this.shakeAmount = 0.65;
      this.hero.spawnPuff(this.pos.clone(), 12, false);

      if (this.save.settings.fallPenalty === 'checkpoint' && this.lastCheckpoint) {
        this.pos.x = this.lastCheckpoint.x;
        this.pos.z = FRONT_FACE_Z + 1.4;
        this.onLedge = true;
        this.currentLedge = this.lastCheckpoint;
        this.onUIEvent('toast', { text: `Saved at ${this.lastCheckpoint.name}! Spend points [U] or climb!` });
      } else {
        this.pos.x = 0;
        this.pos.z = HERO_WALL_Z;
        this.onLedge = true;
        this.currentLedge = null;
        this.world.holds.resetLoose();
        this.onUIEvent('toast', { text: 'Oof! Back at the bottom. Upgrade Grip [U] & try again!' });
      }
      this.stamina = this.getMaxStamina();
      this.leftGrip = true;
      this.rightGrip = true;
      this.hero.setPanic(false);
      this.mode = 'climbing';
      this.onUIEvent('modeChange', { mode: 'climbing' });
    }

    const desiredPos = new THREE.Vector3(this.pos.x * 0.5, Math.max(4, this.pos.y + 5), FRONT_FACE_Z + 18);
    this.cameraPos.lerp(desiredPos, 1 - Math.exp(-9 * dt));
    this.cameraLook.lerp(this.pos, 1 - Math.exp(-12 * dt));
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
  }

  _enterSummit() {
    this.mode = 'summit';
    this.hazards.clear();
    this.sound.playLedgeChime();
    this.pos.set(0, SUMMIT_Y + 0.05, 11.2);
    this.rotY = Math.PI;
    this.vel.set(0, 0, 0);
    this.cameraPos.set(0, SUMMIT_Y + 13.5, 27);
    this.cameraLook.set(0, SUMMIT_Y + 1.8, -1.0);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
    this.resetSummitProps();
    this.hero.setPanic(false);
    this.onUIEvent('modeChange', { mode: 'summit' });
    this.onUIEvent('toast', { text: '1000m SUMMIT! Claim the sword on the left—walk quietly!' });
  }

  _stepSummit(dt, diff) {
    const ix = this._getInputX();
    const iy = this._getInputY(); // W/+1 moves toward -Z (into summit toward dino)
    const sneaking = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSneak;
    const speedLvl = this.save.upgrades.speed ?? 1;
    const moveSpeed = (sneaking ? 2.6 : 6.1) * (1 + (speedLvl - 1) * 0.08);

    const len = Math.hypot(ix, iy);
    let activeSpeed = 0;
    if (len > 0.1) {
      const vx = (ix / len) * moveSpeed;
      const vz = (-iy / len) * moveSpeed;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x + vx * dt, -SUMMIT_HALF_X, SUMMIT_HALF_X);
      this.pos.z = THREE.MathUtils.clamp(this.pos.z + vz * dt, -SUMMIT_HALF_Z, SUMMIT_HALF_Z);
      this.rotY = Math.atan2(vx, vz);
      activeSpeed = moveSpeed;

      // Gently nudge out of dinosaur's main sleeping body oval
      const dxD = this.pos.x - DINO_POS.x;
      const dzD = this.pos.z - DINO_POS.z;
      const distD = Math.hypot(dxD / 5.4, dzD / 3.4);
      if (distD < 1.0 && distD > 0.001) {
        this.pos.x = DINO_POS.x + (dxD / distD) * 5.4;
        this.pos.z = DINO_POS.z + (dzD / distD) * 3.4;
      }
    }

    // Auto-collect sword when walking close to plinth
    if (!this.hasSword && Math.hypot(this.pos.x - SWORD_PLINTH_POS.x, this.pos.z - SWORD_PLINTH_POS.z) < 2.2) {
      this._collectSword();
    }

    // Twigs check!
    const onTwigs = this.world.noisyPatches.some((p) => Math.hypot(this.pos.x - p.x, this.pos.z - p.z) < p.r);

    // Distance to dinosaur controls noise sensitivity
    const dDino = Math.hypot(this.pos.x - DINO_POS.x, this.pos.z - DINO_POS.z);
    const proximityFactor = THREE.MathUtils.clamp(1.35 - (dDino - 4) / 14, 0.2, 1.35);

    if (activeSpeed > 0.1) {
      const stepNoise = (sneaking ? 0.065 : 0.36) * (onTwigs ? 2.4 : 1.0) * proximityFactor * diff.wakeMultiplier;
      this.noiseLevel = THREE.MathUtils.clamp(this.noiseLevel + stepNoise * dt * 2.1, 0, 1);
      this.wakefulness = THREE.MathUtils.clamp(this.wakefulness + stepNoise * dt * 0.92, 0, 1);

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = sneaking ? 0.48 : 0.26;
        const loud = !sneaking || onTwigs;
        this.sound.playFootstep(loud);
        this.hero.pulseNoiseRing(loud ? (onTwigs ? 0.95 : 0.58) : 0.18);
      }
    } else {
      // Quietly catch your breath — dino settles back down!
      this.noiseLevel = Math.max(0, this.noiseLevel - dt * 0.55);
      this.wakefulness = Math.max(0, this.wakefulness - dt * 0.14);
    }

    // Rhythmic sleeping dino snores
    this.snoreTimer -= dt;
    if (this.snoreTimer <= 0) {
      this.snoreTimer = Math.max(1.5, 3.2 - this.wakefulness * 1.4);
      this.sound.playSnore();
    }

    // Pulse plinth sword & poke target ring
    if (this.world.plinthSword.visible) {
      this.world.plinthSword.rotation.y += dt * 1.4;
      this.world.plinthSword.position.y = 2.05 + Math.sin(this.simTime * 2.8) * 0.18;
    }
    this.world.pokeRing.visible = this.hasSword;
    if (this.world.pokeRing.visible) {
      const s = 0.95 + Math.sin(this.simTime * 4.5) * 0.12;
      this.world.pokeRing.scale.set(s, s, 1);
      this.world.pokeRing.material.color.setHex(this.swordPlaced ? 0xff5e42 : 0xffd166);
    }

    // Woke the Dinosaur?! Throw the hero all the way back down!
    if (this.wakefulness >= 1.0) {
      this.mode = 'dinoThrow';
      this.dinoThrowTimer = 0;
      this.dino.setMode('roar');
      this.sound.playDinoRoar();
      this._haptic('impact');
      this.hero.setPanic(true);
      this.shakeAmount = 0.85;
      this.onUIEvent('toast', { text: 'ROAR!! The dinosaur woke up and threw you off the mountain!' });
      return;
    }

    this.hero.root.position.copy(this.pos);
    this.hero.bodyPivot.rotation.set(0, this.rotY, 0);
    this.hero.updatePoseSummit(this.simTime, activeSpeed, sneaking, this.pokeAnim);
    this.hero.setHandFeedback('left', 'free', 0);
    this.hero.setHandFeedback('right', 'free', 0);

    // Dramatic angled over-shoulder stealth camera showing both hero & sleeping giant!
    const desiredCam = new THREE.Vector3(this.pos.x * 0.65, SUMMIT_Y + 13.5, Math.max(12, this.pos.z + 15.5));
    const desiredLook = new THREE.Vector3(this.pos.x * 0.35, SUMMIT_Y + 1.8, -1.0);
    this.cameraPos.lerp(desiredCam, 1 - Math.exp(-4.5 * dt));
    this.cameraLook.lerp(desiredLook, 1 - Math.exp(-5.0 * dt));
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
  }

  _stepDinoThrow(dt) {
    this.dinoThrowTimer += dt;
    // Dramatic arc tossing hero off the front edge!
    this.pos.z += 16 * dt;
    this.pos.y += (8 - this.dinoThrowTimer * 18) * dt;
    this.hero.root.position.copy(this.pos);
    if (!this.save.settings.reducedMotion) {
      this.hero.bodyPivot.rotation.x += dt * 11;
      this.hero.bodyPivot.rotation.y += dt * 6;
    }
    this.camera.position.lerp(new THREE.Vector3(0, SUMMIT_Y + 16, 26), 1 - Math.exp(-5 * dt));
    this.camera.lookAt(this.pos);

    if (this.dinoThrowTimer > 1.25) {
      this.dino.setMode('sleeping');
      this.pos.set(0, SUMMIT_Y - 2, FRONT_FACE_Z + 3.2);
      this.vel.set(0, -14, 0);
      this.mode = 'falling';
    }
  }

  _stepVictory(dt) {
    this.victoryTimer += dt;
    this.pokeAnim = Math.max(0, this.pokeAnim - dt * 1.4);
    this.hero.updatePoseSummit(this.simTime, 0, false, this.pokeAnim);
    for (const c of this.confetti) {
      if (!c.m.visible) continue;
      c.vy -= 9.8 * dt;
      c.m.position.x += c.vx * dt;
      c.m.position.y += c.vy * dt;
      c.m.position.z += c.vz * dt;
      c.m.rotation.x += c.rx * dt;
      c.m.rotation.y += c.ry * dt;
      if (c.m.position.y < SUMMIT_Y - 6) c.m.visible = false;
    }
    const angle = this.victoryTimer * 0.28;
    this.camera.position.set(
      Math.sin(angle) * 20,
      SUMMIT_Y + 11.5,
      Math.cos(angle) * 20
    );
    this.camera.lookAt(0, SUMMIT_Y + 2.4, -1.5);
  }

  getSnapshot() {
    const dispHeight = Math.max(0, Math.min(DISPLAY_MAX_HEIGHT, this.pos.y * SCALE_TO_DISPLAY));
    let summitPrompt = '';
    if (this.mode === 'summit') {
      if (!this.hasSword) {
        const dSword = Math.hypot(this.pos.x - SWORD_PLINTH_POS.x, this.pos.z - SWORD_PLINTH_POS.z);
        summitPrompt = dSword < 3.8 ? 'Claim Sword [F]' : 'Walk to Sword Plinth (Left)';
      } else if (!this.swordPlaced) {
        const dPoke = Math.hypot(this.pos.x - POKE_SPOT_POS.x, this.pos.z - POKE_SPOT_POS.z);
        summitPrompt = dPoke < 3.6 ? 'Place Sword Beside Titan [F]' : 'Sneak Behind Dino (Hold SHIFT)';
      } else {
        const dPoke = Math.hypot(this.pos.x - POKE_SPOT_POS.x, this.pos.z - POKE_SPOT_POS.z);
        summitPrompt = dPoke < 4.1 ? 'POKE TITAN! [SPACE / F]' : 'Move to Sword & POKE!';
      }
    }

    return {
      mode: this.mode,
      paused: this.paused,
      height: dispHeight,
      maxHeight: DISPLAY_MAX_HEIGHT,
      biomeName: this.weather.currentBiome.name,
      stamina: this.stamina,
      maxStamina: this.getMaxStamina(),
      leftGrip: this.leftGrip,
      rightGrip: this.rightGrip,
      onLedge: this.onLedge,
      ledgeName: this.currentLedge?.name ?? null,
      chalkTime: this.chalkTime,
      chalkCooldown: this.chalkCooldown,
      windX: this.weather.windX,
      gustState: this.weather.gustState,
      slipWarning: this.slipWarning,
      points: this.save.points,
      runPoints: this.runPoints,
      runTime: this.runTime,
      runFalls: this.runFalls,
      bestHeight: this.save.bestHeight,
      rhythmCombo: this.rhythmCombo,
      critterAttached: this.hazards.hasAttachedCritter(),
      wakefulness: this.wakefulness,
      noiseLevel: this.noiseLevel,
      hasSword: this.hasSword,
      swordPlaced: this.swordPlaced,
      summitPrompt,
      sneaking: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSneak,
    };
  }
}
