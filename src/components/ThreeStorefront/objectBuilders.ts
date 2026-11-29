import * as THREE from 'three';
import { ProceduralPbrLibrary } from './pbrTextures';
import type {
  DeviceTier,
  InteriorTheme,
  MaterialFinish,
  SceneObjectSpec,
  SceneSpec,
} from './types';

export interface EmissiveEntry {
  material: THREE.MeshStandardMaterial;
  dayColor: number;
  duskEmissive: number;
  duskIntensity: number;
  goldenIntensity?: number;
}

export interface BuildContext {
  tier: DeviceTier;
  isSoftwareGl: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  canvasTextureSize: number;
  maxAnisotropy: number;
  contactShadowTexture: THREE.Texture;
  pbrLib: ProceduralPbrLibrary;
  defaultInteriorTheme: InteriorTheme;
  defaultWallFinish: MaterialFinish;
  emissiveMaterials: EmissiveEntry[];
  warmPointLightPositions: Array<{ pos: [number, number, number]; color: number; intensity: number; distance: number }>;
  waterMeshes: THREE.Mesh[];
}

/**
 * Bakes subtle vertical ambient occlusion into BufferGeometry vertex colors
 * so architectural blocks have grounded contact depth at every tier.
 */
export function bakeVerticalAO(
  geometry: THREE.BufferGeometry,
  bottomShade = 0.8,
  topShade = 1.03
): THREE.BufferGeometry {
  geometry.computeBoundingBox();
  const bbox = geometry.boundingBox;
  const pos = geometry.attributes.position;
  if (!bbox || !pos) return geometry;

  const minY = bbox.min.y;
  const spanY = Math.max(bbox.max.y - minY, 0.001);
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - minY) / spanY, 0, 1);
    const smoothT = t * t * (3 - 2 * t);
    const shade = THREE.MathUtils.lerp(bottomShade, topShade, smoothT);
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.5
    );
    grad.addColorStop(0, 'rgba(18, 16, 14, 0.44)');
    grad.addColorStop(0.55, 'rgba(18, 16, 14, 0.16)');
    grad.addColorStop(1, 'rgba(18, 16, 14, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function addContactShadow(
  parent: THREE.Group,
  texture: THREE.Texture,
  width: number,
  depth: number,
  yOffset = 0.022
): void {
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.y = yOffset;
  plane.renderOrder = 1;
  parent.add(plane);
}

/**
 * Draws razor-sharp, photorealistic backlit acrylic fascia signboard textures
 * with brushed gradient backing, recessed metallic border, and Hindi + English typography.
 */
export function createSignboardTexture(
  title: string,
  subtitle: string | undefined,
  bgHex: string,
  accentHex: string,
  maxSize: number,
  anisotropy = 4
): THREE.CanvasTexture {
  const width = Math.min(Math.max(maxSize, 512), 1024);
  const height = Math.max(160, Math.round(width * 0.25));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const base = new THREE.Color(bgHex);
    const dark = base.clone().multiplyScalar(0.68);
    const light = base.clone().lerp(new THREE.Color('#ffffff'), 0.14);

    // Subtle vertical backlit architectural acrylic gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, `#${light.getHexString()}`);
    bgGrad.addColorStop(0.55, `#${base.getHexString()}`);
    bgGrad.addColorStop(1, `#${dark.getHexString()}`);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Fine brushed aluminum horizontal grain
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < height; y += 3) {
      ctx.fillRect(0, y, width, 1);
    }

    // Outer recessed golden/accent channel trim
    const pad = Math.round(height * 0.09);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = Math.max(4, Math.round(height * 0.034));
    ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

    // Subtle top specular acrylic sheen
    const sheen = ctx.createLinearGradient(0, 0, 0, height * 0.42);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(pad, pad, width - pad * 2, height * 0.35);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp 3D channel-letter shadow + bright illuminated face
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#FFFDF8';

    const mainFontSize = Math.round(height * (subtitle ? 0.3 : 0.38));
    ctx.font = `700 ${mainFontSize}px "Noto Sans Devanagari", "Noto Sans", "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(title.slice(0, 44), width / 2, subtitle ? height * 0.4 : height * 0.52, width - pad * 3.5);

    if (subtitle) {
      ctx.shadowBlur = 4;
      const subFontSize = Math.round(height * 0.175);
      ctx.fillStyle = accentHex;
      ctx.font = `600 ${subFontSize}px "Noto Sans Devanagari", "Noto Sans", "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(subtitle.slice(0, 52), width / 2, height * 0.74, width - pad * 3.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 16));
  tex.needsUpdate = true;
  return tex;
}

function makeStandardMat(
  colorHex: string | number,
  opts: {
    roughness?: number;
    metalness?: number;
    vertexColors?: boolean;
    emissive?: number;
    emissiveIntensity?: number;
    map?: THREE.Texture;
    bumpMap?: THREE.Texture;
    bumpScale?: number;
    roughnessMap?: THREE.Texture;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    polygonOffset?: boolean;
    polygonOffsetFactor?: number;
    polygonOffsetUnits?: number;
  } = {}
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.08,
    vertexColors: opts.vertexColors ?? false,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    map: opts.map ?? null,
    bumpMap: opts.bumpMap ?? null,
    bumpScale: opts.bumpScale ?? 0.03,
    roughnessMap: opts.roughnessMap ?? null,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    polygonOffset: opts.polygonOffset ?? false,
    polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
  });
}

function makePhysicalGlassMat(
  tintHex: string | number,
  opacity: number,
  ctx: BuildContext
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: tintHex,
    roughness: 0.06,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    ior: 1.52,
    reflectivity: 0.92,
    transparent: true,
    opacity: ctx.isSoftwareGl ? Math.max(opacity, 0.36) : opacity,
    depthWrite: false,
  });
}

function makeCarPaintMat(colorHex: string | number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
  });
}

function enableShadows(group: THREE.Object3D, ctx: BuildContext): void {
  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      if (mesh.userData.noShadowCast) {
        mesh.castShadow = false;
      } else {
        mesh.castShadow = ctx.castShadow;
      }
      mesh.receiveShadow = ctx.receiveShadow;
    }
  });
}

/**
 * Helper: Builds a realistic rooftop / facade AC outdoor condenser unit with fan grille & copper piping.
 */
function buildAcCondenserUnit(): THREE.Group {
  const ac = new THREE.Group();
  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.44, 0.28),
    makeStandardMat('#E4E2DC', { roughness: 0.58, metalness: 0.25 })
  );
  ac.add(housing);

  const grille = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.04, 16),
    makeStandardMat('#2A3038', { roughness: 0.65, metalness: 0.45 })
  );
  grille.rotation.x = Math.PI / 2;
  grille.position.set(-0.1, 0, 0.135);
  ac.add(grille);

  // Protective louvered bars across fan
  const barMat = makeStandardMat('#B8B4AC', { roughness: 0.5, metalness: 0.4 });
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.02), barMat);
    bar.position.set(-0.1, i * 0.055, 0.155);
    ac.add(bar);
  }
  // Louver vents right side
  const vent = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.3, 0.02),
    makeStandardMat('#4A515C', { roughness: 0.7 })
  );
  vent.position.set(0.2, 0, 0.14);
  ac.add(vent);
  return ac;
}

/**
 * Helper: Builds a realistic Indian rooftop overhead water tank (ribbed Sintex cylinder) + stand.
 */
function buildRooftopWaterTank(): THREE.Group {
  const tankGroup = new THREE.Group();
  const standMat = makeStandardMat('#595550', { roughness: 0.85 });
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.95), standMat);
  stand.position.y = 0.11;
  tankGroup.add(stand);

  const tankMat = makeStandardMat('#1F262E', { roughness: 0.52, metalness: 0.12 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.76, 18), tankMat);
  body.position.y = 0.6;
  tankGroup.add(body);

  // Horizontal reinforcement ribs
  for (const ry of [0.38, 0.58, 0.78]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.02, 8, 20), tankMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = ry;
    tankGroup.add(rib);
  }
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.09, 14), tankMat);
  lid.position.y = 1.02;
  tankGroup.add(lid);
  return tankGroup;
}

/**
 * Helper: Builds an inclined rooftop solar panel array on aluminum framing.
 */
function buildSolarPanelArray(width: number): THREE.Group {
  const solar = new THREE.Group();
  const frameMat = makeStandardMat('#9EA6B2', { roughness: 0.38, metalness: 0.75 });
  const cellMat = new THREE.MeshPhysicalMaterial({
    color: '#182C4C',
    roughness: 0.14,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const panelCount = Math.max(2, Math.floor(width / 1.1));
  const spacing = width / panelCount;
  for (let i = 0; i < panelCount; i++) {
    const px = -width / 2 + spacing * (i + 0.5);
    const panel = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.86, 0.04, 0.9), frameMat);
    const cells = new THREE.Mesh(new THREE.BoxGeometry(spacing * 0.8, 0.045, 0.84), cellMat);
    cells.position.y = 0.008;
    panel.add(plate, cells);
    panel.rotation.x = 0.32;
    panel.position.set(px, 0.28, 0);
    solar.add(panel);

    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), frameMat);
    leg.position.set(px, 0.16, -0.32);
    solar.add(leg);
  }
  return solar;
}

/**
 * Helper: Builds realistic multi-spoke alloy wheel with sculpted rubber tire.
 */
function buildRealisticWheel(radius: number, width: number): THREE.Group {
  const wheel = new THREE.Group();
  const tireMat = makeStandardMat('#1C2026', { roughness: 0.86, metalness: 0.06 });
  const rimMat = makeStandardMat('#D8DEE9', { roughness: 0.22, metalness: 0.86 });
  const hubMat = makeStandardMat('#3B4252', { roughness: 0.4, metalness: 0.7 });

  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.z = Math.PI / 2;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 18), rimMat);
  rim.rotation.z = Math.PI / 2;
  wheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.03, 12), hubMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  return wheel;
}

/**
 * Helper: Creates an extruded rounded-profile sedan/hatchback body for realistic road cars.
 */
function buildCarChassisGeometry(length: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hl = length / 2;
  // Smooth aerodynamic side profile (x = front-to-back along length, y = height)
  shape.moveTo(-hl, 0.18);
  shape.lineTo(hl, 0.18);
  shape.quadraticCurveTo(hl + 0.06, 0.32, hl - 0.06, 0.44); // front bumper & hood lip
  shape.lineTo(hl * 0.44, 0.5); // hood
  shape.lineTo(hl * 0.18, 0.86); // raked windshield
  shape.lineTo(-hl * 0.42, 0.86); // roof line
  shape.lineTo(-hl * 0.76, 0.54); // rear hatchback/boot slope
  shape.lineTo(-hl + 0.02, 0.48); // trunk lip
  shape.quadraticCurveTo(-hl - 0.05, 0.32, -hl, 0.18); // rear bumper

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geo.center();
  return geo;
}

