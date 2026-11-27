import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Language, WageAgreement } from '../types/vaada';
import { formatINR } from '../utils/wageEngine';

interface Vaada3DSceneProps {
  agreements: WageAgreement[];
  language: Language;
  onSelectAgreement?: (ag: WageAgreement) => void;
}

type CameraPreset = 'overview' | 'vault' | 'pavilion' | 'craft';
type MetalFinish = 'brass' | 'titanium' | 'bronze';

interface InspectInfo {
  title: string;
  subtitle: string;
  detail: string;
}

// Pre-allocated math helpers (zero GC in render loop)
const _camTargetPos = new THREE.Vector3(6.8, 4.4, 7.6);
const _lookTarget = new THREE.Vector3(0, 1.0, 0);

const PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: { pos: [6.8, 4.4, 7.6], target: [0, 1.0, 0], label: 'Site Overview' },
  vault: { pos: [2.6, 2.5, 3.2], target: [0, 1.2, 0], label: 'Trust Seal' },
  pavilion: { pos: [-4.6, 3.4, 5.2], target: [-2.2, 1.4, -1.2], label: 'Worksite Shelter' },
  craft: { pos: [4.8, 2.6, 3.8], target: [2.6, 0.9, 0.8], label: 'Craft Station' },
};

const FINISHES: Record<
  MetalFinish,
  { label: string; color: number; swatch: string; roughness: number }
> = {
  brass: { label: 'Sovereign Brass', color: 0xd4a442, swatch: '#d4a442', roughness: 0.16 },
  titanium: { label: 'Brushed Steel', color: 0x94a3b8, swatch: '#94a3b8', roughness: 0.2 },
  bronze: { label: 'Warm Copper', color: 0xb45309, swatch: '#b45309', roughness: 0.22 },
};

