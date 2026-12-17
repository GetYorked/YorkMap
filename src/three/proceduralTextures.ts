import * as THREE from 'three';

export interface ProceduralTextureSet {
  plazaPaverMap: THREE.CanvasTexture;
  grassQuadMap: THREE.CanvasTexture;
  facadeWindowMap: THREE.CanvasTexture;
  facadeEmissiveMap: THREE.CanvasTexture;
  roadAsphaltMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(
  maxAnisotropy: number
): ProceduralTextureSet {
  // 1. Architectural granite plaza paver texture
  const plazaCanvas = document.createElement('canvas');
  plazaCanvas.width = 512;
  plazaCanvas.height = 512;
  const pCtx = plazaCanvas.getContext('2d')!;
  pCtx.fillStyle = '#E4E6EB';
  pCtx.fillRect(0, 0, 512, 512);

  const tileSize = 64;
  for (let y = 0; y < 512; y += tileSize) {
    for (let x = 0; x < 512; x += tileSize) {
      const shade = 224 + (((x * 13 + y * 29) % 15) - 7);
      pCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
      pCtx.fillRect(x + 1, y + 1, tileSize - 2, tileSize - 2);
    }
  }
  pCtx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  pCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += tileSize) {
    pCtx.beginPath();
    pCtx.moveTo(i, 0);
    pCtx.lineTo(i, 512);
    pCtx.stroke();
    pCtx.beginPath();
    pCtx.moveTo(0, i);
    pCtx.lineTo(512, i);
    pCtx.stroke();
  }

  const plazaPaverMap = new THREE.CanvasTexture(plazaCanvas);
  plazaPaverMap.colorSpace = THREE.SRGBColorSpace;
  plazaPaverMap.wrapS = THREE.RepeatWrapping;
  plazaPaverMap.wrapT = THREE.RepeatWrapping;
  plazaPaverMap.repeat.set(14, 14);
  plazaPaverMap.anisotropy = maxAnisotropy;

  // 2. Sculpted campus quad turf texture
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 256;
  grassCanvas.height = 256;
  const gCtx = grassCanvas.getContext('2d')!;
  gCtx.fillStyle = '#C9DEC6';
  gCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i += 8) {
    gCtx.fillStyle = i % 16 === 0 ? 'rgba(116, 168, 125, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    gCtx.fillRect(0, i * 4, 256, 16);
  }
  const grassQuadMap = new THREE.CanvasTexture(grassCanvas);
  grassQuadMap.colorSpace = THREE.SRGBColorSpace;
  grassQuadMap.wrapS = THREE.RepeatWrapping;
  grassQuadMap.wrapT = THREE.RepeatWrapping;
  grassQuadMap.repeat.set(10, 10);
  grassQuadMap.anisotropy = maxAnisotropy;

  // 3. Curtain-wall architectural glass & mullion facade + warm dusk emissive
  const winCanvas = document.createElement('canvas');
  winCanvas.width = 512;
  winCanvas.height = 512;
  const wCtx = winCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = 512;
  emCanvas.height = 512;
  const eCtx = emCanvas.getContext('2d')!;

  wCtx.fillStyle = '#92A8BA';
  wCtx.fillRect(0, 0, 512, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 512, 512);

  const cols = 8;
  const rows = 6;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    // Spandrel floor slab band
    wCtx.fillStyle = '#CBD5E1';
    wCtx.fillRect(0, r * rh, 512, 16);

    for (let c = 0; c < cols; c++) {
      const gx = c * cw + 5;
      const gy = r * rh + 18;
      const gw = cw - 10;
      const gh = rh - 22;

      const grad = wCtx.createLinearGradient(gx, gy, gx, gy + gh);
      grad.addColorStop(0, '#7898B2');
      grad.addColorStop(0.55, '#5D7B93');
      grad.addColorStop(1, '#4A657C');
      wCtx.fillStyle = grad;
      wCtx.fillRect(gx, gy, gw, gh);

      // Subtle interior lit panes for dusk mode
      const hash = (r * 17 + c * 31) % 10;
      if (hash !== 2 && hash !== 7) {
        eCtx.fillStyle = hash % 3 === 0 ? '#FDE68A' : '#FED7AA';
        eCtx.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);
      }
    }
  }

  const facadeWindowMap = new THREE.CanvasTexture(winCanvas);
  facadeWindowMap.colorSpace = THREE.SRGBColorSpace;
  facadeWindowMap.wrapS = THREE.RepeatWrapping;
  facadeWindowMap.wrapT = THREE.RepeatWrapping;
  facadeWindowMap.anisotropy = maxAnisotropy;

  const facadeEmissiveMap = new THREE.CanvasTexture(emCanvas);
  facadeEmissiveMap.colorSpace = THREE.SRGBColorSpace;
  facadeEmissiveMap.wrapS = THREE.RepeatWrapping;
  facadeEmissiveMap.wrapT = THREE.RepeatWrapping;
  facadeEmissiveMap.anisotropy = maxAnisotropy;

  // 4. Parkway road surface texture
  const roadCanvas = document.createElement('canvas');
  roadCanvas.width = 256;
  roadCanvas.height = 256;
  const rCtx = roadCanvas.getContext('2d')!;
  rCtx.fillStyle = '#334155';
  rCtx.fillRect(0, 0, 256, 256);
  // Subtle edge curbs & dashed center lane
  rCtx.fillStyle = '#CBD5E1';
  rCtx.fillRect(0, 0, 256, 12);
  rCtx.fillRect(0, 244, 256, 12);
  rCtx.fillStyle = 'rgba(248, 250, 252, 0.55)';
  for (let x = 8; x < 256; x += 44) {
    rCtx.fillRect(x, 126, 24, 4);
  }
  const roadAsphaltMap = new THREE.CanvasTexture(roadCanvas);
  roadAsphaltMap.colorSpace = THREE.SRGBColorSpace;
  roadAsphaltMap.wrapS = THREE.RepeatWrapping;
  roadAsphaltMap.wrapT = THREE.RepeatWrapping;
  roadAsphaltMap.repeat.set(36, 1);
  roadAsphaltMap.anisotropy = maxAnisotropy;

  // 5. Soft radial contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const rad = sCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  rad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  rad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  rad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  sCtx.fillStyle = rad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  return {
    plazaPaverMap,
    grassQuadMap,
    facadeWindowMap,
    facadeEmissiveMap,
    roadAsphaltMap,
    contactShadowMap,
    dispose: () => {
      plazaPaverMap.dispose();
      grassQuadMap.dispose();
      facadeWindowMap.dispose();
      facadeEmissiveMap.dispose();
      roadAsphaltMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
