import * as THREE from 'three';
import { BIOMES } from '../core/constants.js';

export function createWeatherSystem(scene) {
  // Gradient Sky Dome shader
  const skyGeo = new THREE.SphereGeometry(950, 32, 20);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(BIOMES[0].skyTop) },
    uMidColor: { value: new THREE.Color(BIOMES[0].skyMid) },
    uBottomColor: { value: new THREE.Color(BIOMES[0].skyBottom) },
    uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.65).normalize() },
    uSunColor: { value: new THREE.Color(0xfff0c8) },
    uLightning: { value: 0.0 },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uLightning;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.32, 0.58, h));
        col = mix(col, uTopColor, smoothstep(0.55, 0.94, h));
        float sunAmt = max(dot(dir, uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 140.0) * 1.15;
        col += uSunColor * pow(sunAmt, 8.0) * 0.22;
        col += vec3(0.72, 0.85, 1.0) * uLightning;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);

  // Fog
  const fog = new THREE.FogExp2(BIOMES[0].fogColor, BIOMES[0].fogDensity);
  scene.fog = fog;

  // Lights
  const hemi = new THREE.HemisphereLight(BIOMES[0].hemiSky, BIOMES[0].hemiGround, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(BIOMES[0].sunColor, BIOMES[0].sunIntensity);
  sun.position.set(55, 140, 88);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 360;
  const d = 48;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  scene.add(sun.target);

  // Subtle rim light from behind tower for 3D legibility in storms
  const rim = new THREE.DirectionalLight(0xaad4ff, 0.55);
  rim.position.set(-40, 120, -60);
  scene.add(rim);

  // Instanced Rain / Sleet streaks following player camera
  const precipCount = 340;
  const rainGeo = new THREE.BoxGeometry(0.04, 1.0, 0.04);
  const rainMat = new THREE.MeshBasicMaterial({
    color: 0xdff2ff,
    transparent: true,
    opacity: 0.55,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, precipCount);
  rainMesh.frustumCulled = false;
  scene.add(rainMesh);

  const rainData = Array.from({ length: precipCount }, () => ({
    x: (Math.random() - 0.5) * 44,
    y: (Math.random() - 0.5) * 32,
    z: (Math.random() - 0.5) * 24,
    speed: 18 + Math.random() * 14,
  }));

  // Horizontal wind ribbons flying across the wall (visual wind gust telegraph!)
  const ribbonCount = 26;
  const ribbonGeo = new THREE.BoxGeometry(4.2, 0.07, 0.05);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.38,
  });
  const ribbonMesh = new THREE.InstancedMesh(ribbonGeo, ribbonMat, ribbonCount);
  ribbonMesh.frustumCulled = false;
  scene.add(ribbonMesh);

  const ribbonData = Array.from({ length: ribbonCount }, () => ({
    x: (Math.random() - 0.5) * 58,
    y: (Math.random() - 0.5) * 26,
    z: 16.5 + Math.random() * 9,
    speed: 16 + Math.random() * 14,
    scaleX: 0.6 + Math.random() * 1.1,
  }));

  const dummy = new THREE.Object3D();
  const cA = new THREE.Color();
  const cB = new THREE.Color();
  let lightningTimer = 6;
  let lightningFlash = 0;

  function sampleBiome(y) {
    for (let i = 0; i < BIOMES.length - 1; i++) {
      const a = BIOMES[i];
      const b = BIOMES[i + 1];
      if (y <= a.maxY) {
        const edgeStart = a.maxY - 12;
        if (y > edgeStart) {
          const t = (y - edgeStart) / 12;
          return { a, b, t: Math.max(0, Math.min(1, t)) };
        }
        return { a, b: a, t: 0 };
      }
    }
    const last = BIOMES[BIOMES.length - 1];
    return { a: last, b: last, t: 0 };
  }

  return {
    currentBiome: BIOMES[0],
    windX: 0,
    gustState: 'calm', // 'calm' | 'warning' | 'gust'
    setQuality(quality) {
      sun.castShadow = quality !== 'low';
      const sz = quality === 'high' ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== sz) {
        sun.shadow.mapSize.set(sz, sz);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
    },
    update(dt, time, focusPos, weatherIntensity = 1.0, diffWindMul = 1.0, onThunder = null, reducedMotion = false) {
      const { a, b, t } = sampleBiome(focusPos.y);
      this.currentBiome = t > 0.5 ? b : a;

      // Sky & Fog smooth interpolation
      skyUniforms.uTopColor.value.copy(cA.setHex(a.skyTop)).lerp(cB.setHex(b.skyTop), t);
      skyUniforms.uMidColor.value.copy(cA.setHex(a.skyMid)).lerp(cB.setHex(b.skyMid), t);
      skyUniforms.uBottomColor.value.copy(cA.setHex(a.skyBottom)).lerp(cB.setHex(b.skyBottom), t);
      fog.color.copy(cA.setHex(a.fogColor)).lerp(cB.setHex(b.fogColor), t);
      fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);

      sun.color.copy(cA.setHex(a.sunColor)).lerp(cB.setHex(b.sunColor), t);
      sun.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t) + lightningFlash * 2.2;
      sun.position.set(focusPos.x + 48, focusPos.y + 52, focusPos.z + 65);
      sun.target.position.copy(focusPos);

      hemi.color.copy(cA.setHex(a.hemiSky)).lerp(cB.setHex(b.hemiSky), t);
      hemi.groundColor.copy(cA.setHex(a.hemiGround)).lerp(cB.setHex(b.hemiGround), t);

      // Move sky dome with camera height so horizon stays true
      skyMesh.position.copy(focusPos);

      // Wind cycle with rhythmic gust telegraphs
      const windBase = THREE.MathUtils.lerp(a.windBase, b.windBase, t) * weatherIntensity * diffWindMul;
      const windGust = THREE.MathUtils.lerp(a.windGust, b.windGust, t) * weatherIntensity * diffWindMul;
      const cycle = Math.sin(time * 0.48) * 0.5 + 0.5;
      const dirWave = Math.sin(time * 0.21) >= 0 ? 1 : -1;
      if (cycle > 0.74 && windGust > 0.58) {
        this.gustState = 'gust';
        this.windX = dirWave * (windBase + windGust * (0.7 + 0.3 * Math.sin(time * 3.1)));
      } else if (cycle > 0.58 && windGust > 0.58) {
        this.gustState = 'warning';
        this.windX = dirWave * (windBase + windGust * 0.22);
      } else {
        this.gustState = 'calm';
        this.windX = dirWave * windBase * (0.65 + 0.35 * Math.sin(time * 1.4));
      }

      // Storm lightning & thunder in upper cloudbank/tempest
      const stormAmt = THREE.MathUtils.lerp(a.stormIntensity, b.stormIntensity, t) * weatherIntensity;
      if (stormAmt > 0.35 && !reducedMotion) {
        lightningTimer -= dt;
        if (lightningTimer <= 0) {
          lightningFlash = 0.78;
          lightningTimer = 4.5 + Math.random() * 6.0 / stormAmt;
          onThunder?.(stormAmt);
        }
      }
      lightningFlash = Math.max(0, lightningFlash - dt * 2.6);
      skyUniforms.uLightning.value = lightningFlash;

      // Precipitation particles
      const rainAmt = THREE.MathUtils.lerp(a.rainAmount, b.rainAmount, t) * weatherIntensity;
      const snowAmt = THREE.MathUtils.lerp(a.snowAmount, b.snowAmount, t) * weatherIntensity;
      const precipActive = Math.min(1, Math.max(rainAmt, snowAmt));
      rainMesh.visible = precipActive > 0.04;
      if (rainMesh.visible) {
        const isSnowy = snowAmt > rainAmt * 0.75;
        rainMat.color.setHex(isSnowy ? 0xf2f8ff : 0xd3ecff);
        rainMat.opacity = Math.min(0.75, 0.25 + precipActive * 0.45);
        const speedMul = reducedMotion ? 0.25 : 1.0;
        const slant = Math.atan2(this.windX * 3.5, isSnowy ? 8 : 22);
        for (let i = 0; i < precipCount; i++) {
          const p = rainData[i];
          const active = i < precipCount * precipActive;
          if (!active) {
            dummy.scale.set(0, 0, 0);
          } else {
            p.y -= (isSnowy ? p.speed * 0.35 : p.speed) * speedMul * dt;
            p.x += this.windX * 8.5 * speedMul * dt;
            if (p.y < -16) p.y += 32;
            if (p.x > 22) p.x -= 44;
            if (p.x < -22) p.x += 44;
            dummy.position.set(focusPos.x + p.x, focusPos.y + p.y, Math.min(28, focusPos.z + p.z));
            dummy.rotation.set(0, 0, -slant);
            dummy.scale.set(isSnowy ? 2.8 : 1.0, isSnowy ? 0.16 : 1.15, isSnowy ? 2.8 : 1.0);
          }
          dummy.updateMatrix();
          rainMesh.setMatrixAt(i, dummy.matrix);
        }
        rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Wind ribbon visualizers
      const windMag = Math.abs(this.windX);
      ribbonMesh.visible = windMag > 0.25 && !reducedMotion;
      if (ribbonMesh.visible) {
        ribbonMat.opacity = Math.min(0.55, windMag * 0.18);
        const sign = this.windX >= 0 ? 1 : -1;
        for (let i = 0; i < ribbonCount; i++) {
          const r = ribbonData[i];
          r.x += sign * (10 + windMag * 12) * dt;
          if (r.x > 30) r.x = -30;
          if (r.x < -30) r.x = 30;
          dummy.position.set(r.x, focusPos.y + r.y, r.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(r.scaleX * (0.7 + windMag * 0.4), 1, 1);
          dummy.updateMatrix();
          ribbonMesh.setMatrixAt(i, dummy.matrix);
        }
        ribbonMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
