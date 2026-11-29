import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { Language } from '../types/ratha';

export interface GovernanceNodeTelemetry {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  metricLabel: string;
  metricValue: string;
}

interface Governance3DCanvasProps {
  language: Language;
  totalCases: number;
  totalLedgerEntries: number;
  ledgerValid: boolean;
  blockedCount: number;
  hitlCount: number;
  autoCount: number;
  lastDecision?: string;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer);
  } catch {
    return false;
  }
}

export function Governance3DCanvas({
  language,
  totalCases,
  totalLedgerEntries,
  ledgerValid,
  blockedCount,
  hitlCount,
  autoCount,
  lastDecision,
}: Governance3DCanvasProps) {
  const isHi = language === 'hi';
  const mountRef = useRef<HTMLDivElement | null>(null);
  const autoRotateRef = useRef<boolean>(true);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const focusViewFnRef = useRef<((target: 'overview' | 'guardrail' | 'queues' | 'ledger') => void) | null>(null);
  const ledgerValidRef = useRef<boolean>(ledgerValid);
  const updateLedgerColorRef = useRef<((valid: boolean) => void) | null>(null);

  const [autoRotate, setAutoRotate] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });
  const [webglError, setWebglError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<GovernanceNodeTelemetry>({
    id: 'overview',
    title: isHi ? '3D कोर इंजन टोपोलॉजी' : '3D Core Engine Topology',
    subtitle: isHi ? 'इंटरैक्टिव वेबजीएल दृश्य' : 'Interactive Multi-Agent Pipeline',
    description: isHi
      ? 'घुमाने के लिए ड्रैग करें, ज़ूम के लिए स्क्रॉल करें, और किसी भी 3D नोड पर क्लिक करके उसका गवर्नेंस कॉन्ट्रैक्ट देखें।'
      : 'Drag to orbit, scroll to zoom, and click any 3D component to inspect its governance contract and live telemetry.',
    accentHex: '#38BDF8',
    metricLabel: isHi ? 'लेजर प्रविष्टियाँ' : 'Chained Ledger Entries',
    metricValue: `${totalLedgerEntries} (${ledgerValid ? 'SHA-256 Valid' : 'Tamper Alert'})`,
  });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    ledgerValidRef.current = ledgerValid;
    updateLedgerColorRef.current?.(ledgerValid);
  }, [ledgerValid]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(
        isHi
          ? 'इस ब्राउज़र में WebGL उपलब्ध नहीं है।'
          : 'WebGL is unavailable in this browser environment.'
      );
      return;
    }

    const gl = renderer.getContext();
    const isSoftware = detectSoftwareGl(gl);
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftware ? 1 : 2));
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 440);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1220);
    scene.fog = new THREE.FogExp2(0x0b1220, 0.022);

    // Subtle procedural studio IBL via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTexture;
    scene.environmentIntensity = 0.55;

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 720) / Math.max(container.clientHeight || 440, 1),
      0.1,
      150
    );
    const defaultCamPos = new THREE.Vector3(0, 6.8, 17.5);
    const defaultTarget = new THREE.Vector3(0.2, 0.2, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 7;
    controls.maxDistance = 30;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.copy(defaultTarget);
    controls.autoRotate = autoRotateRef.current && !reducedMotion;
    controls.autoRotateSpeed = 0.45;

    // Three-point studio lighting
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0f172a, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.8);
    keyLight.position.set(10, 15, 11);
    if (!isSoftware) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 42;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 10;
      keyLight.shadow.camera.bottom = -10;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-12, 7, -10);
    scene.add(rimLight);

    // Architectural base deck & subtle grid
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.82,
      metalness: 0.15,
    });
    const floorMesh = new THREE.Mesh(new THREE.CylinderGeometry(14.5, 15.2, 0.35, 64), floorMat);
    floorMesh.position.y = -2.8;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const grid = new THREE.GridHelper(24, 24, 0x1e293b, 0x152036);
    grid.position.y = -2.61;
    scene.add(grid);

    const interactiveGroups: THREE.Object3D[] = [];
    const animatedRings: Array<{ mesh: THREE.Object3D; speedX: number; speedY: number }> = [];
    const ledgerBlockMaterials: THREE.MeshStandardMaterial[] = [];

    function tagGroup(group: THREE.Group, meta: GovernanceNodeTelemetry) {
      group.userData.nodeMeta = meta;
      group.traverse((child) => {
        child.userData.nodeMeta = meta;
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = !isSoftware;
          child.receiveShadow = !isSoftware;
        }
      });
      scene.add(group);
      interactiveGroups.push(group);
    }

    function createPedestal(x: number, z: number, colorHex: number, radius = 0.9) {
      const base = new THREE.Group();
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.85, radius, 0.22, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 })
      );
      plinth.position.set(x, -2.5, z);
      base.add(plinth);

      const accentRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.86, 0.035, 10, 32),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.45,
          roughness: 0.3,
          metalness: 0.6,
        })
      );
      accentRing.rotation.x = Math.PI / 2;
      accentRing.position.set(x, -2.38, z);
      base.add(accentRing);
      return base;
    }

    // 1. Multi-Channel Intake Gateway (Emerald Octahedron + Collar)
    {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.95, 1),
        new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x065f46,
          emissiveIntensity: 0.35,
          roughness: 0.22,
          metalness: 0.55,
        })
      );
      core.position.set(-8.2, 0.2, 0);
      g.add(core);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(1.3, 0.06, 12, 40),
        new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.3, metalness: 0.7 })
      );
      collar.position.set(-8.2, 0.2, 0);
      collar.rotation.x = Math.PI / 2.4;
      g.add(collar);
      animatedRings.push({ mesh: collar, speedX: 0.004, speedY: 0.01 });

      g.add(createPedestal(-8.2, 0, 0x10b981, 1.05));
      tagGroup(g, {
        id: 'intake',
        title: 'Multi-Channel Intake Gateway',
        subtitle: 'Ingestion Surface · 4 Channels',
        description:
          'Ingests EMAIL_SOC, WEB_PORTAL, API_WEBHOOK, and SLACK_INTERNAL events into the deterministic four-agent governance pipeline.',
        accentHex: '#10B981',
        metricLabel: 'Processed Cases',
        metricValue: `${totalCases} cases ingested`,
      });
    }

    // 2. Agent-01: IntakeNormalizer
    {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.76, 28, 28),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0369a1,
          emissiveIntensity: 0.35,
          roughness: 0.2,
          metalness: 0.65,
        })
      );
      core.position.set(-4.8, 0.85, 0);
      g.add(core);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.08, 0.05, 12, 36),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.25, metalness: 0.75 })
      );
      ring.position.set(-4.8, 0.85, 0);
      ring.rotation.y = Math.PI / 3;
      g.add(ring);
      animatedRings.push({ mesh: ring, speedX: 0.008, speedY: 0.012 });

      g.add(createPedestal(-4.8, 0, 0x38bdf8, 0.88));
      tagGroup(g, {
        id: 'agent-01',
        title: 'Agent-01: IntakeNormalizer',
        subtitle: 'Stage: INGEST_NORMALIZE',
        description:
          'Assigns a unique GOV-* UUID, defaults jurisdiction to IN-DPDP, normalizes whitespace, and seals canonical JSON into the SHA-256 audit ledger.',
        accentHex: '#38BDF8',
        metricLabel: 'Jurisdiction Default',
        metricValue: 'IN-DPDP (UTC Timestamped)',
      });
    }

    // 3. Agent-02: HybridTriageRisk
    {
      const g = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.86, 1),
        new THREE.MeshStandardMaterial({
          color: 0x0ea5e9,
          emissive: 0x075985,
          emissiveIntensity: 0.38,
          roughness: 0.22,
          metalness: 0.68,
        })
      );
      core.position.set(-1.5, 1.35, 0);
      g.add(core);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.22, 0.055, 12, 42),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.75 })
      );
      outerRing.position.set(-1.5, 1.35, 0);
      outerRing.rotation.x = Math.PI / 3;
      g.add(outerRing);
      animatedRings.push({ mesh: outerRing, speedX: -0.007, speedY: 0.014 });

      g.add(createPedestal(-1.5, 0, 0x0ea5e9, 0.92));
      tagGroup(g, {
        id: 'agent-02',
        title: 'Agent-02: HybridTriageRisk',
        subtitle: 'Stage: TRIAGE_SCORE',
        description:
          'Extracts minor indicators (+0.35), breach signals (+0.60), PII/PAN/Aadhaar tokens, and high-risk AI markers (+0.30) from base 0.25 (capped at 1.00).',
        accentHex: '#0EA5E9',
        metricLabel: 'HITL Risk Threshold',
        metricValue: 'risk_score >= 0.75',
      });
    }

    // 4. Agent-03: PolicyGuardrail (OPA / Rego Shield Torus + Hex Core)
    {
      const g = new THREE.Group();
      const torus = new THREE.Mesh(
        new THREE.TorusGeometry(1.22, 0.24, 20, 56),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0x92400e,
          emissiveIntensity: 0.4,
          roughness: 0.2,
          metalness: 0.72,
        })
      );
      torus.position.set(1.85, 0.9, 0);
      g.add(torus);
      animatedRings.push({ mesh: torus, speedX: 0, speedY: 0.009 });

      const innerCore = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 0.28, 6),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xd97706,
          emissiveIntensity: 0.35,
          roughness: 0.3,
          metalness: 0.65,
        })
      );
      innerCore.rotation.x = Math.PI / 2;
      innerCore.position.set(1.85, 0.9, 0);
      g.add(innerCore);

      g.add(createPedestal(1.85, 0, 0xf59e0b, 1.1));
      tagGroup(g, {
        id: 'agent-03',
        title: 'Agent-03: PolicyGuardrail (OPA/Rego)',
        subtitle: 'Stage: POLICY_EVAL',
        description:
          'Deterministic Policy-as-Code evaluator enforcing DPDP Rules 2025, ISO/IEC 42001 Clause 8.2, NIST AI RMF Manage 2.4, and DPDP Section 9(3) Child Profiling Hard Blocks.',
        accentHex: '#F59E0B',
        metricLabel: 'Hard Blocks / HITL',
        metricValue: `${blockedCount} blocked · ${hitlCount} HITL`,
      });
    }

    // 5. Agent-04: DynamicRouter
    {
      const g = new THREE.Group();
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.84, 1.75, 6),
        new THREE.MeshStandardMaterial({
          color: 0x6366f1,
          emissive: 0x3730a3,
          emissiveIntensity: 0.38,
          roughness: 0.24,
          metalness: 0.65,
        })
      );
      cone.position.set(5.1, 0.35, 0);
      g.add(cone);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.02, 0.05, 10, 36),
        new THREE.MeshStandardMaterial({ color: 0xa5b4fc, roughness: 0.3, metalness: 0.7 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(5.1, -0.35, 0);
      g.add(ring);
      animatedRings.push({ mesh: ring, speedX: 0, speedY: -0.01 });

      g.add(createPedestal(5.1, 0, 0x6366f1, 0.92));
      tagGroup(g, {
        id: 'agent-04',
        title: 'Agent-04: DynamicRouter',
        subtitle: 'Stage: ROUTE_DISPATCH',
        description:
          'Takes the strictest statutory SLA across triggered rules (12h / 24h / 48h / 72h), computes exact UTC SLA deadline, and dispatches the routing packet.',
        accentHex: '#6366F1',
        metricLabel: 'Auto-Routed / Escalated',
        metricValue: `${autoCount} auto · ${blockedCount + hitlCount} escalated`,
      });
    }

    // 6. Four SLA-Colored Routing Queue Towers
    const queueConfigs = [
      {
        id: 'queue-child',
        z: -2.4,
        h: 2.5,
        color: 0xef4444,
        hex: '#EF4444',
        title: 'LEGAL-CHILD-SAFETY-ESCALATION (12h)',
        subtitle: 'DPDP Section 9(3) Hard Block Queue',
        desc: 'Hard-blocked minor behavioral tracking or targeted ad proposals routed with mandatory 12-hour legal HITL override.',
        metric: '12h Strict SLA',
      },
      {
        id: 'queue-dpo',
        z: -0.8,
        h: 2.0,
        color: 0xf59e0b,
        hex: '#F59E0B',
        title: 'AI-ETHICS-DPO-BOARD (24h)',
        subtitle: 'ISO/IEC 42001 & High-Risk Breach Queue',
        desc: 'High-risk personal data breaches and AI deployments (risk >= 0.75) compressed to 24h SLA for DPO & AI Impact Assessment.',
        metric: '24h Compressed SLA',
      },
      {
        id: 'queue-privacy',
        z: 0.8,
        h: 1.55,
        color: 0x10b981,
        hex: '#10B981',
        title: 'PRIVACY-RIGHTS-FULFILLMENT (48h)',
        subtitle: 'DPDP Rule 8 Erasure & Rule 6 Retention',
        desc: 'Automated Data Principal erasure workflows with 48-hour prior notice and mandatory 365-day audit log retention.',
        metric: '48h + 365d Log SLA',
      },
      {
        id: 'queue-grievance',
        z: 2.4,
        h: 1.25,
        color: 0x38bdf8,
        hex: '#38BDF8',
        title: 'GRIEVANCE-OFFICER-DESK (72h)',
        subtitle: 'DPDP Rule 13 Redressal Queue',
        desc: 'Data Principal grievance triage desk operating on an internal 72-hour SLA inside the 90-day statutory ceiling.',
        metric: '72h Internal / 90d Cap',
      },
    ];

    const branchCurves: THREE.CatmullRomCurve3[] = [];

    queueConfigs.forEach((q) => {
      const g = new THREE.Group();
      const towerY = -2.4 + q.h / 2;
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, q.h, 0.95),
        new THREE.MeshStandardMaterial({
          color: q.color,
          emissive: q.color,
          emissiveIntensity: 0.2,
          roughness: 0.28,
          metalness: 0.55,
        })
      );
      body.position.set(8.4, towerY, q.z);
      g.add(body);

      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.12, 1.04),
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          emissive: q.color,
          emissiveIntensity: 0.5,
          roughness: 0.2,
          metalness: 0.4,
        })
      );
      cap.position.set(8.4, towerY + q.h / 2 + 0.06, q.z);
      g.add(cap);

      tagGroup(g, {
        id: q.id,
        title: q.title,
        subtitle: q.subtitle,
        description: q.desc,
        accentHex: q.hex,
        metricLabel: 'SLA Policy Bound',
        metricValue: q.metric,
      });

      const branch = new THREE.CatmullRomCurve3([
        new THREE.Vector3(5.1, 0.35, 0),
        new THREE.Vector3(6.8, 0.2, q.z * 0.6),
        new THREE.Vector3(8.4, towerY + q.h / 2, q.z),
      ]);
      branchCurves.push(branch);
      const branchTube = new THREE.Mesh(
        new THREE.TubeGeometry(branch, 28, 0.035, 8, false),
        new THREE.MeshStandardMaterial({
          color: q.color,
          emissive: q.color,
          emissiveIntensity: 0.4,
          transparent: true,
          opacity: 0.65,
        })
      );
      scene.add(branchTube);
    });

    // 7. SHA-256 Audit Ledger Chain Spine underneath the agents
    const ledgerCount = 6;
    for (let i = 0; i < ledgerCount; i++) {
      const g = new THREE.Group();
      const xPos = -5.2 + i * 2.15;
      const mat = new THREE.MeshStandardMaterial({
        color: ledgerValidRef.current ? 0xeab308 : 0xef4444,
        emissive: ledgerValidRef.current ? 0x854d0e : 0x991b1b,
        emissiveIntensity: 0.4,
        roughness: 0.25,
        metalness: 0.72,
      });
      ledgerBlockMaterials.push(mat);

      const block = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 0.68), mat);
      block.position.set(xPos, -1.78, 0);
      g.add(block);

      const wireFrame = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.58, 0.76),
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          wireframe: true,
          transparent: true,
          opacity: 0.25,
        })
      );
      wireFrame.position.set(xPos, -1.78, 0);
      g.add(wireFrame);

      if (i < ledgerCount - 1) {
        const link = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 1.47, 8),
          new THREE.MeshStandardMaterial({
            color: 0xfacc15,
            emissive: 0xa16207,
            emissiveIntensity: 0.4,
          })
        );
        link.rotation.z = Math.PI / 2;
        link.position.set(xPos + 1.075, -1.78, 0);
        g.add(link);
      }

      tagGroup(g, {
        id: `ledger-${i + 1}`,
        title: `SHA-256 Audit Ledger Chain Block #${i + 1}`,
        subtitle: 'Tamper-Evident Append-Only Spine',
        description:
          'Cryptographically links canonical sorted JSON payload_hash with prev_hash and UTC timestamp from genesis seed 0*64 to current Merkle tip.',
        accentHex: ledgerValidRef.current ? '#EAB308' : '#EF4444',
        metricLabel: 'Chain Integrity',
        metricValue: `${totalLedgerEntries} entries · ${ledgerValidRef.current ? 'VALID' : 'TAMPER DETECTED'}`,
      });
    }

    updateLedgerColorRef.current = (valid: boolean) => {
      ledgerBlockMaterials.forEach((mat) => {
        mat.color.setHex(valid ? 0xeab308 : 0xef4444);
        mat.emissive.setHex(valid ? 0x854d0e : 0x991b1b);
      });
    };

    // Main pipeline data spine curve
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-8.2, 0.2, 0),
      new THREE.Vector3(-4.8, 0.85, 0),
      new THREE.Vector3(-1.5, 1.35, 0),
      new THREE.Vector3(1.85, 0.9, 0),
      new THREE.Vector3(5.1, 0.35, 0),
    ]);
    const spineTube = new THREE.Mesh(
      new THREE.TubeGeometry(spineCurve, 72, 0.065, 10, false),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.72,
      })
    );
    scene.add(spineTube);

    // Animated telemetry packets traveling along the spine
    const packets = [0, 0.33, 0.66].map((offset) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 16, 16),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.9,
          roughness: 0.1,
        })
      );
      scene.add(m);
      return { mesh: m, t: offset };
    });

    // Camera transition helper
    let desiredCamPos: THREE.Vector3 | null = null;
    let desiredTarget: THREE.Vector3 | null = null;

    resetCameraFnRef.current = () => {
      desiredCamPos = defaultCamPos.clone();
      desiredTarget = defaultTarget.clone();
    };

    focusViewFnRef.current = (view) => {
      if (view === 'overview') {
        desiredCamPos = new THREE.Vector3(0, 6.8, 17.5);
        desiredTarget = new THREE.Vector3(0.2, 0.2, 0);
      } else if (view === 'guardrail') {
        desiredCamPos = new THREE.Vector3(2.4, 3.2, 7.6);
        desiredTarget = new THREE.Vector3(1.85, 0.8, 0);
      } else if (view === 'queues') {
        desiredCamPos = new THREE.Vector3(12.2, 4.4, 7.2);
        desiredTarget = new THREE.Vector3(8.0, -0.4, 0);
      } else if (view === 'ledger') {
        desiredCamPos = new THREE.Vector3(0, 0.8, 11.5);
        desiredTarget = new THREE.Vector3(0, -1.78, 0);
      }
    };

    // Raycaster for click-to-inspect
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      desiredCamPos = null;
      desiredTarget = null;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 6) return; // Ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactiveGroups, true);
      if (hits.length > 0) {
        const meta = hits[0].object.userData?.nodeMeta as GovernanceNodeTelemetry | undefined;
        if (meta) {
          setSelectedNode(meta);
        }
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(
        isHi
          ? 'WebGL संदर्भ अस्थायी रूप से रुक गया। पृष्ठ रीफ़्रेश करें।'
          : 'WebGL context was lost. Restoring renderer...'
      );
    };
    const handleContextRestored = () => {
      setWebglError(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 280);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let disposed = false;

    const animate = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(animate);

      controls.autoRotate = autoRotateRef.current && !reducedMotion;

      if (desiredCamPos && desiredTarget) {
        camera.position.lerp(desiredCamPos, 0.08);
        controls.target.lerp(desiredTarget, 0.08);
        if (
          camera.position.distanceTo(desiredCamPos) < 0.08 &&
          controls.target.distanceTo(desiredTarget) < 0.08
        ) {
          desiredCamPos = null;
          desiredTarget = null;
        }
      }

      if (!reducedMotion) {
        animatedRings.forEach((item) => {
          item.mesh.rotation.x += item.speedX;
          item.mesh.rotation.y += item.speedY;
        });
        packets.forEach((p) => {
          p.t = (p.t + (isSoftware ? 0.0025 : 0.0038)) % 1;
          p.mesh.position.copy(spineCurve.getPointAt(p.t));
        });
      } else {
        packets.forEach((p) => {
          p.mesh.position.copy(spineCurve.getPointAt(p.t));
        });
      }

      controls.update();
      renderer.render(scene, camera);
      if (isSoftware) {
        gl.finish();
      }
    };
    animate();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      envTexture.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh | THREE.LineSegments;
        if ('geometry' in mesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
        if ('material' in mesh && mesh.material) {
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Rebuild only on language/counter mount; live ledger integrity updates via ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#1E293B] bg-[#0B1220]">
      {/* 3D WebGL Viewport */}
      <div
        ref={mountRef}
        className="w-full h-[380px] sm:h-[450px] lg:h-[500px] cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={
          isHi
            ? 'यूनिवर्सल गवर्नेंस कोर इंजन का इंटरैक्टिव 3D आर्किटेक्चर दृश्य'
            : 'Interactive 3D architecture topology of the Universal Governance Core Engine'
        }
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B1220]/95 p-6 text-center">
          <div className="max-w-md space-y-2 text-[#E2E8F0]">
            <p className="text-base font-semibold">{webglError}</p>
            <p className="text-xs text-[#94A3B8]">
              {isHi
                ? 'आप नीचे दिए गए लाइव सिम्युलेटर और ऑडिट लेजर का उपयोग बिना 3D के भी कर सकते हैं।'
                : 'You can still run the live four-agent simulator, SHA-256 audit ledger, and watermark verifier below.'}
            </p>
          </div>
        </div>
      )}

      {/* Non-obstructive Top-Left Inspector HUD (solid dark surface — no backdrop-filter over WebGL) */}
      <div className="absolute top-3.5 left-3.5 right-3.5 sm:right-auto sm:max-w-sm bg-[#0F172A]/95 border border-[#334155] rounded-xl p-3.5 text-[#F8FAFC] pointer-events-auto">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-semibold tracking-wide text-[#94A3B8] truncate">
            {selectedNode.subtitle}
          </p>
          <span
            className="text-[11px] font-mono font-semibold tabular-nums shrink-0"
            style={{ color: selectedNode.accentHex }}
          >
            {selectedNode.metricValue}
          </span>
        </div>
        <h3 className="text-sm sm:text-base font-semibold text-white mt-0.5 leading-snug">
          {selectedNode.title}
        </h3>
        <p className="text-xs text-[#CBD5E1] leading-relaxed mt-1">{selectedNode.description}</p>
        {lastDecision && (
          <p className="text-[11px] font-mono text-[#94A3B8] mt-2 pt-2 border-t border-[#1E293B] truncate">
            {isHi ? 'ताज़ा निर्णय:' : 'Latest dispatch:'}{' '}
            <span className="text-[#F8FAFC]">{lastDecision}</span>
          </p>
        )}
      </div>

      {/* Bottom Camera Controls & Color Key (solid dark bar — no backdrop-filter over WebGL) */}
      <div className="bg-[#0F172A] border-t border-[#1E293B] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#CBD5E1]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => focusViewFnRef.current?.('overview')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'पूरा दृश्य' : 'Full Pipeline'}
          </button>
          <button
            type="button"
            onClick={() => focusViewFnRef.current?.('guardrail')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'पॉलिसी शील्ड' : 'Policy Shield'}
          </button>
          <button
            type="button"
            onClick={() => focusViewFnRef.current?.('queues')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'SLA कतारें' : 'SLA Queues'}
          </button>
          <button
            type="button"
            onClick={() => focusViewFnRef.current?.('ledger')}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium whitespace-nowrap cursor-pointer"
          >
            {isHi ? 'ऑडिट स्पाइन' : 'Audit Spine'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((prev) => !prev)}
            aria-label={autoRotate ? 'Pause orbit rotation' : 'Resume orbit rotation'}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {autoRotate ? (
              <Pause className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{autoRotate ? (isHi ? 'रोकें' : 'Pause') : isHi ? 'घुमाएँ' : 'Orbit'}</span>
          </button>
          <button
            type="button"
            onClick={() => resetCameraFnRef.current?.()}
            aria-label="Reset 3D camera"
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E293B] hover:bg-[#334155] text-[#F8FAFC] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isHi ? 'रीसेट' : 'Reset'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