/**
 * Builds a single high-poly procedural architectural / street object for any of the 24 SceneObjectType values.
 */
export function buildSceneObject(spec: SceneObjectSpec, ctx: BuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = spec.id;
  group.userData.objectSpec = spec;
  group.position.set(spec.position[0], spec.position[1], spec.position[2]);
  if (spec.rotationY) {
    group.rotation.y = spec.rotationY;
  }

  const [w, h, d] = spec.size ?? [1.5, 1.5, 1.5];
  const baseColor = spec.color ?? '#EFE6D5';
  const accentColor = spec.accentColor ?? '#E8792B';
  const wallFinish: MaterialFinish = spec.materialFinish ?? ctx.defaultWallFinish;
  const interiorTheme: InteriorTheme = spec.interiorTheme ?? ctx.defaultInteriorTheme;
  const isHighDetail = ctx.tier !== 'LOW';

  switch (spec.type) {
    case 'building_block': {
      // High-poly multi-part architectural building with PBR wall maps, granite plinth,
      // molded stringcourses, corner pilasters, recessed parapet roof deck, water tank, AC units & solar panels.
      const wallMaps = ctx.pbrLib.getArchitecturalMaps(
        wallFinish,
        baseColor,
        Math.max(1, Math.round(w / 2.2)),
        Math.max(1, Math.round(h / 2.2))
      );
      const wallMat = makeStandardMat('#FFFFFF', {
        map: wallMaps.map,
        bumpMap: wallMaps.bumpMap,
        bumpScale: wallFinish === 'sandstone' || wallFinish === 'brick' ? 0.055 : 0.025,
        roughnessMap: wallMaps.roughnessMap,
        roughness: 0.86,
        metalness: 0.04,
        vertexColors: true,
      });

      const plinthMaps = ctx.pbrLib.getArchitecturalMaps('concrete', '#7D7468', 3, 1);
      const plinthMat = makeStandardMat('#FFFFFF', {
        map: plinthMaps.map,
        bumpMap: plinthMaps.bumpMap,
        bumpScale: 0.04,
        roughness: 0.88,
        vertexColors: true,
      });

      const trimMat = makeStandardMat(accentColor, { roughness: 0.56, metalness: 0.16, vertexColors: true });

      // 1. Stepped stone plinth with beveled top edge
      const plinth = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w + 0.24, 0.34, d + 0.24), 0.74, 0.98),
        plinthMat
      );
      plinth.position.y = 0.17;
      group.add(plinth);

      // 2. Main textured masonry/stucco building volume
      const bodyH = Math.max(1, h - 0.34);
      const body = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w, bodyH, d), 0.84, 1.03),
        wallMat
      );
      body.position.y = 0.34 + bodyH / 2;
      group.add(body);

      // 3. Fluted architectural corner pilasters on all 4 corners
      const pilasterGeo = bakeVerticalAO(new THREE.BoxGeometry(0.28, bodyH + 0.04, 0.28), 0.82, 1.04);
      const pilasterMat = makeStandardMat(baseColor, {
        bumpMap: wallMaps.bumpMap,
        bumpScale: 0.02,
        roughness: 0.72,
        vertexColors: true,
      });
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pilaster = new THREE.Mesh(pilasterGeo, pilasterMat);
          pilaster.position.set(sx * (w / 2 - 0.04), 0.34 + bodyH / 2, sz * (d / 2 - 0.04));
          group.add(pilaster);
        }
      }

      // 4. Mid-floor architectural stringcourse molding band (separating ground & upper stories)
      if (h >= 3.4) {
        const bandY = Math.min(2.22, h * 0.52);
        const stringcourse = new THREE.Mesh(
          bakeVerticalAO(new THREE.BoxGeometry(w + 0.2, 0.14, d + 0.2), 0.86, 1.05),
          trimMat
        );
        stringcourse.position.y = bandY;
        group.add(stringcourse);

        // Decorative teak/metal architectural vertical louvers on the upper side corners
        const slatMat = makeStandardMat('#5E3B22', { roughness: 0.55, metalness: 0.15 });
        for (const side of [-1, 1]) {
          for (let s = 0; s < 4; s++) {
            const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - bandY - 0.35, 0.14), slatMat);
            slat.position.set(
              side * (w / 2 - 0.32 - s * 0.14),
              bandY + (h - bandY - 0.15) / 2,
              d / 2 + 0.05
            );
            group.add(slat);
          }
        }
      }

      // 5. Layered projecting cornice + dentil molding + recessed rooftop terrace deck
      const lowerCornice = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w + 0.22, 0.14, d + 0.22), 0.85, 1.04),
        pilasterMat
      );
      lowerCornice.position.y = h + 0.03;
      group.add(lowerCornice);

      const upperCornice = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w + 0.36, 0.16, d + 0.36), 0.86, 1.06),
        trimMat
      );
      upperCornice.position.y = h + 0.16;
      group.add(upperCornice);

      // Recessed waterproofed rooftop terrace floor + 4 parapet walls (hollow roof like real aerial maps!)
      const roofDeck = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.12, 0.08, d - 0.12),
        makeStandardMat('#AFA69A', { roughness: 0.9 })
      );
      roofDeck.position.y = h + 0.24;
      group.add(roofDeck);

      const pWallH = 0.42;
      const pThick = 0.16;
      const parapetWalls: Array<[number, number, number, number, number]> = [
        [w + 0.12, pWallH, pThick, 0, d / 2 - pThick / 2 + 0.04],
        [w + 0.12, pWallH, pThick, 0, -d / 2 + pThick / 2 - 0.04],
        [pThick, pWallH, d - pThick, -w / 2 + pThick / 2 - 0.04, 0],
        [pThick, pWallH, d - pThick, w / 2 - pThick / 2 + 0.04, 0],
      ];
      parapetWalls.forEach(([pw, ph, pd, px, pz]) => {
        const pwMesh = new THREE.Mesh(bakeVerticalAO(new THREE.BoxGeometry(pw, ph, pd), 0.84, 1.04), wallMat);
        pwMesh.position.set(px, h + 0.24 + ph / 2, pz);
        group.add(pwMesh);
      });

      // Coping cap stone along parapet
      const copingMat = makeStandardMat(accentColor, { roughness: 0.6 });
      parapetWalls.forEach(([pw, , pd, px, pz]) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.05, 0.06, pd + 0.05), copingMat);
        cap.position.set(px, h + 0.24 + pWallH + 0.03, pz);
        group.add(cap);
      });

      // 6. Photorealistic rooftop infrastructure (visible in 3D Map & Aerial views!)
      // Only add rooftop clutter on flat-roofed buildings (not when a pitched roof sits on top)
      if (h >= 3.9 && isHighDetail) {
        const tank = buildRooftopWaterTank();
        tank.position.set(-w * 0.34, h + 0.28, -d * 0.28);
        group.add(tank);

        const solar = buildSolarPanelArray(Math.min(2.8, w * 0.42));
        solar.position.set(w * 0.18, h + 0.28, -d * 0.18);
        group.add(solar);

        // Rooftop AC outdoor units near back edge
        const ac1 = buildAcCondenserUnit();
        ac1.position.set(-w * 0.12, h + 0.5, -d * 0.32);
        group.add(ac1);

        const ac2 = buildAcCondenserUnit();
        ac2.position.set(w * 0.34, h + 0.5, d * 0.12);
        ac2.rotation.y = Math.PI / 2;
        group.add(ac2);
      }

      // 7. Side wall recessed utility windows + wall-mounted AC condenser for 360-degree realism
      const sideGlassMat = makePhysicalGlassMat('#43667E', 0.86, ctx);
      const sideFrameMat = makeStandardMat('#2A3240', { roughness: 0.45, metalness: 0.4 });
      for (const side of [-1, 1]) {
        const winCount = Math.max(1, Math.min(2, Math.floor(d / 2.2)));
        for (let i = 0; i < winCount; i++) {
          const wz = (i - (winCount - 1) / 2) * 1.9;
          const wy = h > 3.8 ? h * 0.66 : h * 0.54;
          const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.02, 1.15), sideFrameMat);
          sFrame.position.set(side * (w / 2 + 0.02), wy, wz);
          group.add(sFrame);
          const sPane = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.88, 1.0), sideGlassMat);
          sPane.position.set(side * (w / 2 + 0.03), wy, wz);
          group.add(sPane);
          const chhajja = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 1.32), pilasterMat);
          chhajja.position.set(side * (w / 2 + 0.12), wy + 0.56, wz);
          group.add(chhajja);
        }
      }

      addContactShadow(group, ctx.contactShadowTexture, w * 1.24, d * 1.24);
      break;
    }

    case 'pitched_roof': {
      // Sculpted overhanging Mangalore clay tile hipped roof with textured barrel tiles,
      // exposed timber rafter eaves, ridge beam caps, and copper rain gutters.
      const tileMaps = ctx.pbrLib.getRoofTileMaps(baseColor);
      const tileMat = makeStandardMat('#FFFFFF', {
        map: tileMaps.map,
        bumpMap: tileMaps.bumpMap,
        bumpScale: 0.08,
        roughnessMap: tileMaps.roughnessMap,
        roughness: 0.78,
        vertexColors: true,
      });

      // Hipped rectangular pyramid built cleanly via CylinderGeometry(topRadius, bottomRadius, h, 4)
      const roofGeo = bakeVerticalAO(new THREE.ConeGeometry(Math.max(w, d) * 0.73, h, 4), 0.82, 1.05);
      const roof = new THREE.Mesh(roofGeo, tileMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
      roof.position.y = h / 2 + 0.12;
      group.add(roof);

      // Decorative terracotta hip ridge beams running from corners to peak
      const ridgeMat = makeStandardMat('#6B2A14', { roughness: 0.65 });
      const peakCap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), ridgeMat);
      peakCap.position.y = h + 0.12;
      group.add(peakCap);

      // Deep timber eaves fascia + projecting carved wooden rafter tails
      const timberMat = makeStandardMat('#4A2512', { roughness: 0.68 });
      const eaves = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, 0.16, d + 0.32), timberMat);
      eaves.position.y = 0.08;
      group.add(eaves);

      const rafterCount = Math.max(6, Math.round(w * 1.5));
      for (let i = 0; i < rafterCount; i++) {
        const rx = -w / 2 + (i / (rafterCount - 1)) * w;
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, d + 0.46), timberMat);
        rafter.position.set(rx, 0.02, 0);
        group.add(rafter);
      }

      // Metallic rainwater gutter along front eave
      const gutter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, w + 0.34, 10),
        makeStandardMat('#525B68', { roughness: 0.38, metalness: 0.72 })
      );
      gutter.rotation.z = Math.PI / 2;
      gutter.position.set(0, 0.04, d / 2 + 0.2);
      group.add(gutter);
      break;
    }

    case 'dome_chhatri': {
      // Museum-grade Rajput/Kashi rooftop chhatri pavilion:
      // Octagonal sandstone podium, 8 turned lathe columns, scalloped arch lintels,
      // wide chhajja sun-eave with corbels, LatheGeometry onion lotus dome (32 segments) + gleaming brass kalash.
      const radius = Math.min(w, d) * 0.46;
      const stoneMaps = ctx.pbrLib.getArchitecturalMaps('sandstone', baseColor, 2, 2);
      const stoneMat = makeStandardMat('#FFFFFF', {
        map: stoneMaps.map,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.045,
        roughness: 0.76,
        vertexColors: true,
      });
      const accentStoneMat = makeStandardMat(accentColor, { roughness: 0.68, metalness: 0.08 });
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: '#E8B84B',
        roughness: 0.22,
        metalness: 0.92,
        clearcoat: 0.6,
      });

      // Stepped octagonal podium
      const base = new THREE.Mesh(
        bakeVerticalAO(new THREE.CylinderGeometry(radius * 1.12, radius * 1.24, 0.26, 8), 0.8, 1.02),
        stoneMat
      );
      base.position.y = 0.13;
      group.add(base);

      // 8 slender turned sandstone pillars around octagonal perimeter
      const pillarH = h * 0.46;
      const pCount = isHighDetail ? 8 : 4;
      const pillarRadius = radius * 0.82;
      const pillarPoints = [
        new THREE.Vector2(0.075, 0),
        new THREE.Vector2(0.06, 0.08),
        new THREE.Vector2(0.048, pillarH * 0.18),
        new THREE.Vector2(0.042, pillarH * 0.82),
        new THREE.Vector2(0.068, pillarH * 0.92),
        new THREE.Vector2(0.078, pillarH),
      ];
      const pillarGeo = new THREE.LatheGeometry(pillarPoints, 12);
      for (let i = 0; i < pCount; i++) {
        const ang = (i / pCount) * Math.PI * 2 + Math.PI / pCount;
        const p = new THREE.Mesh(pillarGeo, stoneMat);
        p.position.set(Math.cos(ang) * pillarRadius, 0.26, Math.sin(ang) * pillarRadius);
        group.add(p);
      }

      // Carved ring cornice + sloped wide chhajja sun-eave
      const cornice = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.92, radius * 0.96, 0.16, 8),
        stoneMat
      );
      cornice.position.y = 0.26 + pillarH + 0.08;
      group.add(cornice);

      const chhajja = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 1.04, radius * 1.38, 0.14, 8),
        accentStoneMat
      );
      chhajja.position.y = 0.26 + pillarH + 0.14;
      group.add(chhajja);

      // Sculpted LatheGeometry bulbous onion dome with lotus petal neck
      const domeH = h * 0.46;
      const domePts: THREE.Vector2[] = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        // Authentic Mughal/Varanasi lotus dome curve
        const rCurve =
          t < 0.15
            ? radius * (0.76 + t * 1.1)
            : radius * 0.94 * Math.sin(Math.PI * (0.14 + t * 0.86)) * (1 - 0.14 * Math.pow(t, 3));
        domePts.push(new THREE.Vector2(Math.max(0.02, rCurve), t * domeH));
      }
      const domeGeo = bakeVerticalAO(new THREE.LatheGeometry(domePts, isHighDetail ? 28 : 16), 0.85, 1.08);
      const dome = new THREE.Mesh(domeGeo, stoneMat);
      dome.position.y = 0.26 + pillarH + 0.2;
      group.add(dome);

      // Gleaming brass kalash finial spire
      const kalashPts = [
        new THREE.Vector2(0.16, 0),
        new THREE.Vector2(0.06, 0.06),
        new THREE.Vector2(0.11, 0.14),
        new THREE.Vector2(0.04, 0.22),
        new THREE.Vector2(0.06, 0.28),
        new THREE.Vector2(0.008, 0.44),
      ];
      const kalash = new THREE.Mesh(new THREE.LatheGeometry(kalashPts, 14), brassMat);
      kalash.position.y = 0.26 + pillarH + 0.18 + domeH;
      group.add(kalash);
      break;
    }

    case 'veranda_porch': {
      // Architectural granite-stepped portico with fluted columns on molded plinths,
      // coffered roof soffit, recessed LED ceiling downlights, and stainless handrail.
      const paverMaps = ctx.pbrLib.getPaverMaps(baseColor, 4, 2);
      const deckMat = makeStandardMat('#FFFFFF', {
        map: paverMaps.map,
        bumpMap: paverMaps.bumpMap,
        bumpScale: 0.03,
        roughness: 0.78,
        vertexColors: true,
      });
      const deck = new THREE.Mesh(bakeVerticalAO(new THREE.BoxGeometry(w, 0.28, d), 0.76, 1.02), deckMat);
      deck.position.y = 0.14;
      group.add(deck);

      // Granite edge trim + front step
      const stepMat = makeStandardMat('#8D8172', { roughness: 0.65, metalness: 0.08 });
      const frontStep = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.13, 0.34), stepMat);
      frontStep.position.set(0, 0.065, d / 2 + 0.16);
      group.add(frontStep);

      // Layered fascia roof beam + recessed warm coffered underside
      const roof = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w + 0.24, 0.22, d + 0.22), 0.85, 1.05),
        makeStandardMat(accentColor, { roughness: 0.56, metalness: 0.14, vertexColors: true })
      );
      roof.position.y = h + 0.02;
      group.add(roof);

      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(w - 0.16, 0.05, d - 0.16),
        makeStandardMat('#F7F1E6', { roughness: 0.8 })
      );
      soffit.position.y = h - 0.1;
      group.add(soffit);

      // Recessed warm LED downlight pucks under veranda soffit
      const ledMat = makeStandardMat('#FFF7E0', { roughness: 0.2 });
      ctx.emissiveMaterials.push({
        material: ledMat,
        dayColor: 0xfff7e0,
        duskEmissive: 0xffcb78,
        duskIntensity: 2.2,
        goldenIntensity: 0.7,
      });
      const lightCount = Math.max(3, Math.round(w / 1.5));
      for (let i = 0; i < lightCount; i++) {
        const lx = -w / 2 + 0.55 + (i / (lightCount - 1)) * (w - 1.1);
        const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), ledMat);
        puck.position.set(lx, h - 0.13, 0);
        group.add(puck);
      }

      // Fluted columns with pedestals & capitals
      const cols = Math.max(2, Math.round(w / 1.65));
      const colMat = makeStandardMat(baseColor, { roughness: 0.68 });
      const shaftH = h - 0.56;
      for (let i = 0; i < cols; i++) {
        const x = -w / 2 + 0.26 + (i / (cols - 1)) * (w - 0.52);
        const cz = d / 2 - 0.18;

        const ped = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.28), stepMat);
        ped.position.set(x, 0.28 + 0.12, cz);
        group.add(ped);

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, shaftH, 16), colMat);
        shaft.position.set(x, 0.52 + shaftH / 2, cz);
        group.add(shaft);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.28), colMat);
        cap.position.set(x, h - 0.14, cz);
        group.add(cap);
      }

      // Register warm porch bounce point light for dusk/golden hour
      ctx.warmPointLightPositions.push({
        pos: [spec.position[0], spec.position[1] + h - 0.35, spec.position[2] + 0.2],
        color: 0xffbe6b,
        intensity: 3.2,
        distance: 7.5,
      });

      addContactShadow(group, ctx.contactShadowTexture, w * 1.14, d * 1.25);
      break;
    }

    case 'window_grid': {
      // Photorealistic recessed architectural windows with extruded aluminum/teak frames,
      // projecting stone sill + concrete sun-breaker chhajja, lit interior room diorama behind
      // glossy MeshPhysicalMaterial reflective glass!
      const rows = Math.max(1, spec.rows ?? 1);
      const cols = Math.max(1, spec.cols ?? 3);
      const cellW = w / cols;
      const cellH = h / rows;

      const frameMat = makeStandardMat(baseColor, { roughness: 0.36, metalness: 0.55 });
      const sillMat = makeStandardMat('#DFD6C7', { roughness: 0.72 });
      const interiorTex = ctx.pbrLib.getInteriorRoomTexture(interiorTheme);

      const interiorMat = new THREE.MeshStandardMaterial({
        map: interiorTex,
        roughness: 0.85,
        metalness: 0.0,
        emissiveMap: interiorTex,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });

      if (spec.emissiveAtDusk !== false) {
        ctx.emissiveMaterials.push({
          material: interiorMat,
          dayColor: 0xffffff,
          duskEmissive: 0xffd79a,
          duskIntensity: 1.45,
          goldenIntensity: 0.55,
        });
      }

      const glassMat = makePhysicalGlassMat('#8EB6CC', 0.34, ctx);

      // Continuous projecting stone sill & overhead sun-breaker canopy (chhajja)
      const mainSill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.08, d + 0.24), sillMat);
      mainSill.position.set(0, -h / 2 - 0.04, 0.08);
      group.add(mainSill);

      const mainLintel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.09, d + 0.32), sillMat);
      mainLintel.position.set(0, h / 2 + 0.045, 0.12);
      group.add(mainLintel);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = -w / 2 + cellW * (c + 0.5);
          const cy = -h / 2 + cellH * (r + 0.5);
          const fw = cellW * 0.9;
          const fh = cellH * 0.9;
          const border = 0.065;

          // Deep recessed dark window reveal box
          const topBar = new THREE.Mesh(new THREE.BoxGeometry(fw, border, d + 0.08), frameMat);
          topBar.position.set(cx, cy + fh / 2 - border / 2, 0.02);
          const botBar = new THREE.Mesh(new THREE.BoxGeometry(fw, border, d + 0.08), frameMat);
          botBar.position.set(cx, cy - fh / 2 + border / 2, 0.02);
          const leftBar = new THREE.Mesh(new THREE.BoxGeometry(border, fh, d + 0.08), frameMat);
          leftBar.position.set(cx - fw / 2 + border / 2, cy, 0.02);
          const rightBar = new THREE.Mesh(new THREE.BoxGeometry(border, fh, d + 0.08), frameMat);
          rightBar.position.set(cx + fw / 2 - border / 2, cy, 0.02);
          // Slim center mullion cross-bar
          const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.035, fh - border * 2, d * 0.5), frameMat);
          mullion.position.set(cx, cy, 0.03);
          group.add(topBar, botBar, leftBar, rightBar, mullion);

          // Warm lit interior room plane recessed inside frame
          const interiorPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(fw - border * 1.8, fh - border * 1.8),
            interiorMat
          );
          interiorPlane.position.set(cx, cy, -0.01);
          interiorPlane.userData.noShadowCast = true;
          group.add(interiorPlane);

          // Glossy reflective glass pane sitting flush in front of interior
          const glassPane = new THREE.Mesh(
            new THREE.PlaneGeometry(fw - border * 1.8, fh - border * 1.8),
            glassMat
          );
          glassPane.position.set(cx, cy, 0.045);
          glassPane.renderOrder = 2;
          glassPane.userData.noShadowCast = true;
          group.add(glassPane);
        }
      }
      break;
    }

    case 'door_entrance': {
      // Frameless tempered glass double storefront entrance with brushed stainless pull handles,
      // recessed backlit interior foyer, transom header, granite entry steps & steel side handrails.
      const surroundMat = makeStandardMat(baseColor, { roughness: 0.42, metalness: 0.35 });
      const steelMat = makeStandardMat('#D8DFE8', { roughness: 0.2, metalness: 0.88 });

      // Portal architrave surround (top + left + right)
      const jambW = 0.16;
      const topHeader = new THREE.Mesh(new THREE.BoxGeometry(w + jambW * 2, 0.22, d + 0.12), surroundMat);
      topHeader.position.set(0, h + 0.11, 0.04);
      const leftJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, h, d + 0.12), surroundMat);
      leftJamb.position.set(-w / 2 - jambW / 2, h / 2, 0.04);
      const rightJamb = new THREE.Mesh(new THREE.BoxGeometry(jambW, h, d + 0.12), surroundMat);
      rightJamb.position.set(w / 2 + jambW / 2, h / 2, 0.04);
      group.add(topHeader, leftJamb, rightJamb);

      // Lit interior foyer backing behind double glass doors
      const interiorTex = ctx.pbrLib.getInteriorRoomTexture(interiorTheme);
      const foyerMat = new THREE.MeshStandardMaterial({
        map: interiorTex,
        roughness: 0.82,
        emissiveMap: interiorTex,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      if (spec.emissiveAtDusk !== false) {
        ctx.emissiveMaterials.push({
          material: foyerMat,
          dayColor: 0xffffff,
          duskEmissive: 0xffd592,
          duskIntensity: 1.65,
          goldenIntensity: 0.72,
        });
      }
      const foyer = new THREE.Mesh(new THREE.PlaneGeometry(w, h), foyerMat);
      foyer.position.set(0, h / 2, -0.02);
      foyer.userData.noShadowCast = true;
      group.add(foyer);

      // Reflective double glass door leaves + brushed stainless steel center seam & vertical pull handles
      const doorGlassMat = makePhysicalGlassMat('#9EC3D6', 0.32, ctx);
      const glassPanel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.06, h - 0.06), doorGlassMat);
      glassPanel.position.set(0, h / 2, 0.05);
      glassPanel.renderOrder = 2;
      glassPanel.userData.noShadowCast = true;
      group.add(glassPanel);

      // Transom rail + center vertical split
      const transom = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.06), steelMat);
      transom.position.set(0, h * 0.78, 0.06);
      const centerSplit = new THREE.Mesh(new THREE.BoxGeometry(0.03, h * 0.78, 0.06), steelMat);
      centerSplit.position.set(0, h * 0.39, 0.06);
      group.add(transom, centerSplit);

      // Pair of brushed steel tubular door pull handles
      for (const side of [-0.11, 0.11]) {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 10), steelMat);
        handle.position.set(side, h * 0.44, 0.11);
        group.add(handle);
      }

      // Stepped granite threshold + welcome mat
      const stepMat = makeStandardMat('#A6998A', { roughness: 0.72 });
      const step = new THREE.Mesh(new THREE.BoxGeometry(w + 0.56, 0.14, 0.62), stepMat);
      step.position.set(0, 0.07, 0.3);
      const matMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.72, 0.025, 0.38),
        makeStandardMat('#2E343D', { roughness: 0.95 })
      );
      matMesh.position.set(0, 0.15, 0.32);
      group.add(step, matMesh);
      break;
    }

    case 'jharokha': {
      // Carved sandstone Indian oriel balcony with stepped corbels, miniature balustrade,
      // arched window alcove with warm dusk lantern glow, and curved bangaldar chhatri roof.
      const stoneMaps = ctx.pbrLib.getArchitecturalMaps('sandstone', baseColor, 1, 1);
      const stoneMat = makeStandardMat('#FFFFFF', {
        map: stoneMaps.map,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.045,
        roughness: 0.75,
        vertexColors: true,
      });
      const accentMat = makeStandardMat(accentColor, { roughness: 0.66 });

      // Stepped carved sandstone corbel brackets underneath
      for (let i = 0; i < 3; i++) {
        const cx = (i - 1) * (w * 0.34);
        const corb1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, d * 0.85), accentMat);
        corb1.position.set(cx, -h / 2 - 0.07, 0);
        const corb2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, d * 0.52), accentMat);
        corb2.position.set(cx, -h / 2 - 0.19, -d * 0.14);
        group.add(corb1, corb2);
      }

      // Balcony floor slab & carved lower balustrade apron
      const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.1, d + 0.08), accentMat);
      baseSlab.position.y = -h / 2 + 0.03;
      const apron = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w, h * 0.34, d), 0.82, 1.03),
        stoneMat
      );
      apron.position.y = -h / 2 + 0.08 + h * 0.17;
      group.add(baseSlab, apron);

      // Warm glowing interior jharokha chamber
      const glowMat = makeStandardMat('#425366', { roughness: 0.3 });
      if (spec.emissiveAtDusk !== false) {
        ctx.emissiveMaterials.push({
          material: glowMat,
          dayColor: 0x425366,
          duskEmissive: 0xffb347,
          duskIntensity: 1.75,
          goldenIntensity: 0.7,
        });
      }
      const chamber = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, h * 0.54, d * 0.76), glowMat);
      chamber.position.y = h * 0.12;
      group.add(chamber);

      // 4 slender miniature sandstone colonnettes framing the balcony
      for (const px of [-w * 0.44, -w * 0.16, w * 0.16, w * 0.44]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, h * 0.58, 10), stoneMat);
        col.position.set(px, h * 0.12, d * 0.42);
        group.add(col);
      }

      // Curved pyramidal sandstone bangaldar canopy roof + tiny brass finial
      const canopy = new THREE.Mesh(
        bakeVerticalAO(new THREE.ConeGeometry(w * 0.78, 0.44, 4), 0.84, 1.06),
        accentMat
      );
      canopy.rotation.y = Math.PI / 4;
      canopy.scale.set(1, 1, d / Math.max(w, 0.5) + 0.35);
      canopy.position.y = h / 2 + 0.18;
      group.add(canopy);
      break;
    }

    case 'signboard':
    case 'banner': {
      // Fabricated 3D architectural shopfront fascia box with anodized aluminum trim,
      // steel mounting standoffs, backlit acrylic Devanagari/English face, and overhead gooseneck spotlights!
      const frameMat = makeStandardMat('#232730', { roughness: 0.34, metalness: 0.68 });
      const brassTrim = makeStandardMat(accentColor, { roughness: 0.32, metalness: 0.62 });

      const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.14, d), frameMat);
      group.add(backing);

      // Subtle bevelled metallic perimeter frame bars
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.045, d + 0.04), brassTrim);
      topTrim.position.y = h / 2 + 0.06;
      const botTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.045, d + 0.04), brassTrim);
      botTrim.position.y = -h / 2 - 0.06;
      group.add(topTrim, botTrim);

      const signTex = createSignboardTexture(
        spec.text || spec.label || 'MapSaarthi',
        spec.subtext,
        baseColor,
        accentColor,
        ctx.canvasTextureSize,
        ctx.maxAnisotropy
      );
      const faceMat = new THREE.MeshStandardMaterial({
        map: signTex,
        roughness: 0.26,
        metalness: 0.08,
        emissiveMap: signTex,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });

      if (spec.emissiveAtDusk !== false) {
        ctx.emissiveMaterials.push({
          material: faceMat,
          dayColor: 0xffffff,
          duskEmissive: 0xfff0d4,
          duskIntensity: 1.35,
          goldenIntensity: 0.42,
        });
      }

      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
      face.position.z = d / 2 + 0.015;
      group.add(face);

      // Overhead architectural gooseneck spotlight fixtures illuminating the signboard
      const spotCount = Math.max(2, Math.min(4, Math.round(w / 1.8)));
      const bulbMat = makeStandardMat('#FFF3D1', { roughness: 0.2 });
      ctx.emissiveMaterials.push({
        material: bulbMat,
        dayColor: 0xfff3d1,
        duskEmissive: 0xffd280,
        duskIntensity: 2.2,
        goldenIntensity: 0.65,
      });
      for (let i = 0; i < spotCount; i++) {
        const sx = -w * 0.36 + (i / Math.max(1, spotCount - 1)) * (w * 0.72);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.42), frameMat);
        arm.position.set(sx, h / 2 + 0.14, d / 2 + 0.18);
        const hood = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.13, 12), frameMat);
        hood.position.set(sx, h / 2 + 0.08, d / 2 + 0.38);
        hood.rotation.x = 0.35;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), bulbMat);
        bulb.position.set(sx, h / 2 + 0.04, d / 2 + 0.38);
        group.add(arm, hood, bulb);
      }
      break;
    }

    case 'awning': {
      // Sculpted curved architectural fabric awning with alternating canvas panels,
      // hanging scalloped valance edge, and powder-coated iron side support brackets.
      const stripes = Math.max(7, Math.round(w * 2));
      const stripeW = w / stripes;
      const curveShape = new THREE.Shape();
      curveShape.moveTo(0, 0.34);
      curveShape.quadraticCurveTo(d * 0.58, 0.32, d, 0.0);
      curveShape.lineTo(d, -0.18); // vertical front valance flap
      curveShape.lineTo(d - 0.05, -0.18);
      curveShape.lineTo(d - 0.05, -0.02);
      curveShape.quadraticCurveTo(d * 0.55, 0.24, 0, 0.26);
      curveShape.closePath();

      const stripGeo = new THREE.ExtrudeGeometry(curveShape, {
        depth: stripeW - 0.008,
        bevelEnabled: false,
        curveSegments: 8,
      });
      // Rotate so curve projects along +Z and extrudes along X
      stripGeo.rotateY(Math.PI / 2);

      const matA = makeStandardMat(baseColor, { roughness: 0.84 });
      const matB = makeStandardMat(accentColor, { roughness: 0.84 });

      for (let i = 0; i < stripes; i++) {
        const strip = new THREE.Mesh(stripGeo, i % 2 === 0 ? matA : matB);
        strip.position.set(-w / 2 + i * stripeW, -0.08, -d / 2);
        group.add(strip);
      }

      // Iron support arms on left and right ends
      const ironMat = makeStandardMat('#2A303B', { roughness: 0.45, metalness: 0.7 });
      for (const sx of [-w / 2 + 0.08, w / 2 - 0.08]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, d * 0.95, 8), ironMat);
        strut.rotation.x = Math.PI / 2 + 0.36;
        strut.position.set(sx, -0.12, 0);
        group.add(strut);
      }
      break;
    }

    case 'outdoor_seating': {
      // High-poly bistro patio table with marble/teak bevelled top, ceramic chai cups,
      // curved café chairs with backrests, and an 8-ribbed octagonal patio parasol with wind vent!
      const woodMaps = ctx.pbrLib.getArchitecturalMaps('wood', accentColor, 1, 1);
      const woodMat = makeStandardMat('#FFFFFF', {
        map: woodMaps.map,
        bumpMap: woodMaps.bumpMap,
        bumpScale: 0.02,
        roughness: 0.52,
      });
      const ironMat = makeStandardMat('#262B35', { roughness: 0.4, metalness: 0.72 });
      const fabricMat = makeStandardMat(baseColor, { roughness: 0.82, vertexColors: true });

      // Heavy cast-iron parasol base + tall timber pole
      const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 16), ironMat);
      baseFoot.position.y = 0.04;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 2.25, 12), woodMat);
      pole.position.y = 1.12;
      group.add(baseFoot, pole);

      // Round bistro table with bevelled rim & two kulhad chai cups on top
      const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.49, 0.07, 24), woodMat);
      tableTop.position.y = 0.76;
      group.add(tableTop);

      const cupMat = makeStandardMat('#B85C38', { roughness: 0.75 });
      for (const [cx, cz] of [[-0.2, 0.12], [0.18, -0.14]]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.032, 0.08, 10), cupMat);
        cup.position.set(cx, 0.83, cz);
        group.add(cup);
      }

      // 8-ribbed octagonal parasol canopy + top wind-vent cap + finial
      const canopy = new THREE.Mesh(
        bakeVerticalAO(new THREE.ConeGeometry(1.18, 0.44, 8), 0.84, 1.06),
        fabricMat
      );
      canopy.position.y = 2.08;
      const ventCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.14, 8), fabricMat);
      ventCap.position.y = 2.3;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), woodMat);
      finial.position.y = 2.4;
      group.add(canopy, ventCap, finial);

      // 2 realistic bistro chairs with curved backrests & 4 slender legs
      const cushionMat = makeStandardMat('#F4EBDC', { roughness: 0.85 });
      for (const side of [-0.74, 0.74]) {
        const chair = new THREE.Group();
        chair.position.set(side, 0, 0.06);
        chair.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

        const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.21, 0.05, 16), woodMat);
        seat.position.y = 0.46;
        const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), cushionMat);
        cushion.position.y = 0.5;
        chair.add(seat, cushion);

        for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.46, 8), ironMat);
          leg.position.set(lx, 0.23, lz);
          chair.add(leg);
        }
        // Backrest posts + curved rail
        for (const bx of [-0.14, 0.14]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 8), ironMat);
          post.position.set(bx, 0.67, -0.16);
          chair.add(post);
        }
        const backRail = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.04), woodMat);
        backRail.position.set(0, 0.82, -0.17);
        chair.add(backRail);

        group.add(chair);
      }
      addContactShadow(group, ctx.contactShadowTexture, 2.05, 2.05);
      break;
    }

    case 'counter_kiosk': {
      // Artisanal Indian outdoor chai / bakery kiosk with tiled wooden front apron,
      // polished granite counter slab, brass samovar urn, lit glass pastry showcase, & hanging menu awning.
      const woodMaps = ctx.pbrLib.getArchitecturalMaps('wood', baseColor, 2, 1);
      const bodyMat = makeStandardMat('#FFFFFF', {
        map: woodMaps.map,
        bumpMap: woodMaps.bumpMap,
        bumpScale: 0.03,
        roughness: 0.64,
        vertexColors: true,
      });
      const counter = new THREE.Mesh(
        bakeVerticalAO(new THREE.BoxGeometry(w, h * 0.78, d), 0.78, 1.03),
        bodyMat
      );
      counter.position.y = (h * 0.78) / 2;
      group.add(counter);

      // Polished granite counter top
      const graniteTop = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.16, 0.09, d + 0.2),
        new THREE.MeshPhysicalMaterial({
          color: '#EAE3D5',
          roughness: 0.22,
          metalness: 0.05,
          clearcoat: 0.6,
        })
      );
      graniteTop.position.y = h * 0.78 + 0.045;
      group.add(graniteTop);

      // LatheGeometry gleaming brass chai samovar urn
      const brassMat = new THREE.MeshPhysicalMaterial({
        color: '#E5AA38',
        roughness: 0.22,
        metalness: 0.88,
        clearcoat: 0.5,
      });
      const urnPts = [
        new THREE.Vector2(0.14, 0),
        new THREE.Vector2(0.1, 0.08),
        new THREE.Vector2(0.2, 0.22),
        new THREE.Vector2(0.18, 0.38),
        new THREE.Vector2(0.12, 0.44),
        new THREE.Vector2(0.03, 0.52),
      ];
      const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 18), brassMat);
      urn.position.set(-w * 0.28, h * 0.78 + 0.09, 0);
      group.add(urn);

      // Glass pastry display case with warm interior shelf light & golden baked snacks
      const glassMat = makePhysicalGlassMat('#CFE5EE', 0.35, ctx);
      const caseFrameMat = makeStandardMat('#2A2624', { roughness: 0.4, metalness: 0.6 });
      const showcase = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, 0.44, d * 0.64), glassMat);
      showcase.position.set(w * 0.2, h * 0.78 + 0.31, 0);
      showcase.renderOrder = 2;
      group.add(showcase);

      const caseTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, 0.03, d * 0.66), caseFrameMat);
      caseTop.position.set(w * 0.2, h * 0.78 + 0.53, 0);
      group.add(caseTop);

      const snackMat = makeStandardMat('#D98B38', { roughness: 0.72 });
      for (let i = 0; i < 3; i++) {
        const bun = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), snackMat);
        bun.scale.set(1.2, 0.75, 1);
        bun.position.set(w * 0.08 + i * 0.14, h * 0.78 + 0.16, 0);
        group.add(bun);
      }

      addContactShadow(group, ctx.contactShadowTexture, w * 1.25, d * 1.35);
      break;
    }

    case 'tree': {
      // Photorealistic high-poly organic tree: flared root buttresses, tapered organic trunk,
      // forked primary & secondary limbs, and a lush InstancedMesh canopy of 80-140 individually
      // sun-tinted foliage clusters (sunlit olive crown -> deep shaded forest interior)!
      const barkMaps = ctx.pbrLib.getArchitecturalMaps('wood', baseColor, 1, 2);
      const barkMat = makeStandardMat('#FFFFFF', {
        map: barkMaps.map,
        bumpMap: barkMaps.bumpMap,
        bumpScale: 0.05,
        roughness: 0.92,
        vertexColors: true,
      });

      const trunkH = h * 0.44;
      // Flared trunk base
      const trunk = new THREE.Mesh(
        bakeVerticalAO(new THREE.CylinderGeometry(0.11, 0.22, trunkH, 12), 0.7, 1.0),
        barkMat
      );
      trunk.position.y = trunkH / 2;
      group.add(trunk);

      // 4 spreading secondary limbs reaching into the crown
      const branchTips: Array<[number, number, number]> = [];
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + 0.4;
        const bLen = h * 0.28;
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.09, bLen, 8), barkMat);
        const tilt = 0.52;
        branch.position.set(
          Math.cos(ang) * bLen * 0.28,
          trunkH * 0.88 + bLen * 0.36,
          Math.sin(ang) * bLen * 0.28
        );
        branch.rotation.z = -Math.cos(ang) * tilt;
        branch.rotation.x = Math.sin(ang) * tilt;
        group.add(branch);
        branchTips.push([
          Math.cos(ang) * bLen * 0.56,
          trunkH + bLen * 0.65,
          Math.sin(ang) * bLen * 0.56,
        ]);
      }

      // InstancedMesh dense natural leaf clusters with realistic sunlight gradient
      const clusterCount = ctx.tier === 'HIGH' ? 120 : ctx.tier === 'MID' ? 84 : 44;
      const leafGeo = new THREE.DodecahedronGeometry(0.28, 1);
      const leafMat = new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        roughness: 0.78,
        metalness: 0.02,
      });
      const inst = new THREE.InstancedMesh(leafGeo, leafMat, clusterCount);

      const baseCol = new THREE.Color(accentColor);
      const sunCol = baseCol.clone().lerp(new THREE.Color('#97C45A'), 0.42);
      const shadeCol = baseCol.clone().multiplyScalar(0.55);
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();

      const crownCenterY = trunkH + h * 0.32;
      const crownRadiusX = Math.max(1.05, w * 0.85);
      const crownRadiusY = Math.max(0.82, h * 0.28);

      for (let i = 0; i < clusterCount; i++) {
        // Golden-angle Fibonacci distribution across organic multi-lobed canopy
        const t = i / clusterCount;
        const phi = Math.acos(1 - 2 * t);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const shell = 0.45 + 0.55 * Math.pow((i * 17 % 100) / 100, 0.5);

        const lobe = branchTips[i % branchTips.length];
        const lx = Math.sin(phi) * Math.cos(theta) * crownRadiusX * shell + lobe[0] * 0.32;
        const ly = Math.cos(phi) * crownRadiusY * shell + crownCenterY;
        const lz = Math.sin(phi) * Math.sin(theta) * crownRadiusX * shell + lobe[2] * 0.32;

        dummy.position.set(lx, Math.max(trunkH * 0.75, ly), lz);
        const s = 0.65 + ((i * 29) % 100) / 150;
        dummy.scale.set(s * 1.15, s * 0.88, s * 1.1);
        dummy.rotation.set(i * 0.7, i * 1.1, i * 0.5);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        // Sunlit top/outer leaves vs shaded inner/lower leaves
        const sunMix = THREE.MathUtils.clamp((ly - (crownCenterY - crownRadiusY)) / (crownRadiusY * 2), 0, 1);
        tmpColor.copy(shadeCol).lerp(baseCol, Math.min(1, sunMix * 1.2)).lerp(sunCol, Math.max(0, sunMix - 0.5) * 1.4);
        inst.setColorAt(i, tmpColor);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      group.add(inst);

      addContactShadow(group, ctx.contactShadowTexture, crownRadiusX * 2.2, crownRadiusX * 2.2);
      break;
    }

    case 'palm_tree': {
      // Realistic ringed curved Indian coconut/royal palm with arched segmented fronds & coconuts
      const trunkMat = makeStandardMat(baseColor, { roughness: 0.88 });
      const segCount = 9;
      const segH = (h * 0.78) / segCount;
      let topX = 0;
      let topY = 0;
      for (let i = 0; i < segCount; i++) {
        const rBot = 0.17 - i * 0.008;
        const rTop = 0.145 - i * 0.008;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.04, 12), trunkMat);
        topX = Math.sin(i * 0.22) * 0.24;
        topY = segH * (i + 0.5);
        seg.position.set(topX, topY, 0);
        seg.rotation.z = -0.04 * i;
        group.add(seg);
      }

      const crownY = h * 0.78;
      // Coconut cluster beneath crownshaft
      const nutMat = makeStandardMat('#5E4226', { roughness: 0.72 });
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2;
        const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), nutMat);
        nut.position.set(topX + Math.cos(ca) * 0.16, crownY - 0.08, Math.sin(ca) * 0.16);
        group.add(nut);
      }

      // 11 gracefully arched multi-segment palm fronds
      const frondMat = makeStandardMat(accentColor, { roughness: 0.68, side: THREE.DoubleSide });
      const frondCount = isHighDetail ? 11 : 7;
      for (let i = 0; i < frondCount; i++) {
        const angle = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.15;
        const frondGroup = new THREE.Group();
        frondGroup.position.set(topX, crownY + (i % 2) * 0.12, 0);
        frondGroup.rotation.y = angle;

        // 3 cascading segments forming a natural parabolic droop
        const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.34), frondMat);
        s1.position.set(0.32, 0.18, 0);
        s1.rotation.z = 0.38;
        const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.025, 0.3), frondMat);
        s2.position.set(0.88, 0.18, 0);
        s2.rotation.z = -0.26;
        const s3 = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.62, 4), frondMat);
        s3.position.set(1.38, -0.06, 0);
        s3.rotation.z = -Math.PI / 2 - 0.65;
        frondGroup.add(s1, s2, s3);
        group.add(frondGroup);
      }
      addContactShadow(group, ctx.contactShadowTexture, 2.3, 2.3);
      break;
    }

    case 'potted_plant': {
      // Turned LatheGeometry terracotta urn planter + lush multi-leaf ficus/bougainvillea shrub
      const potPts = [
        new THREE.Vector2(0.16, 0),
        new THREE.Vector2(0.22, 0.18),
        new THREE.Vector2(0.26, 0.36),
        new THREE.Vector2(0.28, 0.4),
        new THREE.Vector2(0.24, 0.42),
      ];
      const pot = new THREE.Mesh(
        bakeVerticalAO(new THREE.LatheGeometry(potPts, 16), 0.78, 1.04),
        makeStandardMat(baseColor, { roughness: 0.78, vertexColors: true })
      );
      group.add(pot);

      const soil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14),
        makeStandardMat('#3D2B1F', { roughness: 0.95 })
      );
      soil.position.y = 0.38;
      group.add(soil);

      const leafCol = new THREE.Color(accentColor);
      const leafLight = leafCol.clone().lerp(new THREE.Color('#B8D86A'), 0.32);
      const offsets: Array<[number, number, number, number]> = [
        [0, 0.62, 0, 0.24],
        [-0.16, 0.56, 0.12, 0.17],
        [0.16, 0.58, -0.1, 0.18],
        [0.08, 0.74, 0.12, 0.16],
        [-0.1, 0.72, -0.14, 0.15],
      ];
      offsets.forEach(([ox, oy, oz, r], idx) => {
        const puff = new THREE.Mesh(
          bakeVerticalAO(new THREE.DodecahedronGeometry(r, 1), 0.8, 1.08),
          makeStandardMat(idx % 2 === 0 ? accentColor : `#${leafLight.getHexString()}`, {
            roughness: 0.74,
            vertexColors: true,
          })
        );
        puff.position.set(ox, oy, oz);
        group.add(puff);
      });
      addContactShadow(group, ctx.contactShadowTexture, 0.88, 0.88);
      break;
    }

    case 'pool': {
      // Recessed travertine-coped courtyard plunge pool with submerged turquoise ceramic mosaic
      // floor, chrome entry ladder, and shimmering translucent MeshPhysicalMaterial water!
      const stoneMaps = ctx.pbrLib.getPaverMaps(accentColor, 4, 2);
      const copingMat = makeStandardMat('#FFFFFF', {
        map: stoneMaps.map,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.03,
        roughness: 0.66,
        vertexColors: true,
      });

      // 4 perimeter stone coping curbs forming a genuinely recessed pool basin
      const curbW = 0.26;
      const borders: Array<[number, number, number, number]> = [
        [w + curbW * 2, curbW, 0, d / 2 + curbW / 2],
        [w + curbW * 2, curbW, 0, -d / 2 - curbW / 2],
        [curbW, d, -w / 2 - curbW / 2, 0],
        [curbW, d, w / 2 + curbW / 2, 0],
      ];
      borders.forEach(([bw, bd, bx, bz]) => {
        const curb = new THREE.Mesh(bakeVerticalAO(new THREE.BoxGeometry(bw, h + 0.08, bd), 0.82, 1.04), copingMat);
        curb.position.set(bx, (h + 0.08) / 2, bz);
        group.add(curb);
      });

      // Submerged glowing mosaic tile floor
      const mosaicTex = ctx.pbrLib.getPoolTileTexture();
      const floorMat = new THREE.MeshStandardMaterial({
        map: mosaicTex,
        roughness: 0.35,
        emissiveMap: mosaicTex,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      });
      if (spec.emissiveAtDusk !== false) {
        ctx.emissiveMaterials.push({
          material: floorMat,
          dayColor: 0xffffff,
          duskEmissive: 0x20c8de,
          duskIntensity: 1.05,
          goldenIntensity: 0.35,
        });
      }
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0.03;
      group.add(floor);

      // Shimmering glossy translucent water plane
      const waterMat = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        roughness: 0.06,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        ior: 1.33,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      });
      const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 12, 8), waterMat);
      water.rotation.x = -Math.PI / 2;
      water.position.y = h + 0.02;
      water.renderOrder = 2;
      water.userData.noShadowCast = true;
      group.add(water);
      ctx.waterMeshes.push(water);

      // Stainless steel pool handrail ladder
      const chromeMat = makeStandardMat('#E2E8F0', { roughness: 0.18, metalness: 0.92 });
      for (const lz of [-0.22, 0.22]) {
        const rail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.022, 8, 16, Math.PI), chromeMat);
        rail.position.set(w / 2 + 0.02, h + 0.14, lz);
        group.add(rail);
      }
      break;
    }

    case 'fountain': {
      // Sculpted LatheGeometry 2-tier carved lotus stone fountain with shimmering turquoise water bowls
      const stoneMaps = ctx.pbrLib.getArchitecturalMaps('sandstone', baseColor, 2, 1);
      const stoneMat = makeStandardMat('#FFFFFF', {
        map: stoneMaps.map,
        bumpMap: stoneMaps.bumpMap,
        bumpScale: 0.04,
        roughness: 0.72,
      });

      const r = w * 0.5;
      const basinPts = [
        new THREE.Vector2(r * 0.92, 0),
        new THREE.Vector2(r, 0.14),
        new THREE.Vector2(r * 1.06, 0.34),
        new THREE.Vector2(r * 0.94, 0.34),
        new THREE.Vector2(r * 0.88, 0.1),
        new THREE.Vector2(0.01, 0.1),
      ];
      const basin = new THREE.Mesh(new THREE.LatheGeometry(basinPts, 24), stoneMat);
      group.add(basin);

      const waterMat = new THREE.MeshPhysicalMaterial({
        color: accentColor,
        roughness: 0.08,
        metalness: 0.15,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.72,
      });
      const water = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.91, r * 0.91, 0.06, 22), waterMat);
      water.position.y = 0.27;
      group.add(water);

      // Turned central lotus pedestal & upper bowl
      const stemPts = [
        new THREE.Vector2(0.2, 0.1),
        new THREE.Vector2(0.11, 0.35),
        new THREE.Vector2(0.16, 0.55),
        new THREE.Vector2(0.09, h * 0.65),
        new THREE.Vector2(r * 0.48, h * 0.78),
        new THREE.Vector2(r * 0.42, h * 0.8),
        new THREE.Vector2(0.07, h * 0.72),
        new THREE.Vector2(0.05, h * 0.95),
        new THREE.Vector2(0.01, h),
      ];
      const stem = new THREE.Mesh(new THREE.LatheGeometry(stemPts, 20), stoneMat);
      group.add(stem);

      addContactShadow(group, ctx.contactShadowTexture, w * 1.32, d * 1.32);
      break;
    }

    case 'street_lamp': {
      // Heritage Indian wrought-iron streetlamp: fluted cast-iron base, tapered column,
      // scrolled bracket collar, hexagonal glass lantern with warm glowing core + point light!
      const metalMat = makeStandardMat(baseColor, { roughness: 0.34, metalness: 0.78 });

      const basePts = [
        new THREE.Vector2(0.2, 0),
        new THREE.Vector2(0.18, 0.16),
        new THREE.Vector2(0.12, 0.38),
        new THREE.Vector2(0.08, 0.65),
        new THREE.Vector2(0.048, 2.75),
        new THREE.Vector2(0.09, 2.86),
      ];
      const post = new THREE.Mesh(new THREE.LatheGeometry(basePts, 14), metalMat);
      group.add(post);

      // Glowing warm filament lantern core inside glazed hexagonal frame
      const bulbMat = makeStandardMat('#FFF3D1', { roughness: 0.18 });
      ctx.emissiveMaterials.push({
        material: bulbMat,
        dayColor: 0xfff3d1,
        duskEmissive: 0xffb84d,
        duskIntensity: 2.6,
        goldenIntensity: 0.9,
      });
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.28, 6), bulbMat);
      bulb.position.y = 3.04;
      group.add(bulb);

      const glassCage = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.12, 0.36, 6),
        makePhysicalGlassMat('#FFF4D6', 0.34, ctx)
      );
      glassCage.position.y = 3.04;
      glassCage.renderOrder = 2;
      group.add(glassCage);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 6), metalMat);
      cap.position.y = 3.32;
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), metalMat);
      finial.position.y = 3.45;
      group.add(cap, finial);

      ctx.warmPointLightPositions.push({
        pos: [spec.position[0], spec.position[1] + 2.9, spec.position[2]],
        color: 0xffb454,
        intensity: 2.6,
        distance: 6.5,
      });

      addContactShadow(group, ctx.contactShadowTexture, 0.9, 0.9);
      break;
    }

    case 'diya_row': {
      const count = Math.max(5, Math.min(12, Math.round(w * 1.5)));
      const clayMat = makeStandardMat('#A44A28', { roughness: 0.82 });
      const flameMat = makeStandardMat('#FFD366', { roughness: 0.15 });
      ctx.emissiveMaterials.push({
        material: flameMat,
        dayColor: 0xffd366,
        duskEmissive: 0xff8c1a,
        duskIntensity: 2.8,
        goldenIntensity: 1.1,
      });

      for (let i = 0; i < count; i++) {
        const x = -w / 2 + (i / (count - 1)) * w;
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.055, 10), clayMat);
        cup.position.set(x, 0.03, 0);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 8), flameMat);
        flame.position.set(x, 0.1, 0);
        group.add(cup, flame);
      }
      break;
    }

    case 'boundary_wall': {
      // Textured compound wall with sandstone pilasters, wrought-iron top railing grille, & stone coping
      const wallMaps = ctx.pbrLib.getArchitecturalMaps(wallFinish, baseColor, 3, 1);
      const wallMat = makeStandardMat('#FFFFFF', {
        map: wallMaps.map,
        bumpMap: wallMaps.bumpMap,
        bumpScale: 0.04,
        roughness: 0.82,
        vertexColors: true,
      });
      const wall = new THREE.Mesh(bakeVerticalAO(new THREE.BoxGeometry(w, h, d), 0.78, 1.03), wallMat);
      wall.position.y = h / 2;
      group.add(wall);

      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.1, 0.11, d + 0.12),
        makeStandardMat(accentColor, { roughness: 0.65 })
      );
      coping.position.y = h + 0.055;
      group.add(coping);

      // Corner stone pillars
      for (const px of [-w / 2, w / 2]) {
        const pillar = new THREE.Mesh(
          bakeVerticalAO(new THREE.BoxGeometry(d + 0.18, h + 0.28, d + 0.18), 0.8, 1.04),
          wallMat
        );
        pillar.position.set(px, (h + 0.28) / 2, 0);
        group.add(pillar);
      }

      // Slim wrought-iron security railing along top
      const ironMat = makeStandardMat('#242933', { roughness: 0.4, metalness: 0.75 });
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.03, 0.03), ironMat);
      topBar.position.y = h + 0.34;
      group.add(topBar);
      const pickets = Math.max(4, Math.round(w * 3.5));
      for (let i = 1; i < pickets; i++) {
        const rx = -w / 2 + (i / pickets) * w;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.02), ironMat);
        bar.position.set(rx, h + 0.22, 0);
        group.add(bar);
      }
      addContactShadow(group, ctx.contactShadowTexture, w * 1.1, d * 2.4);
      break;
    }

    case 'car': {
      // High-poly sculpted aerodynamic Indian sedan/hatchback with clearcoat paint,
      // tinted windshield/cabin glass, 4 alloy-rimmed tires, chrome grille, LED headlights & taillights!
      const paintMat = makeCarPaintMat(baseColor);
      const glassMat = new THREE.MeshPhysicalMaterial({
        color: '#1E2C3E',
        roughness: 0.08,
        metalness: 0.25,
        clearcoat: 1.0,
      });
      const chromeMat = makeStandardMat('#DCE2EC', { roughness: 0.18, metalness: 0.92 });
      const headlightMat = makeStandardMat('#FFFBE6', { roughness: 0.15 });
      const taillightMat = makeStandardMat('#C92A2A', { roughness: 0.2 });

      ctx.emissiveMaterials.push(
        { material: headlightMat, dayColor: 0xfffbe6, duskEmissive: 0xfff0b8, duskIntensity: 2.0, goldenIntensity: 0.6 },
        { material: taillightMat, dayColor: 0xc92a2a, duskEmissive: 0xff2b2b, duskIntensity: 1.8, goldenIntensity: 0.5 }
      );

      const bodyGeo = buildCarChassisGeometry(2.35, 1.08);
      // Rotate so front (+X of shape) faces +Z
      bodyGeo.rotateY(-Math.PI / 2);
      const body = new THREE.Mesh(bodyGeo, paintMat);
      body.position.y = 0.55;
      group.add(body);

      // Tinted curved greenhouse glass wrap (windshield + side windows + rear glass)
      const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.34, 1.06), glassMat);
      cabinGlass.position.set(0, 0.77, -0.06);
      group.add(cabinGlass);

      // Chrome grille & LED lamps
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.05), chromeMat);
      grille.position.set(0, 0.38, 1.2);
      group.add(grille);

      for (const sx of [-0.42, 0.42]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.05), headlightMat);
        hl.position.set(sx, 0.44, 1.19);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.05), taillightMat);
        tl.position.set(sx, 0.48, -1.19);
        // Wing mirrors
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), paintMat);
        mirror.position.set(sx * 1.48, 0.68, 0.32);
        group.add(hl, tl, mirror);
      }

      // 4 alloy wheels
      for (const wx of [-0.57, 0.57]) {
        for (const wz of [-0.68, 0.68]) {
          const wheel = buildRealisticWheel(0.21, 0.15);
          wheel.position.set(wx, 0.21, wz);
          group.add(wheel);
        }
      }
      addContactShadow(group, ctx.contactShadowTexture, 1.75, 2.85);
      break;
    }

    case 'auto_rickshaw': {
      // Sculpted iconic Indian green-and-yellow 3-wheel auto-rickshaw with curved apron,
      // windshield frame, ribbed yellow soft-top roof, passenger seat, round headlamp & 3 wheels!
      const greenPaint = makeCarPaintMat(baseColor);
      const canopyMat = makeStandardMat(accentColor, { roughness: 0.62 });
      const seatMat = makeStandardMat('#3B2820', { roughness: 0.85 });
      const glassMat = makePhysicalGlassMat('#87B0C9', 0.42, ctx);

      // Lower sculpted tub
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.46, 1.56), greenPaint);
      lower.position.y = 0.42;
      group.add(lower);

      // Curved front nose apron
      const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.62, 16, 1, false, -Math.PI / 2, Math.PI), greenPaint);
      nose.position.set(0, 0.5, 0.62);
      group.add(nose);

      // Windshield frame & clear screen
      const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.06), makeStandardMat('#1F242D', { roughness: 0.4 }));
      wsFrame.position.set(0, 0.96, 0.64);
      wsFrame.rotation.x = -0.18;
      const wsGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.32), glassMat);
      wsGlass.position.set(0, 0.96, 0.68);
      wsGlass.rotation.x = -0.18;
      group.add(wsFrame, wsGlass);

      // Curved soft-top yellow canopy roof + support pillars
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.38, 14, 1, false, 0, Math.PI), canopyMat);
      roof.rotation.z = Math.PI / 2;
      roof.rotation.y = Math.PI / 2;
      roof.scale.set(1, 1, 0.56);
      roof.position.set(0, 1.12, -0.06);
      group.add(roof);

      for (const [px, pz] of [[-0.44, 0.56], [0.44, 0.56], [-0.44, -0.68], [0.44, -0.68]]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), makeStandardMat('#252B36', { roughness: 0.4 }));
        post.position.set(px, 0.88, pz);
        group.add(post);
      }

      // Rear passenger bench & round headlamp
      const bench = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.38), seatMat);
      bench.position.set(0, 0.58, -0.45);
      const lampMat = makeStandardMat('#FFF7D6', { roughness: 0.2 });
      ctx.emissiveMaterials.push({
        material: lampMat,
        dayColor: 0xfff7d6,
        duskEmissive: 0xffe08a,
        duskIntensity: 2.1,
        goldenIntensity: 0.6,
      });
      const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 14), lampMat);
      headlamp.rotation.x = Math.PI / 2;
      headlamp.position.set(0, 0.56, 1.09);
      group.add(bench, headlamp);

      // 3 alloy wheels
      const wheelCoords: Array<[number, number]> = [
        [0, 0.72],
        [-0.48, -0.54],
        [0.48, -0.54],
      ];
      wheelCoords.forEach(([wx, wz]) => {
        const wheel = buildRealisticWheel(0.18, 0.12);
        wheel.position.set(wx, 0.18, wz);
        group.add(wheel);
      });
      addContactShadow(group, ctx.contactShadowTexture, 1.5, 2.15);
      break;
    }

    case 'two_wheeler': {
      // Sculpted Indian gearless scooter (Activa style) with glossy front apron, curved seat,
      // handlebar cowl, headlamp, rear grab rail & twin wheels.
      const paintMat = makeCarPaintMat(baseColor);
      const seatMat = makeStandardMat('#22262E', { roughness: 0.82 });
      const chromeMat = makeStandardMat('#D8DFE8', { roughness: 0.22, metalness: 0.88 });

      // Floorboard + rear side cowl
      const floor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.62), seatMat);
      floor.position.set(0, 0.26, 0.08);
      const rearBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.68), paintMat);
      rearBody.position.set(0, 0.45, -0.24);
      const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.18), paintMat);
      frontShield.position.set(0, 0.54, 0.42);
      frontShield.rotation.x = -0.2;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.62), seatMat);
      seat.position.set(0, 0.66, -0.22);
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.18), paintMat);
      cowl.position.set(0, 0.88, 0.36);
      const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 12, Math.PI), chromeMat);
      grabRail.rotation.x = Math.PI / 2;
      grabRail.position.set(0, 0.68, -0.52);
      group.add(floor, rearBody, frontShield, seat, cowl, grabRail);

      for (const wz of [-0.44, 0.46]) {
        const wheel = buildRealisticWheel(0.17, 0.1);
        wheel.position.set(0, 0.17, wz);
        group.add(wheel);
      }
      addContactShadow(group, ctx.contactShadowTexture, 0.82, 1.55);
      break;
    }

    case 'custom_voxels': {
      const voxels = (spec.voxels ?? []).slice(0, 400);
      if (voxels.length > 0) {
        const voxelGeo = bakeVerticalAO(new THREE.BoxGeometry(0.32, 0.32, 0.32), 0.82, 1.05);
        const voxelMat = new THREE.MeshStandardMaterial({
          roughness: 0.62,
          metalness: 0.12,
          vertexColors: true,
        });
        const inst = new THREE.InstancedMesh(voxelGeo, voxelMat, voxels.length);
        const dummy = new THREE.Object3D();
        const color = new THREE.Color();
        voxels.forEach((v, i) => {
          dummy.position.set(v.pos[0], v.pos[1], v.pos[2]);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
          color.set(v.color || '#E8792B');
          inst.setColorAt(i, color);
        });
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        group.add(inst);
      }
      break;
    }
  }

  enableShadows(group, ctx);
  return group;
}

