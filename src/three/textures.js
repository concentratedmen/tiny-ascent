import * as THREE from 'three';

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function addNoise(ctx, w, h, alpha = 0.04, step = 3) {
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const v = Math.random() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
      ctx.fillRect(x, y, step, step);
    }
  }
}

export function createMonolithFrontTexture() {
  const w = 1024;
  const h = 4096;
  const { canvas, ctx } = makeCanvas(w, h);

  // Canvas Y=0 is TOP (Summit, 1000m), Y=h is BOTTOM (Ground, 0m)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#c89e5a');   // 1000m Golden summit collar
  bg.addColorStop(0.07, '#4c627e');  // 930m Alpine tempest slate
  bg.addColorStop(0.28, '#364d6b');  // 720m Storm steel
  bg.addColorStop(0.32, '#417385');  // 680m Cloudbank teal
  bg.addColorStop(0.55, '#3b7e8c');  // 450m Cloudbank lower
  bg.addColorStop(0.58, '#d4863c');  // 420m Sun-baked ochre
  bg.addColorStop(0.78, '#dd8d4b');  // 220m Painted crate band
  bg.addColorStop(0.81, '#d9a473');  // 190m Kraft cardboard base
  bg.addColorStop(1.0, '#c48653');   // 0m Kraft base bottom
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle corrugated vertical flutes on kraft lower section (y 0.8..1.0)
  ctx.fillStyle = 'rgba(85, 42, 16, 0.08)';
  for (let x = 0; x < w; x += 18) {
    ctx.fillRect(x, h * 0.79, 5, h * 0.21);
  }

  // Painted biome accent stripes
  const drawStripe = (yFrac, heightPx, color, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(0, h * yFrac, w, heightPx);
    ctx.restore();
  };

  // Base cream & coral crate bands
  drawStripe(0.955, 68, '#f5e8cf', 0.9);
  drawStripe(0.915, 22, '#e25a3c', 0.88);
  drawStripe(0.84, 52, '#f5e8cf', 0.82);

  // Giant packing tape seam down middle on kraft section
  ctx.fillStyle = 'rgba(242, 212, 155, 0.55)';
  ctx.fillRect(w * 0.45, h * 0.81, w * 0.1, h * 0.19);
  ctx.fillStyle = 'rgba(255, 240, 200, 0.25)';
  ctx.fillRect(w * 0.455, h * 0.81, 14, h * 0.19);

  // Ochre zone bold cobalt & vermilion horizontal bands
  drawStripe(0.76, 95, '#27659e', 0.92);
  drawStripe(0.71, 34, '#f3c14d', 0.95);
  drawStripe(0.64, 72, '#d9523b', 0.9);
  drawStripe(0.60, 28, '#f7ebd4', 0.88);

  // Cloudbank industrial copper & hazard stripes
  drawStripe(0.555, 28, '#c97c4e', 0.95);
  drawStripe(0.46, 36, '#e8a838', 0.9);
  // Hazard diagonal ticks on y=0.46 band
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, h * 0.46, w, 36);
  ctx.clip();
  ctx.fillStyle = '#243440';
  for (let x = -40; x < w + 40; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, h * 0.46 + 36);
    ctx.lineTo(x + 28, h * 0.46 + 36);
    ctx.lineTo(x + 48, h * 0.46);
    ctx.lineTo(x + 20, h * 0.46);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  drawStripe(0.36, 26, '#c97c4e', 0.9);

  // Frost streaks dripping across Tempest zone (y 0.08..0.33)
  ctx.fillStyle = 'rgba(186, 230, 255, 0.24)';
  for (let i = 0; i < 42; i++) {
    const sx = Math.random() * w;
    const sy = h * (0.075 + Math.random() * 0.22);
    const sw = 8 + Math.random() * 34;
    const sh = 60 + Math.random() * 240;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw, sy);
    ctx.lineTo(sx + sw * 0.55, sy + sh);
    ctx.closePath();
    ctx.fill();
  }

  // Horizontal panel seam lines + subtle rivets across entire tower
  for (let y = 0; y < h; y += 128) {
    ctx.fillStyle = 'rgba(15, 22, 30, 0.28)';
    ctx.fillRect(0, y, w, 5);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(0, y + 5, w, 3);

    for (let x = 32; x < w; x += 64) {
      ctx.fillStyle = 'rgba(18, 24, 34, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y + 18, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(x - 1.5, y + 16.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Vertical seam lines
  for (let x = 256; x < w; x += 256) {
    ctx.fillStyle = 'rgba(15, 20, 28, 0.18)';
    ctx.fillRect(x, 0, 4, h);
  }

  // Golden carved cornice border at very top
  drawStripe(0.0, 120, '#d8aa54', 0.96);
  drawStripe(0.025, 24, '#6b4724', 0.85);
  ctx.fillStyle = '#f5da8c';
  for (let x = 24; x < w; x += 64) {
    ctx.fillRect(x, 14, 36, 32);
  }

  // Giant stenciled cargo stamps and altitude markers
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Bottom crate stamp
  ctx.fillStyle = '#3b2416';
  ctx.font = '900 44px "Inter", system-ui, sans-serif';
  ctx.fillText('THIS SIDE UP  ▲  1:1000', w / 2, h * 0.955 + 34);

  // Barcode box on lower left
  ctx.fillStyle = '#f9f2e4';
  ctx.fillRect(92, h * 0.865, 220, 118);
  ctx.fillStyle = '#241a14';
  let bx = 108;
  while (bx < 292) {
    const bw = Math.random() > 0.45 ? 5 : 10;
    ctx.fillRect(bx, h * 0.865 + 16, bw, 76);
    bx += bw + (Math.random() > 0.5 ? 5 : 8);
  }
  ctx.font = '700 18px monospace';
  ctx.fillText('BOX-1000-REX', 202, h * 0.865 + 104);

  // Giant upward chevron stencil in middle-lower
  ctx.strokeStyle = 'rgba(255, 244, 220, 0.25)';
  ctx.lineWidth = 18;
  for (let i = 0; i < 3; i++) {
    const cy = h * (0.9 - i * 0.045);
    ctx.beginPath();
    ctx.moveTo(w * 0.72, cy + 44);
    ctx.lineTo(w * 0.8, cy);
    ctx.lineTo(w * 0.88, cy + 44);
    ctx.stroke();
  }

  // Altitude stenciled numbers along the right column
  for (let alt = 100; alt <= 900; alt += 100) {
    const y = h * (1 - alt / 1000);
    ctx.save();
    ctx.fillStyle = alt >= 700 ? 'rgba(220, 240, 255, 0.65)' : 'rgba(255, 248, 232, 0.6)';
    ctx.font = '900 54px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${alt}m`, 44, y - 34);
    ctx.fillRect(44, y - 6, 175, 6);
    ctx.restore();
  }

  // Summit crest text
  ctx.fillStyle = '#4a3114';
  ctx.font = '900 42px "Inter", system-ui, sans-serif';
  ctx.fillText('1000m  •  SANCTUARY', w / 2, 82);

  addNoise(ctx, w, h, 0.028, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMonolithSideTexture() {
  const w = 512;
  const h = 2048;
  const { canvas, ctx } = makeCanvas(w, h);

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#b58d4e');
  bg.addColorStop(0.08, '#3f536e');
  bg.addColorStop(0.3, '#2d4159');
  bg.addColorStop(0.55, '#326b78');
  bg.addColorStop(0.6, '#bd7532');
  bg.addColorStop(0.8, '#c98042');
  bg.addColorStop(1.0, '#ad7244');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Horizontal panel seams
  for (let y = 0; y < h; y += 96) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, w, 4);
  }

  // Giant vertical scale ruler along edge
  ctx.fillStyle = 'rgba(255, 248, 224, 0.52)';
  for (let i = 0; i <= 40; i++) {
    const y = h * (1 - i / 40);
    const len = i % 4 === 0 ? 78 : i % 2 === 0 ? 48 : 26;
    ctx.fillRect(w - len - 18, y - 3, len, i % 4 === 0 ? 6 : 3);
  }

  // Vertical side branding
  ctx.save();
  ctx.translate(w * 0.42, h * 0.56);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 244, 214, 0.22)';
  ctx.font = '900 112px "Inter", system-ui, sans-serif';
  ctx.fillText('MONOLITH • 1000', 0, 0);
  ctx.restore();

  addNoise(ctx, w, h, 0.05, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createWoodDeckTexture() {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.fillStyle = '#c4864b';
  ctx.fillRect(0, 0, 512, 256);
  const plankH = 32;
  for (let y = 0; y < 256; y += plankH) {
    const shade = (Math.random() - 0.5) * 18;
    ctx.fillStyle = `rgb(${194 + shade}, ${134 + shade * 0.7}, ${75 + shade * 0.5})`;
    ctx.fillRect(0, y + 1, 512, plankH - 2);
    ctx.fillStyle = 'rgba(65,35,12,0.45)';
    ctx.fillRect(0, y, 512, 2);
    // Nail dots
    ctx.fillStyle = 'rgba(40,28,22,0.65)';
    ctx.beginPath();
    ctx.arc(18, y + plankH / 2, 3, 0, Math.PI * 2);
    ctx.arc(494, y + plankH / 2, 3, 0, Math.PI * 2);
    ctx.arc(256, y + plankH / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  addNoise(ctx, 512, 256, 0.06, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createSummitGroundTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#9aa864';
  ctx.fillRect(0, 0, 512, 512);

  // Warm stone mosaic patches
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 10 + Math.random() * 34;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(186, 173, 128, 0.35)' : 'rgba(116, 140, 74, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle brick stud grid rings
  ctx.strokeStyle = 'rgba(70, 82, 42, 0.16)';
  ctx.lineWidth = 3;
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  addNoise(ctx, 512, 512, 0.05, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

export function createMeadowGroundTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = '#539b66';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 4 === 0 ? '#6db878' : '#468a58';
    ctx.beginPath();
    ctx.arc(x, y, 8 + Math.random() * 24, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny sunlit daisies
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 3 === 0 ? '#ffe066' : '#fffdf0';
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  addNoise(ctx, 512, 512, 0.04, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

export function createHeroFaceTexture(expression = 'happy') {
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(0, 0, 256, 128);

  // Face features centered around x = 128 (front of cylinder UV)
  const cx = 128;
  ctx.strokeStyle = '#201a16';
  ctx.fillStyle = '#201a16';
  ctx.lineCap = 'round';

  // Rosy cheeks
  ctx.fillStyle = 'rgba(240, 108, 72, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 32, 74, 9, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 32, 74, 9, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e1915';
  if (expression === 'panic') {
    // Wide startled eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 19, 54, 10, 0, Math.PI * 2);
    ctx.arc(cx + 19, 54, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1915';
    ctx.beginPath();
    ctx.arc(cx - 19, 54, 4.5, 0, Math.PI * 2);
    ctx.arc(cx + 19, 54, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Raised eyebrows
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 30, 34);
    ctx.lineTo(cx - 10, 38);
    ctx.moveTo(cx + 30, 34);
    ctx.lineTo(cx + 10, 38);
    ctx.stroke();
    // Open 'O' mouth
    ctx.beginPath();
    ctx.ellipse(cx, 84, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Determined joyful Lego eyes
    ctx.beginPath();
    ctx.ellipse(cx - 18, 54, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 18, 54, 7.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 20.5, 51, 2.8, 0, Math.PI * 2);
    ctx.arc(cx + 15.5, 51, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // Determined eyebrows
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 29, 39);
    ctx.lineTo(cx - 9, 43);
    ctx.moveTo(cx + 29, 39);
    ctx.lineTo(cx + 9, 43);
    ctx.stroke();
    // Confident grin
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(cx, 70, 17, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDinoScaleTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#3b7f5a';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const ox = (y / 32) % 2 === 0 ? 0 : 16;
      ctx.fillStyle = (x + y) % 64 === 0 ? '#499368' : '#2f6a4a';
      ctx.beginPath();
      ctx.arc(x + ox, y + 16, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(180, 230, 175, 0.14)';
      ctx.beginPath();
      ctx.arc(x + ox - 3, y + 12, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  addNoise(ctx, 256, 256, 0.04, 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}