function createBlueprintTexture(
  title: string,
  subtitle: string,
  amountText: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f2854';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(148, 197, 255, 0.18)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    ctx.strokeStyle = '#d4a442';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('VAADA PROOF SEAL', 256, 120);

    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 24px monospace';
    ctx.fillText(title.slice(0, 22), 256, 200);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(amountText.slice(0, 18), 256, 285);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(subtitle.slice(0, 32), 256, 365);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('TIMESTAMPED RECORD', 256, 430);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createStoneTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d8dee6';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#bec8d4';
    ctx.lineWidth = 3;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export const Vaada3DScene: React.FC<Vaada3DSceneProps> = ({
  agreements,
  onSelectAgreement,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [selectedAgreementId, setSelectedAgreementId] = useState<string>(
    agreements[0]?.id || ''
  );
  const [preset, setPreset] = useState<CameraPreset>('overview');
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [metalFinish, setMetalFinish] = useState<MetalFinish>('brass');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [inspected, setInspected] = useState<InspectInfo>({
    title: 'VAADA Worksite & Trust Vault',
    subtitle: 'Drag to orbit · Scroll to zoom · Click any 3D structure to inspect',
    detail: 'Interactive procedural 3D proof plinth, shelter pavilion, and mason station.',
  });

  const activeAgreement =
    agreements.find((a) => a.id === selectedAgreementId) || agreements[0] || null;

  // Refs bridging React state into the stable Three.js lifecycle
  const explodeRef = useRef(0);
  const finishRef = useRef<MetalFinish>('brass');
  const presetTriggerRef = useRef<{ active: boolean; key: CameraPreset }>({
    active: false,
    key: 'overview',
  });
  const requestRenderRef = useRef<(() => void) | null>(null);
  const tabletTextureRef = useRef<{
    material: THREE.MeshStandardMaterial | null;
    texture: THREE.CanvasTexture | null;
    maxAniso: number;
  }>({ material: null, texture: null, maxAniso: 1 });
  const metalMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const statusRingMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    explodeRef.current = explodeFactor / 100;
    requestRenderRef.current?.();
  }, [explodeFactor]);

  useEffect(() => {
    finishRef.current = metalFinish;
    if (metalMatRef.current) {
      const cfg = FINISHES[metalFinish];
      metalMatRef.current.color.setHex(cfg.color);
      metalMatRef.current.roughness = cfg.roughness;
      metalMatRef.current.needsUpdate = true;
    }
    requestRenderRef.current?.();
  }, [metalFinish]);

  useEffect(() => {
    if (!tabletTextureRef.current.material) return;
    const oldTex = tabletTextureRef.current.texture;
    const title = activeAgreement ? activeAgreement.agreementCode : 'VDA-2026-PROOF';
    const subtitle = activeAgreement
      ? `${activeAgreement.workerName} <-> ${activeAgreement.employerName}`
      : 'Dual-Confirmed Record';
    const amountText = activeAgreement
      ? formatINR(activeAgreement.wageAmount * activeAgreement.workingUnits)
      : '₹3,600';
    const nextTex = createBlueprintTexture(title, subtitle, amountText);
    nextTex.anisotropy = tabletTextureRef.current.maxAniso;
    tabletTextureRef.current.material.map = nextTex;
    tabletTextureRef.current.material.needsUpdate = true;
    tabletTextureRef.current.texture = nextTex;
    oldTex?.dispose();

    if (statusRingMatRef.current) {
      const confirmed = activeAgreement?.status === 'confirmed_by_both';
      statusRingMatRef.current.color.setHex(confirmed ? 0x10b981 : 0xf59e0b);
      statusRingMatRef.current.emissive.setHex(confirmed ? 0x065f46 : 0x78350f);
    }
    requestRenderRef.current?.();
  }, [activeAgreement]);

  const handleChoosePreset = (nextPreset: CameraPreset) => {
    setPreset(nextPreset);
    presetTriggerRef.current = { active: true, key: nextPreset };
    requestRenderRef.current?.();
  };

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    // Detect software WebGL cleanly from GPU renderer string
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    const bgHex = 0xeef2f7;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.028);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(...PRESETS.overview.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // Warm key + cool HemisphereLight + subtle rim fill
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(7, 11, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.85);
    hemiLight.position.set(0, 12, 0);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.7);
    rimLight.position.set(-6, 5, -7);
    scene.add(rimLight);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 2.2;
    controls.maxDistance = 18;
    controls.target.set(...PRESETS.overview.target);
    controls.update();

    controls.addEventListener('start', () => {
      presetTriggerRef.current.active = false;
    });

    // Natural extended ground + stone plaza
    const groundTex = createStoneTileTexture();
    groundTex.anisotropy = maxAniso;
    const terrainGeo = new THREE.CylinderGeometry(28, 28, 0.4, 48);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.92,
      metalness: 0.02,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.position.y = -0.22;
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const plazaGeo = new THREE.CylinderGeometry(4.6, 4.9, 0.08, 36);
    const plazaMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.78,
      metalness: 0.05,
    });
    const plazaMesh = new THREE.Mesh(plazaGeo, plazaMat);
    plazaMesh.position.y = 0.02;
    plazaMesh.receiveShadow = true;
    scene.add(plazaMesh);

    // Soft contact shadow disc
    const contactCanvas = document.createElement('canvas');
    contactCanvas.width = 256;
    contactCanvas.height = 256;
    const cCtx = contactCanvas.getContext('2d');
    if (cCtx) {
      const grad = cCtx.createRadialGradient(128, 128, 12, 128, 128, 126);
      grad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(0, 0, 256, 256);
    }
    const contactTex = new THREE.CanvasTexture(contactCanvas);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.07;
    scene.add(contactPlane);

    // -----------------------------------------------------------------------
    // 1. Composite Hero: VAADA Trust Ledger Vault (7 distinct parts)
    // -----------------------------------------------------------------------
    const vaultGroup = new THREE.Group();
    vaultGroup.userData.inspect = {
      title: 'VAADA Trust Seal Plinth',
      subtitle: 'Dual-Confirmation Agreement Vault',
      detail:
        'Anisotropic brass collar, timestamped agreement ledger plate, dual worker/employer clasps, and optical sapphire seal.',
    } satisfies InspectInfo;

    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.12,
    });
    const brushedMetalMat = new THREE.MeshPhysicalMaterial({
      color: FINISHES[finishRef.current].color,
      metalness: 0.94,
      roughness: FINISHES[finishRef.current].roughness,
      anisotropy: 0.85,
      anisotropyRotation: 0.35,
      clearcoat: 0.3,
    });
    metalMatRef.current = brushedMetalMat;

    const basePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.35, 0.36, 32),
      stoneMat
    );
    basePedestal.position.y = 0.24;
    basePedestal.castShadow = true;
    basePedestal.receiveShadow = true;
    vaultGroup.add(basePedestal);

    const brassCollar = new THREE.Mesh(
      new THREE.TorusGeometry(1.06, 0.075, 20, 48),
      brushedMetalMat
    );
    brassCollar.rotation.x = Math.PI / 2;
    brassCollar.position.y = 0.44;
    brassCollar.castShadow = true;
    vaultGroup.add(brassCollar);

    const statusRingMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x065f46,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.5,
    });
    statusRingMatRef.current = statusRingMat;
    const statusRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 0.06, 32),
      statusRingMat
    );
    statusRing.position.y = 0.48;
    vaultGroup.add(statusRing);

    // Bevelled Extruded Ledger Slab
    const slabShape = new THREE.Shape();
    slabShape.moveTo(-0.62, -0.78);
    slabShape.lineTo(0.62, -0.78);
    slabShape.lineTo(0.62, 0.78);
    slabShape.lineTo(-0.62, 0.78);
    slabShape.closePath();
    const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    slabGeo.center();
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.48,
      metalness: 0.45,
    });
    const slabMesh = new THREE.Mesh(slabGeo, slabMat);
    slabMesh.position.y = 1.15;
    slabMesh.rotation.x = -0.22;
    slabMesh.castShadow = true;
    vaultGroup.add(slabMesh);

    // Blueprint Agreement Inscription Plate
    const bpTex = createBlueprintTexture(
      activeAgreement?.agreementCode || 'VDA-2026-PROOF',
      activeAgreement
        ? `${activeAgreement.workerName} <-> ${activeAgreement.employerName}`
        : 'Dual-Confirmed Record',
      activeAgreement
        ? formatINR(activeAgreement.wageAmount * activeAgreement.workingUnits)
        : '₹3,600'
    );
    bpTex.anisotropy = maxAniso;
    const plateMat = new THREE.MeshStandardMaterial({
      map: bpTex,
      roughness: 0.35,
      metalness: 0.15,
    });
    tabletTextureRef.current = {
      material: plateMat,
      texture: bpTex,
      maxAniso,
    };
    const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.4), plateMat);
    plateMesh.position.set(0, 1.17, 0.115);
    plateMesh.rotation.x = -0.22;
    vaultGroup.add(plateMesh);

    // Dual clasps (Worker left + Employer right)
    const workerClasp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16),
      brushedMetalMat
    );
    workerClasp.position.set(-0.74, 1.12, 0.02);
    workerClasp.rotation.x = -0.22;
    workerClasp.castShadow = true;
    vaultGroup.add(workerClasp);

    const employerClasp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16),
      brushedMetalMat
    );
    employerClasp.position.set(0.74, 1.12, 0.02);
    employerClasp.rotation.x = -0.22;
    employerClasp.castShadow = true;
    vaultGroup.add(employerClasp);

    // Optical Glass Dome
    const domeGeo = new THREE.SphereGeometry(
      1.18,
      32,
      20,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.52
    );
    const domeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      metalness: 0,
      roughness: 0.05,
      transmission: isSoftwareGl ? 0 : 0.9,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 1,
      ior: 1.58,
      thickness: 0.9,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    domeMesh.position.y = 0.46;
    domeMesh.scale.y = 1.45;
    domeMesh.renderOrder = 5;
    vaultGroup.add(domeMesh);

    scene.add(vaultGroup);

    // -----------------------------------------------------------------------
    // 2. Composite Worksite Shelter Pavilion (7 parts, bottom-center grounded)
    // -----------------------------------------------------------------------
    const pavilionGroup = new THREE.Group();
    pavilionGroup.position.set(-2.4, 0, -1.4);
    pavilionGroup.userData.inspect = {
      title: 'Worksite Shelter Pavilion',
      subtitle: 'Protected Field Onboarding Kiosk',
      detail:
        'Structural steel canopy with timber deck and solar beacon for workers and contractors on-site.',
    } satisfies InspectInfo;

    const timberMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.78,
      metalness: 0.05,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.32,
      metalness: 0.85,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.42,
      metalness: 0.55,
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.8), timberMat);
    deck.position.y = 0.11;
    deck.castShadow = true;
    deck.receiveShadow = true;
    pavilionGroup.add(deck);

    const postOffsets: Array<[number, number]> = [
      [-0.92, -0.72],
      [0.92, -0.72],
      [-0.92, 0.72],
      [0.92, 0.72],
    ];
    postOffsets.forEach(([px, pz]) => {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 1.85, 12),
        steelMat
      );
      post.position.set(px, 1.08, pz);
      post.castShadow = true;
      pavilionGroup.add(post);
    });

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 2.1), roofMat);
    canopy.position.y = 2.02;
    canopy.rotation.z = -0.1;
    canopy.castShadow = true;
    pavilionGroup.add(canopy);

    const solarBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.16, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      })
    );
    solarBeacon.position.set(0, 2.16, 0);
    pavilionGroup.add(solarBeacon);

    scene.add(pavilionGroup);

    // -----------------------------------------------------------------------
    // 3. Composite Mason & Craft Station (5 parts, bottom-center grounded)
    // -----------------------------------------------------------------------
    const craftGroup = new THREE.Group();
    craftGroup.position.set(2.5, 0, 0.8);
    craftGroup.userData.inspect = {
      title: 'Craft & Wage Recording Bench',
      subtitle: 'Field Equipment & Safety Gear',
      detail:
        'Lathe-spun protective helmet, steel masonry trowel, and timber workbench representing daily-wage trades.',
    } satisfies InspectInfo;

    const benchTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.1, 0.85),
      timberMat
    );
    benchTop.position.y = 0.78;
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    craftGroup.add(benchTop);

    [
      [-0.6, -0.32],
      [0.6, -0.32],
      [-0.6, 0.32],
      [0.6, 0.32],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.74, 0.09),
        steelMat
      );
      leg.position.set(lx, 0.39, lz);
      leg.castShadow = true;
      craftGroup.add(leg);
    });

    // Safety Helmet via LatheGeometry
    const helmetPoints = [
      new THREE.Vector2(0.01, 0.24),
      new THREE.Vector2(0.14, 0.22),
      new THREE.Vector2(0.24, 0.12),
      new THREE.Vector2(0.27, 0.02),
      new THREE.Vector2(0.32, 0.0),
    ];
    const helmetGeo = new THREE.LatheGeometry(helmetPoints, 24);
    helmetGeo.computeTangents();
    const helmetMesh = new THREE.Mesh(
      helmetGeo,
      new THREE.MeshStandardMaterial({
        color: 0xeab308,
        roughness: 0.24,
        metalness: 0.08,
      })
    );
    helmetMesh.position.set(-0.28, 0.83, 0);
    helmetMesh.castShadow = true;
    craftGroup.add(helmetMesh);

    // Mason Trowel (Steel Blade + Wood Handle)
    const trowelBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.32, 4),
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.2,
        metalness: 0.9,
      })
    );
    trowelBlade.rotation.z = Math.PI / 2;
    trowelBlade.scale.set(0.15, 1, 0.8);
    trowelBlade.position.set(0.28, 0.85, 0.1);
    craftGroup.add(trowelBlade);

    scene.add(craftGroup);

    // Tag all clickable meshes on layer 1 for fast raycasting
    const clickables = [vaultGroup, pavilionGroup, craftGroup];
    clickables.forEach((grp) => {
      grp.traverse((child) => {
        child.layers.enable(1);
        child.userData.parentInspect = grp.userData.inspect;
      });
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();

    const handleClick = (ev: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickables, true);
      if (hits.length > 0) {
        const info = hits[0].object.userData.parentInspect as InspectInfo | undefined;
        if (info) setInspected(info);
      }
    };
    renderer.domElement.addEventListener('click', handleClick);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Smooth on-demand render & transition damping loop
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let currentExplode = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function requestRender() {
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const delta = Math.min(clock.getDelta(), 0.05);

        // Exponential damping for exploded view separation
        const targetExplode = explodeRef.current;
        if (Math.abs(currentExplode - targetExplode) > 0.002) {
          currentExplode = THREE.MathUtils.damp(
            currentExplode,
            targetExplode,
            7,
            delta || 0.016
          );
          renderDirty = true;
        } else {
          currentExplode = targetExplode;
        }

        domeMesh.position.y = 0.46 + currentExplode * 1.4;
        slabMesh.position.y = 1.15 + currentExplode * 0.55;
        plateMesh.position.y = 1.17 + currentExplode * 0.55;
        workerClasp.position.x = -0.74 - currentExplode * 0.48;
        employerClasp.position.x = 0.74 + currentExplode * 0.48;
        canopy.position.y = 2.02 + currentExplode * 0.65;
        helmetMesh.position.y = 0.83 + currentExplode * 0.45;

        // Smooth camera preset damping
        if (presetTriggerRef.current.active) {
          const p = PRESETS[presetTriggerRef.current.key];
          _camTargetPos.set(...p.pos);
          _lookTarget.set(...p.target);
          const lambda = 7;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, lambda, delta || 0.016);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, lambda, delta || 0.016);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, lambda, delta || 0.016);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _lookTarget.x, lambda, delta || 0.016);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _lookTarget.y, lambda, delta || 0.016);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _lookTarget.z, lambda, delta || 0.016);
          if (camera.position.distanceTo(_camTargetPos) < 0.02) {
            presetTriggerRef.current.active = false;
          } else {
            renderDirty = true;
          }
        }

        controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    requestRender();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('click', handleClick);
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      envTarget.dispose();
      groundTex.dispose();
      contactTex.dispose();
      tabletTextureRef.current.texture?.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      requestRenderRef.current = null;
    };
  }, []);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 flex items-center gap-2">
            <Box className="w-7 h-7 text-blue-900" />
            <span>3D Worksite & Trust Vault</span>
          </h1>
          <p className="text-sm text-slate-600">
            Interactive procedural 3D inspection of VAADA’s dual-confirmed wage record and worksite props.
          </p>
        </div>

        {agreements.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              aria-label="Inspect Agreement in 3D"
              value={activeAgreement?.id || ''}
              onChange={(e) => setSelectedAgreementId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
            >
              {agreements.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.agreementCode} · {ag.workerName} ({formatINR(ag.wageAmount * ag.workingUnits)})
                </option>
              ))}
            </select>
            {activeAgreement && onSelectAgreement && (
              <button
                type="button"
                onClick={() => onSelectAgreement(activeAgreement)}
                className="px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Open Proof</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Dedicated WebGL Stage (Zero side-panel clutter, solid HUD badges without backdrop-blur) */}
      <div className="relative w-full h-[540px] sm:h-[600px] rounded-2xl overflow-hidden border border-slate-200 bg-[#eef2f7] shadow-sm">
        <div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Minimal Top-Left Inspection Badge */}
        <div className="absolute top-3 left-3 max-w-xs sm:max-w-sm rounded-xl bg-slate-900/95 text-white px-3.5 py-2.5 shadow-lg border border-slate-700/70 pointer-events-none">
          <p className="text-[11px] font-mono uppercase tracking-wider text-amber-300">
            {inspected.subtitle}
          </p>
          <p className="font-display font-bold text-sm mt-0.5">{inspected.title}</p>
          <p className="text-xs text-slate-300 mt-0.5 leading-snug">{inspected.detail}</p>
        </div>

        {/* Collapsible Unified Bottom Control Dock */}
        <div
          className={`absolute left-1/2 -translate-x-1/2 bottom-3 w-[min(900px,95%)] transition-transform duration-300 ${
            dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
          }`}
        >
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed((v) => !v)}
              className="px-3 py-1 rounded-t-lg bg-slate-900 text-slate-200 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 border border-b-0 border-slate-700"
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls</span>
                </>
              )}
            </button>
          </div>

          <div className="rounded-2xl bg-slate-900 text-white border border-slate-700/80 px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3">
            {/* Camera Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(PRESETS) as CameraPreset[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleChoosePreset(key)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    preset === key
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {PRESETS[key].label}
                </button>
              ))}
            </div>

            {/* Exploded View Slider */}
            <div className="flex items-center gap-2 min-w-[160px]">
              <Layers className="w-4 h-4 text-amber-300 shrink-0" />
              <label htmlFor="explode-range" className="text-xs text-slate-300 whitespace-nowrap">
                Explode {explodeFactor}%
              </label>
              <input
                id="explode-range"
                type="range"
                min={0}
                max={100}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(Number(e.target.value))}
                className="w-24 accent-amber-400"
              />
            </div>

            {/* Metal Finish Swatches & Reset */}
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-slate-400" />
              {(Object.keys(FINISHES) as MetalFinish[]).map((fin) => (
                <button
                  key={fin}
                  type="button"
                  title={FINISHES[fin].label}
                  onClick={() => setMetalFinish(fin)}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${
                    metalFinish === fin
                      ? 'border-white scale-110'
                      : 'border-slate-600 hover:scale-105'
                  }`}
                  style={{ backgroundColor: FINISHES[fin].swatch }}
                />
              ))}
              <button
                type="button"
                onClick={() => {
                  setExplodeFactor(0);
                  handleChoosePreset('overview');
                }}
                className="ml-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