/**
 * Builds a photorealistic architectural 3D Map Tile cutaway base:
 * - Layered architectural concrete/geological plinth with bevelled trim
 * - Procedural interlocking paver courtyard & footpath
 * - Painted Indian black-and-yellow curb stones + steel bollards + street-name signpost
 * - High-res textured asphalt avenue with thermoplastic zebra crossing & lane dashes
 * - Detailed multi-story neighbouring streetscape buildings (with recessed windows, balconies, parapets, water tanks)
 */
export function buildSiteBase(spec: SceneSpec, ctx: BuildContext): THREE.Group {
  const siteGroup = new THREE.Group();
  siteGroup.name = 'site_base';
  const pw = spec.site.plotWidth;
  const pd = spec.site.plotDepth;

  // 1. Thick layered architectural map-tile cutaway pedestal (dark stone base + warm earth stratum)
  const lowerTrim = new THREE.Mesh(
    bakeVerticalAO(new THREE.BoxGeometry(pw + 0.14, 0.26, pd + 0.14), 0.72, 0.96),
    makeStandardMat('#5E574E', { roughness: 0.88, vertexColors: true })
  );
  lowerTrim.position.y = -0.68;
  siteGroup.add(lowerTrim);

  const slabMaps = ctx.pbrLib.getArchitecturalMaps('concrete', '#A99C8A', 4, 1);
  const slab = new THREE.Mesh(
    bakeVerticalAO(new THREE.BoxGeometry(pw, 0.56, pd), 0.76, 1.02),
    makeStandardMat('#FFFFFF', {
      map: slabMaps.map,
      bumpMap: slabMaps.bumpMap,
      bumpScale: 0.035,
      roughness: 0.88,
      vertexColors: true,
    })
  );
  slab.position.y = -0.28;
  siteGroup.add(slab);

  // 2. Interlocking paved courtyard / property ground
  const groundMaps = ctx.pbrLib.getPaverMaps(spec.style.groundColor, Math.round(pw * 0.6), Math.round(pd * 0.5));
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(pw - 0.1, 0.08, pd - 0.1),
    makeStandardMat('#FFFFFF', {
      map: groundMaps.map,
      bumpMap: groundMaps.bumpMap,
      bumpScale: 0.03,
      roughnessMap: groundMaps.roughnessMap,
      roughness: 0.88,
    })
  );
  ground.position.y = -0.02;
  siteGroup.add(ground);

  if (spec.site.hasFrontRoad) {
    const sidewalkZ = pd / 2 - 3.6;
    const roadZ = pd / 2 - 1.35;

    // Interlocking concrete footpath apron
    const swMaps = ctx.pbrLib.getPaverMaps(spec.style.sidewalkColor, Math.round(pw * 0.7), 2);
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(pw - 0.1, 0.14, 2.25),
      makeStandardMat('#FFFFFF', {
        map: swMaps.map,
        bumpMap: swMaps.bumpMap,
        bumpScale: 0.035,
        roughnessMap: swMaps.roughnessMap,
        roughness: 0.85,
      })
    );
    sidewalk.position.set(0, 0.03, sidewalkZ);
    siteGroup.add(sidewalk);

    // Authentic Indian black-and-yellow painted stone curb blocks along the sidewalk edge!
    const curbCount = Math.floor((pw - 0.4) / 0.8);
    const curbW = (pw - 0.2) / curbCount;
    const curbYel = makeStandardMat('#D9A226', { roughness: 0.72 });
    const curbBlk = makeStandardMat('#2A2E35', { roughness: 0.78 });
    for (let i = 0; i < curbCount; i++) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(curbW - 0.02, 0.15, 0.18), i % 2 === 0 ? curbYel : curbBlk);
      curb.position.set(-pw / 2 + 0.1 + curbW * (i + 0.5), 0.04, sidewalkZ + 1.08);
      siteGroup.add(curb);
    }

    // Photorealistic Indian asphalt street with aggregate grain & tire tracks
    const roadMaps = ctx.pbrLib.getAsphaltRoadMaps(spec.style.roadColor);
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(pw - 0.1, 0.06, 2.55),
      makeStandardMat('#FFFFFF', {
        map: roadMaps.map,
        bumpMap: roadMaps.bumpMap,
        bumpScale: 0.04,
        roughnessMap: roadMaps.roughnessMap,
        roughness: 0.92,
      })
    );
    road.position.set(0, -0.005, roadZ);
    siteGroup.add(road);

    // Crisp thermoplastic center lane dashes + pedestrian zebra crosswalk on left corner
    const paintMat = makeStandardMat('#F2ECDF', {
      roughness: 0.65,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (let x = -pw / 2 + 3.2; x < pw / 2 - 1.0; x += 2.2) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.015, 0.11), paintMat);
      dash.position.set(x, 0.03, roadZ);
      siteGroup.add(dash);
    }
    // Zebra crossing stripes
    for (let s = 0; s < 5; s++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.015, 0.24), paintMat);
      stripe.position.set(-pw / 2 + 1.6, 0.03, roadZ - 0.82 + s * 0.41);
      siteGroup.add(stripe);
    }

    // Street-name green municipal signpost at sidewalk corner
    const postMat = makeStandardMat('#3C4452', { roughness: 0.45, metalness: 0.72 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.05, 10), postMat);
    post.position.set(pw / 2 - 1.35, 1.04, sidewalkZ + 0.8);
    siteGroup.add(post);

    const signLabel = spec.business.address.split(',')[0] || spec.business.city;
    const streetTex = ctx.pbrLib.getStreetSignTexture(signLabel);
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(1.32, 0.34, 0.05),
      makeStandardMat('#FFFFFF', { map: streetTex, roughness: 0.45 })
    );
    signBoard.position.set(pw / 2 - 1.35, 1.92, sidewalkZ + 0.8);
    siteGroup.add(signBoard);
  }

  // 3. Detailed multi-story neighbouring streetscape buildings (muted architectural tones so hero pops!)
  const nbrGlassMat = makePhysicalGlassMat('#4A5D6E', 0.85, ctx);
  const nbrTrimMat = makeStandardMat('#9A9389', { roughness: 0.82 });

  (spec.neighbours ?? []).forEach((nbr) => {
    const [nw, nh, nd] = nbr.size;
    const nbrGroup = new THREE.Group();
    nbrGroup.position.set(nbr.position[0], 0, nbr.position[2]);

    const nMaps = ctx.pbrLib.getArchitecturalMaps('stucco', nbr.color || '#C8C2B8', 2, 2);
    const nWallMat = makeStandardMat('#FFFFFF', {
      map: nMaps.map,
      bumpMap: nMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.9,
      vertexColors: true,
    });

    const body = new THREE.Mesh(bakeVerticalAO(new THREE.BoxGeometry(nw, nh, nd), 0.78, 1.02), nWallMat);
    body.position.y = nh / 2;
    nbrGroup.add(body);

    // Cornice + recessed parapet
    const cap = new THREE.Mesh(new THREE.BoxGeometry(nw + 0.18, 0.14, nd + 0.18), nbrTrimMat);
    cap.position.y = nh + 0.06;
    nbrGroup.add(cap);

    // Recessed window bays & miniature balconies on front facade so neighbours look like real 3D map buildings!
    const floors = nbr.floors ?? Math.max(2, Math.round(nh / 1.7));
    const cols = Math.max(2, Math.floor(nw / 1.2));
    for (let f = 0; f < floors; f++) {
      const fy = 0.95 + f * ((nh - 1.1) / floors);
      // Floor band
      const band = new THREE.Mesh(new THREE.BoxGeometry(nw + 0.08, 0.08, nd + 0.08), nbrTrimMat);
      band.position.y = fy - 0.52;
      nbrGroup.add(band);

      for (let c = 0; c < cols; c++) {
        const fx = -nw / 2 + (nw / cols) * (c + 0.5);
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.08), nbrGlassMat);
        win.position.set(fx, fy, nd / 2 + 0.01);
        const chhajja = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.24), nbrTrimMat);
        chhajja.position.set(fx, fy + 0.4, nd / 2 + 0.1);
        nbrGroup.add(win, chhajja);
      }
    }

    // Small rooftop water tank on neighbouring roof for genuine Indian skyline texture
    if (ctx.tier !== 'LOW') {
      const miniTank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.52, 12),
        makeStandardMat('#3B4148', { roughness: 0.75 })
      );
      miniTank.position.set(0, nh + 0.38, -nd * 0.22);
      nbrGroup.add(miniTank);
    }

    siteGroup.add(nbrGroup);
  });

  enableShadows(siteGroup, ctx);
  return siteGroup;
}

