import * as THREE from 'three';
import type { InteriorTheme, MaterialFinish } from './types';

export interface PbrMapSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Deterministic fast hash for repeatable procedural architectural grain,
 * stone speckles, mortar joints, asphalt aggregate, and brick variation.
 */
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 16));
  tex.needsUpdate = true;
  return tex;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Manages cached procedural PBR textures (albedo + bump + roughness + interiors + road + pavers)
 * so high-poly storefronts look like realistic architectural map renders with zero external 404s.
 */
export class ProceduralPbrLibrary {
  private cache = new Map<string, PbrMapSet>();
  private singleTextures = new Map<string, THREE.CanvasTexture>();
  private maxAnisotropy: number;
  private texSize: number;

  constructor(maxAnisotropy = 4, texSize = 512) {
    this.maxAnisotropy = maxAnisotropy;
    this.texSize = Math.min(Math.max(texSize, 256), 1024);
  }

  public getArchitecturalMaps(
    finish: MaterialFinish,
    baseHex: string,
    repeatX = 2,
    repeatY = 2
  ): PbrMapSet {
    const key = `arch_${finish}_${baseHex}_${repeatX}_${repeatY}_${this.texSize}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = this.texSize >= 512 ? 512 : 256;
    const [r, g, b] = parseHexToRgb(baseHex);

    const [colC, colCtx] = createCanvas(size, size);
    const [bmpC, bmpCtx] = createCanvas(size, size);
    const [rghC, rghCtx] = createCanvas(size, size);

    if (colCtx && bmpCtx && rghCtx) {
      // Fill base coats
      colCtx.fillStyle = `rgb(${r},${g},${b})`;
      colCtx.fillRect(0, 0, size, size);
      bmpCtx.fillStyle = '#808080';
      bmpCtx.fillRect(0, 0, size, size);
      rghCtx.fillStyle = finish === 'wood' ? '#969696' : '#c8c8c8';
      rghCtx.fillRect(0, 0, size, size);

      if (finish === 'stucco' || finish === 'concrete') {
        // Fine mineral plaster trowel grain + subtle architectural expansion seams
        const step = 4;
        for (let y = 0; y < size; y += step) {
          for (let x = 0; x < size; x += step) {
            const n = (hash2d(x * 0.37, y * 0.37) - 0.5) * (finish === 'concrete' ? 22 : 14);
            const micro = (hash2d(x * 1.1, y * 1.1) - 0.5) * 10;
            const d = n + micro;
            colCtx.fillStyle = `rgb(${clamp255(r + d)},${clamp255(g + d)},${clamp255(b + d * 0.9)})`;
            colCtx.fillRect(x, y, step, step);

            const bv = clamp255(128 + d * 2.1);
            bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
            bmpCtx.fillRect(x, y, step, step);

            const rv = clamp255((finish === 'concrete' ? 215 : 196) + n * 1.4);
            rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rghCtx.fillRect(x, y, step, step);
          }
        }
        // Subtle architectural plaster reveal grooves
        const bands = finish === 'concrete' ? 4 : 3;
        colCtx.strokeStyle = `rgba(${clamp255(r - 36)},${clamp255(g - 36)},${clamp255(b - 36)},0.28)`;
        bmpCtx.strokeStyle = 'rgba(42,42,42,0.75)';
        colCtx.lineWidth = Math.max(1, size / 256);
        bmpCtx.lineWidth = Math.max(2, size / 180);
        for (let i = 1; i < bands; i++) {
          const py = Math.round((size / bands) * i);
          colCtx.beginPath();
          colCtx.moveTo(0, py);
          colCtx.lineTo(size, py);
          colCtx.stroke();
          bmpCtx.beginPath();
          bmpCtx.moveTo(0, py);
          bmpCtx.lineTo(size, py);
          bmpCtx.stroke();
        }
        // Subtle rain weathering near top & plinth splash near bottom
        const grad = colCtx.createLinearGradient(0, 0, 0, size);
        grad.addColorStop(0, 'rgba(30,24,18,0.08)');
        grad.addColorStop(0.18, 'rgba(255,255,255,0)');
        grad.addColorStop(0.84, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(45,35,25,0.12)');
        colCtx.fillStyle = grad;
        colCtx.fillRect(0, 0, size, size);
      } else if (finish === 'sandstone') {
        // Chunar / Agra ashlar sandstone masonry courses with warm mineral veining
        const rows = 8;
        const rowH = size / rows;
        const cols = 4;
        const colW = size / cols;
        const mortar = Math.max(2, Math.round(size * 0.008));

        colCtx.fillStyle = `rgb(${clamp255(r - 45)},${clamp255(g - 42)},${clamp255(b - 38)})`;
        colCtx.fillRect(0, 0, size, size);
        bmpCtx.fillStyle = '#383838';
        bmpCtx.fillRect(0, 0, size, size);
        rghCtx.fillStyle = '#e5e5e5';
        rghCtx.fillRect(0, 0, size, size);

        for (let row = 0; row < rows; row++) {
          const offset = (row % 2) * (colW * 0.5);
          for (let col = -1; col <= cols; col++) {
            const x = col * colW + offset;
            const y = row * rowH;
            const tone = (hash2d(col + 19, row + 7) - 0.5) * 26;
            const warm = (hash2d(col * 3, row * 5) - 0.5) * 14;
            colCtx.fillStyle = `rgb(${clamp255(r + tone + warm)},${clamp255(g + tone + warm * 0.5)},${clamp255(b + tone - warm * 0.3)})`;
            colCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

            const bumpVal = clamp255(168 + (hash2d(col * 2, row * 9) - 0.5) * 40);
            bmpCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
            bmpCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

            const rVal = clamp255(188 + (hash2d(col + 3, row + 11) - 0.5) * 38);
            rghCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
            rghCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);
          }
        }
        // Subtle horizontal sedimentary striations
        for (let i = 0; i < 65; i++) {
          const sy = hash2d(i, 42) * size;
          colCtx.fillStyle = `rgba(${clamp255(r - 30)},${clamp255(g - 32)},${clamp255(b - 35)},0.08)`;
          colCtx.fillRect(0, sy, size, 2 + hash2d(i, 99) * 3);
        }
      } else if (finish === 'brick') {
        // Warm Indian clay brickwork with mortar beds
        const rows = 16;
        const cols = 8;
        const rowH = size / rows;
        const colW = size / cols;
        const mortar = Math.max(2, Math.round(size * 0.007));

        colCtx.fillStyle = '#C8BEB0';
        colCtx.fillRect(0, 0, size, size);
        bmpCtx.fillStyle = '#404040';
        bmpCtx.fillRect(0, 0, size, size);
        rghCtx.fillStyle = '#e8e8e8';
        rghCtx.fillRect(0, 0, size, size);

        for (let row = 0; row < rows; row++) {
          const offset = (row % 2) * (colW * 0.5);
          for (let col = -1; col <= cols; col++) {
            const x = col * colW + offset;
            const y = row * rowH;
            const d = (hash2d(col + 11, row + 23) - 0.5) * 34;
            colCtx.fillStyle = `rgb(${clamp255(r + d)},${clamp255(g + d * 0.7)},${clamp255(b + d * 0.5)})`;
            colCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

            const bv = clamp255(175 + d);
            bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
            bmpCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);

            const rv = clamp255(205 + d * 0.6);
            rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
            rghCtx.fillRect(x + mortar, y + mortar, colW - mortar * 2, rowH - mortar * 2);
          }
        }
      } else if (finish === 'wood') {
        // Polished Indian teakwood planks with fine wood grain
        const planks = 8;
        const plankW = size / planks;
        for (let p = 0; p < planks; p++) {
          const px = p * plankW;
          const shift = (hash2d(p, 5) - 0.5) * 20;
          colCtx.fillStyle = `rgb(${clamp255(r + shift)},${clamp255(g + shift * 0.8)},${clamp255(b + shift * 0.6)})`;
          colCtx.fillRect(px, 0, plankW - 2, size);
          colCtx.fillStyle = `rgb(${clamp255(r - 45)},${clamp255(g - 40)},${clamp255(b - 35)})`;
          colCtx.fillRect(px + plankW - 2, 0, 2, size);

          bmpCtx.fillStyle = '#b4b4b4';
          bmpCtx.fillRect(px, 0, plankW - 2, size);
          bmpCtx.fillStyle = '#383838';
          bmpCtx.fillRect(px + plankW - 2, 0, 2, size);

          for (let s = 0; s < 18; s++) {
            const gx = px + hash2d(p, s * 7) * (plankW - 4);
            colCtx.fillStyle = `rgba(${clamp255(r - 28)},${clamp255(g - 24)},${clamp255(b - 20)},0.22)`;
            colCtx.fillRect(gx, 0, 1.5, size);
          }
        }
      }
    }

    const result: PbrMapSet = {
      map: finalizeTexture(colC, true, this.maxAnisotropy, repeatX, repeatY),
      bumpMap: finalizeTexture(bmpC, false, this.maxAnisotropy, repeatX, repeatY),
      roughnessMap: finalizeTexture(rghC, false, this.maxAnisotropy, repeatX, repeatY),
    };
    this.cache.set(key, result);
    return result;
  }

  /**
   * High-detail curved Mangalore clay roof tile PBR texture set (albedo + bump + roughness).
   */
  public getRoofTileMaps(baseHex: string): PbrMapSet {
    const key = `rooftile_${baseHex}_${this.texSize}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = this.texSize >= 512 ? 512 : 256;
    const [r, g, b] = parseHexToRgb(baseHex);
    const [colC, colCtx] = createCanvas(size, size);
    const [bmpC, bmpCtx] = createCanvas(size, size);
    const [rghC, rghCtx] = createCanvas(size, size);

    if (colCtx && bmpCtx && rghCtx) {
      const rows = 10;
      const cols = 12;
      const rh = size / rows;
      const cw = size / cols;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * cw;
          const y = row * rh;
          const v = (hash2d(col + 3, row + 17) - 0.5) * 28;

          // Curved clay barrel gradient horizontally + overlap shadow vertically
          const grad = colCtx.createLinearGradient(x, y, x + cw, y);
          grad.addColorStop(0, `rgb(${clamp255(r - 32 + v)},${clamp255(g - 22 + v * 0.7)},${clamp255(b - 16 + v * 0.5)})`);
          grad.addColorStop(0.42, `rgb(${clamp255(r + 20 + v)},${clamp255(g + 14 + v * 0.7)},${clamp255(b + 8 + v * 0.5)})`);
          grad.addColorStop(1, `rgb(${clamp255(r - 36 + v)},${clamp255(g - 26 + v * 0.7)},${clamp255(b - 20 + v * 0.5)})`);
          colCtx.fillStyle = grad;
          colCtx.fillRect(x, y, cw, rh);

          // Overlap shadow at bottom edge of each tile row
          colCtx.fillStyle = 'rgba(20, 10, 5, 0.34)';
          colCtx.fillRect(x, y + rh - 4, cw, 4);

          const bGrad = bmpCtx.createLinearGradient(x, y, x + cw, y);
          bGrad.addColorStop(0, '#444444');
          bGrad.addColorStop(0.45, '#e8e8e8');
          bGrad.addColorStop(1, '#3a3a3a');
          bmpCtx.fillStyle = bGrad;
          bmpCtx.fillRect(x, y, cw, rh - 3);
          bmpCtx.fillStyle = '#202020';
          bmpCtx.fillRect(x, y + rh - 3, cw, 3);

          const rv = clamp255(180 + v * 0.9);
          rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
          rghCtx.fillRect(x, y, cw, rh);
        }
      }
    }

    const result: PbrMapSet = {
      map: finalizeTexture(colC, true, this.maxAnisotropy, 3, 2),
      bumpMap: finalizeTexture(bmpC, false, this.maxAnisotropy, 3, 2),
      roughnessMap: finalizeTexture(rghC, false, this.maxAnisotropy, 3, 2),
    };
    this.cache.set(key, result);
    return result;
  }

  /**
   * Interlocking Indian stone/concrete courtyard & footpath paver block PBR texture set.
   */
  public getPaverMaps(baseHex: string, repeatX = 6, repeatY = 6): PbrMapSet {
    const key = `paver_${baseHex}_${repeatX}_${repeatY}_${this.texSize}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = this.texSize >= 512 ? 512 : 256;
    const [r, g, b] = parseHexToRgb(baseHex);
    const [colC, colCtx] = createCanvas(size, size);
    const [bmpC, bmpCtx] = createCanvas(size, size);
    const [rghC, rghCtx] = createCanvas(size, size);

    if (colCtx && bmpCtx && rghCtx) {
      colCtx.fillStyle = `rgb(${clamp255(r - 45)},${clamp255(g - 42)},${clamp255(b - 38)})`;
      colCtx.fillRect(0, 0, size, size);
      bmpCtx.fillStyle = '#383838';
      bmpCtx.fillRect(0, 0, size, size);
      rghCtx.fillStyle = '#ececec';
      rghCtx.fillRect(0, 0, size, size);

      const rows = 12;
      const cols = 6;
      const rh = size / rows;
      const cw = size / cols;
      const gap = Math.max(2, Math.round(size * 0.007));

      for (let row = 0; row < rows; row++) {
        const offset = (row % 2) * (cw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const x = col * cw + offset;
          const y = row * rh;
          const d = (hash2d(col + 7, row + 31) - 0.5) * 24;
          colCtx.fillStyle = `rgb(${clamp255(r + d)},${clamp255(g + d * 0.96)},${clamp255(b + d * 0.92)})`;
          colCtx.fillRect(x + gap, y + gap, cw - gap * 2, rh - gap * 2);

          const bv = clamp255(175 + d);
          bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bmpCtx.fillRect(x + gap, y + gap, cw - gap * 2, rh - gap * 2);

          const rv = clamp255(202 + d * 0.8);
          rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
          rghCtx.fillRect(x + gap, y + gap, cw - gap * 2, rh - gap * 2);
        }
      }
    }

    const result: PbrMapSet = {
      map: finalizeTexture(colC, true, this.maxAnisotropy, repeatX, repeatY),
      bumpMap: finalizeTexture(bmpC, false, this.maxAnisotropy, repeatX, repeatY),
      roughnessMap: finalizeTexture(rghC, false, this.maxAnisotropy, repeatX, repeatY),
    };
    this.cache.set(key, result);
    return result;
  }

  /**
   * Realistic Indian urban asphalt road texture with mineral aggregate, subtle tire tracks,
   * thermoplastic lane dashes, and crosswalk zebra markings.
   */
  public getAsphaltRoadMaps(roadHex: string): PbrMapSet {
    const key = `road_${roadHex}_${this.texSize}`;
    const existing = this.cache.get(key);
    if (existing) return existing;

    const size = this.texSize >= 512 ? 512 : 256;
    const [r, g, b] = parseHexToRgb(roadHex);
    const [colC, colCtx] = createCanvas(size, size);
    const [bmpC, bmpCtx] = createCanvas(size, size);
    const [rghC, rghCtx] = createCanvas(size, size);

    if (colCtx && bmpCtx && rghCtx) {
      const step = 3;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          // Subtle longitudinal tire wear tracks along 28% and 72% across road width
          const ny = y / size;
          const track =
            Math.exp(-Math.pow((ny - 0.28) / 0.1, 2)) + Math.exp(-Math.pow((ny - 0.72) / 0.1, 2));
          const grit = (hash2d(x * 0.73, y * 0.73) - 0.5) * 24;
          const wear = track * 9;
          colCtx.fillStyle = `rgb(${clamp255(r + grit + wear)},${clamp255(g + grit + wear)},${clamp255(b + grit + wear)})`;
          colCtx.fillRect(x, y, step, step);

          const bv = clamp255(128 + grit * 2.5);
          bmpCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
          bmpCtx.fillRect(x, y, step, step);

          // Worn tire tracks are slightly smoother than outer gravel edges
          const rv = clamp255(228 - track * 34 + grit * 0.8);
          rghCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
          rghCtx.fillRect(x, y, step, step);
        }
      }

      // Edge shoulder line + subtle oil/dust gutter shading
      colCtx.fillStyle = 'rgba(235, 224, 200, 0.75)';
      colCtx.fillRect(0, Math.round(size * 0.07), size, Math.max(3, Math.round(size * 0.015)));
      colCtx.fillRect(0, Math.round(size * 0.915), size, Math.max(3, Math.round(size * 0.015)));
    }

    const result: PbrMapSet = {
      map: finalizeTexture(colC, true, this.maxAnisotropy, 4, 1),
      bumpMap: finalizeTexture(bmpC, false, this.maxAnisotropy, 4, 1),
      roughnessMap: finalizeTexture(rghC, false, this.maxAnisotropy, 4, 1),
    };
    this.cache.set(key, result);
    return result;
  }

  /**
   * Submerged turquoise ceramic mosaic tile texture for hotel pools & fountains.
   */
  public getPoolTileTexture(): THREE.CanvasTexture {
    const key = `pool_mosaic_${this.texSize}`;
    const existing = this.singleTextures.get(key);
    if (existing) return existing;

    const size = 256;
    const [c, ctx] = createCanvas(size, size);
    if (ctx) {
      ctx.fillStyle = '#0D5E6D';
      ctx.fillRect(0, 0, size, size);
      const cells = 16;
      const step = size / cells;
      for (let y = 0; y < cells; y++) {
        for (let x = 0; x < cells; x++) {
          const n = hash2d(x * 3, y * 5);
          const r = clamp255(20 + n * 24);
          const g = clamp255(155 + n * 48);
          const b = clamp255(180 + n * 45);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(x * step + 1, y * step + 1, step - 2, step - 2);
        }
      }
      // Subtle sunlit caustic shimmer lines
      ctx.strokeStyle = 'rgba(180, 248, 255, 0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.arc(hash2d(i, 1) * size, hash2d(i, 2) * size, 16 + hash2d(i, 3) * 22, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    const tex = finalizeTexture(c, true, this.maxAnisotropy, 3, 2);
    this.singleTextures.set(key, tex);
    return tex;
  }

  /**
   * Creates richly detailed photorealistic interior room backdrop textures placed
   * behind recessed storefront glass so clinics, cafés, and hotels show real depth & warm interior life!
   */
  public getInteriorRoomTexture(theme: InteriorTheme): THREE.CanvasTexture {
    const key = `interior_${theme}_${this.texSize}`;
    const existing = this.singleTextures.get(key);
    if (existing) return existing;

    const w = 512;
    const h = 256;
    const [c, ctx] = createCanvas(w, h);

    if (ctx) {
      if (theme === 'clinic') {
        // Warm modern dental clinic interior: clean cream back wall, recessed ceiling LEDs, reception desk, wall emblem, backlit treatment bay
        const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
        wallGrad.addColorStop(0, '#FFF8EE');
        wallGrad.addColorStop(0.65, '#EFE7DA');
        wallGrad.addColorStop(1, '#D5CBB8');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, w, h);

        // Teal feature accent panel
        ctx.fillStyle = '#0D665F';
        ctx.fillRect(w * 0.28, h * 0.18, w * 0.44, h * 0.46);
        ctx.strokeStyle = '#F5AD3B';
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.3, h * 0.21, w * 0.4, h * 0.4);

        // Warm recessed ceiling downlights + soft light cones
        for (let i = 0; i < 4; i++) {
          const lx = w * (0.16 + i * 0.225);
          const cone = ctx.createRadialGradient(lx, 12, 4, lx, 60, 95);
          cone.addColorStop(0, 'rgba(255, 246, 224, 0.95)');
          cone.addColorStop(1, 'rgba(255, 246, 224, 0)');
          ctx.fillStyle = cone;
          ctx.fillRect(lx - 90, 0, 180, 140);
          ctx.fillStyle = '#FFFDF5';
          ctx.fillRect(lx - 14, 6, 28, 7);
        }

        // Sleek reception counter & backlit glow strip
        ctx.fillStyle = '#FBF7F0';
        ctx.fillRect(w * 0.14, h * 0.68, w * 0.72, h * 0.32);
        ctx.fillStyle = '#FFE3B0';
        ctx.fillRect(w * 0.16, h * 0.72, w * 0.68, 6);
        // Monitor silhouette & indoor plant silhouettes
        ctx.fillStyle = '#2B3A4A';
        ctx.fillRect(w * 0.42, h * 0.54, 44, 28);
        ctx.fillStyle = '#2F6F4E';
        ctx.beginPath();
        ctx.arc(w * 0.08, h * 0.62, 24, 0, Math.PI * 2);
        ctx.arc(w * 0.92, h * 0.62, 22, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'cafe') {
        // Warm artisanal chai café interior: exposed brick wall, glowing Edison pendant lamps, menu board, espresso bar, hanging plants
        const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
        wallGrad.addColorStop(0, '#5A2B18');
        wallGrad.addColorStop(0.55, '#8A4424');
        wallGrad.addColorStop(1, '#3D2216');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, w, h);

        // Chalkboard menu on back wall
        ctx.fillStyle = '#1E242B';
        ctx.fillRect(w * 0.24, h * 0.2, w * 0.52, h * 0.38);
        ctx.strokeStyle = '#C98A4B';
        ctx.lineWidth = 4;
        ctx.strokeRect(w * 0.24, h * 0.2, w * 0.52, h * 0.38);
        ctx.fillStyle = 'rgba(255, 240, 200, 0.72)';
        for (let r = 0; r < 4; r++) {
          ctx.fillRect(w * 0.29, h * (0.27 + r * 0.07), w * (0.22 + (r % 2) * 0.12), 4);
        }

        // Warm Edison pendant lights with radial amber glow
        for (let i = 0; i < 4; i++) {
          const lx = w * (0.15 + i * 0.235);
          ctx.strokeStyle = '#1B1410';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, 56);
          ctx.stroke();

          const glow = ctx.createRadialGradient(lx, 62, 4, lx, 62, 72);
          glow.addColorStop(0, 'rgba(255, 210, 120, 0.95)');
          glow.addColorStop(0.45, 'rgba(255, 168, 70, 0.42)');
          glow.addColorStop(1, 'rgba(255, 150, 50, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, 62, 72, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFF2C2';
          ctx.beginPath();
          ctx.arc(lx, 62, 7, 0, Math.PI * 2);
          ctx.fill();
        }

        // Teak counter & brass chai kettle
        ctx.fillStyle = '#6B3619';
        ctx.fillRect(0, h * 0.68, w, h * 0.32);
        ctx.fillStyle = '#E5B54F';
        ctx.fillRect(w * 0.14, h * 0.54, 34, 36);
        ctx.fillStyle = '#D9D3C7';
        ctx.fillRect(w * 0.66, h * 0.56, 62, 32);
      } else {
        // Heritage sandstone hotel lobby / retail interior: warm scalloped arches, brass chandeliers, sandstone pillars
        const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
        wallGrad.addColorStop(0, '#6B3418');
        wallGrad.addColorStop(0.5, '#A86234');
        wallGrad.addColorStop(1, '#4C2614');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, w, h);

        // Warm lit archways
        for (let i = 0; i < 3; i++) {
          const ax = w * (0.2 + i * 0.3);
          const glow = ctx.createRadialGradient(ax, h * 0.52, 10, ax, h * 0.52, 85);
          glow.addColorStop(0, 'rgba(255, 224, 155, 0.92)');
          glow.addColorStop(0.55, 'rgba(235, 150, 68, 0.48)');
          glow.addColorStop(1, 'rgba(120, 52, 20, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(ax - 75, h * 0.16, 150, h * 0.78);

          // Brass hanging lantern silhouette
          ctx.fillStyle = '#FFF0B8';
          ctx.beginPath();
          ctx.arc(ax, h * 0.34, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Subtle glass reflection diagonal sheen baked lightly at low alpha
      const sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.55, 'rgba(255,255,255,0.08)');
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
    }

    const tex = finalizeTexture(c, true, this.maxAnisotropy, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.singleTextures.set(key, tex);
    return tex;
  }

  /**
   * Crisp street-name signpost texture (e.g., "Gomti Nagar · Vibhuti Khand").
   */
  public getStreetSignTexture(label: string): THREE.CanvasTexture {
    const key = `streetsign_${label}`;
    const existing = this.singleTextures.get(key);
    if (existing) return existing;

    const [c, ctx] = createCanvas(512, 128);
    if (ctx) {
      ctx.fillStyle = '#0B4F3F';
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#FCF9F4';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, 492, 108);

      ctx.fillStyle = '#FCF9F4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 34px "Noto Sans Devanagari", "Noto Sans", "Plus Jakarta Sans", sans-serif';
      ctx.fillText(label.slice(0, 28), 256, 66, 460);
    }
    const tex = finalizeTexture(c, true, this.maxAnisotropy, 1, 1);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this.singleTextures.set(key, tex);
    return tex;
  }

  public ownsTexture(tex: THREE.Texture): boolean {
    for (const set of this.cache.values()) {
      if (set.map === tex || set.bumpMap === tex || set.roughnessMap === tex) {
        return true;
      }
    }
    for (const single of this.singleTextures.values()) {
      if (single === tex) return true;
    }
    return false;
  }

  public dispose(): void {
    this.cache.forEach((set) => {
      set.map.dispose();
      set.bumpMap.dispose();
      set.roughnessMap.dispose();
    });
    this.cache.clear();
    this.singleTextures.forEach((tex) => tex.dispose());
    this.singleTextures.clear();
  }
}