/**
 * Builds the branded MapSaarthi 3D map pin + pulsing ground halo ring above the hero storefront.
 */
export function buildMapPin(
  position: [number, number, number],
  accentHex: string
): { group: THREE.Group; pinBody: THREE.Group; pulseRing: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'storefront_map_pin';
  group.position.set(position[0], position[1], position[2]);
  group.userData.isMapPin = true;

  const pinBody = new THREE.Group();
  const saffron = new THREE.Color(accentHex || '#E8792B');

  const pinMat = new THREE.MeshPhysicalMaterial({
    color: saffron,
    emissive: saffron,
    emissiveIntensity: 0.24,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 24, 18), pinMat);
  head.position.y = 0.66;
  pinBody.add(head);

  const innerDot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.94, 18),
    new THREE.MeshStandardMaterial({ color: '#FCF9F4', roughness: 0.28 })
  );
  innerDot.rotation.x = Math.PI / 2;
  innerDot.position.y = 0.66;
  pinBody.add(innerDot);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.74, 20), pinMat);
  tip.rotation.x = Math.PI;
  tip.position.y = 0.08;
  pinBody.add(tip);

  group.add(pinBody);

  const pulseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.74, 36),
    new THREE.MeshBasicMaterial({
      color: saffron,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  pulseRing.rotation.x = -Math.PI / 2;
  pulseRing.position.y = -position[1] + 0.05;
  group.add(pulseRing);

  group.traverse((c) => {
    c.userData.isMapPin = true;
  });

  return { group, pinBody, pulseRing };
}

/**
 * Builds the architectural placeholder silhouette shown while a scene is
 * loading or being generated from the business owner's description/photos.
 */
export function buildPlaceholderDiorama(plotWidth = 16, plotDepth = 14): THREE.Group {
  const group = new THREE.Group();
  group.name = 'placeholder_silhouettes';

  const plinth = new THREE.Mesh(
    bakeVerticalAO(new THREE.BoxGeometry(plotWidth, 0.7, plotDepth), 0.78, 1.02),
    makeStandardMat('#D4C9B8', { roughness: 0.9, vertexColors: true })
  );
  plinth.position.y = -0.35;
  group.add(plinth);

  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: '#E8DAC6',
    roughness: 0.68,
    metalness: 0.06,
    transparent: true,
    opacity: 0.86,
  });

  const wireMat = new THREE.LineBasicMaterial({
    color: '#E8792B',
    transparent: true,
    opacity: 0.55,
  });

  const blocks: Array<{ pos: [number, number, number]; size: [number, number, number]; hero?: boolean }> = [
    { pos: [0, 2.0, -1.2], size: [7.0, 4.0, 4.8], hero: true },
    { pos: [0, 1.1, 1.75], size: [5.0, 2.2, 1.2], hero: true },
    { pos: [-6.2, 1.9, -1.6], size: [2.8, 3.8, 4.6] },
    { pos: [6.2, 1.7, -1.6], size: [2.8, 3.4, 4.6] },
    { pos: [-3.8, 1.2, 2.3], size: [1.1, 2.4, 1.1] },
    { pos: [3.6, 0.7, 2.5], size: [1.2, 1.4, 1.2] },
  ];

  blocks.forEach((b) => {
    const geo = new THREE.BoxGeometry(b.size[0], b.size[1], b.size[2]);
    const mesh = new THREE.Mesh(geo, silhouetteMat);
    mesh.position.set(b.pos[0], b.pos[1], b.pos[2]);
    group.add(mesh);

    if (b.hero) {
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), wireMat);
      edges.position.copy(mesh.position);
      group.add(edges);
    }
  });

  return group;
}
