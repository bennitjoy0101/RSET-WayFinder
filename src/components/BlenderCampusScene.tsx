import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  CAMPUS_PLACES,
  CameraPreset,
  PLACE_CATEGORIES,
} from '../data/explorerCampus';
import {
  buildCampusBuildings,
  buildCampusSceneEnvironment,
  disposeObjectSubtree,
} from './three/campusBuilders';
import { createCampusMaterialPalette } from './three/campusMaterials';

export interface BlenderCampusSceneHandle {
  flyToPlace: (placeId: string) => void;
  flyToPreset: (presetId: CameraPreset['id']) => void;
  enterThroughGate: () => void;
  enterBuildingFast: (placeId: string) => void;
  focusOnPosition: (x: number, z: number) => void;
  zoomBy: (factor: number) => void;
}

interface BlenderCampusSceneProps {
  selectedId: string | null;
  visibleIds: Set<string>;
  showLabels: boolean;
  showGrid: boolean;
  hasEntered: boolean;
  routePoints: [number, number, number][] | null;
  routeKey?: string | null;
  pdrWorldPos?: [number, number, number] | null;
  pdrHeadingDeg?: number;
  isNavigating?: boolean;
  followPdr?: boolean;
  userGpsPos?: { x: number; z: number; accuracyM?: number } | null;
  gpsDetectedPlaceId?: string | null;
  onSelectPlace: (placeId: string) => void;
}

interface GridLabelSpec {
  key: string;
  label: string;
  axis: 'origin' | 'x' | 'y';
  x: number;
  z: number;
}

interface FlightStop {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  preloadKey?: string;
  preloadObject?: THREE.Object3D | null;
}

const PROJ_VEC = new THREE.Vector3();
const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const HOVER_HIT = new THREE.Vector3();
const FLIGHT_START_POS = new THREE.Vector3();
const FLIGHT_GOAL_POS = new THREE.Vector3();
const FLIGHT_START_TARGET = new THREE.Vector3();
const FLIGHT_GOAL_TARGET = new THREE.Vector3();
const TMP_BOX = new THREE.Box3();
const TMP_CENTER = new THREE.Vector3();
const TMP_SIZE = new THREE.Vector3();
const TMP_POS = new THREE.Vector3();
const TMP_TARGET = new THREE.Vector3();
const TMP_OFFSET = new THREE.Vector3();

function easeInOutSmooth(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * u * (u * (u * 6 - 15) + 10);
}

const GRID_LABEL_SPECS: GridLabelSpec[] = [
  { key: 'origin', label: '0, 0', axis: 'origin', x: 0, z: 0 },
  ...[-60, -50, -40, -30, -20, -10, 10, 20, 30, 40, 50, 60].map((x) => ({
    key: `x_${x}`,
    label: `X ${x}`,
    axis: 'x' as const,
    x,
    z: 0,
  })),
  ...[-50, -40, -30, -20, -10, 10, 20, 30, 40].map((z) => ({
    key: `y_${z}`,
    label: `Y ${z}`,
    axis: 'y' as const,
    x: 0,
    z,
  })),
];

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererEnum = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererName = String(gl.getParameter(rendererEnum));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
  } catch {
    return true;
  }
}

function findPlaceId(obj: THREE.Object3D | null): string | null {
  let cur = obj;
  while (cur) {
    if (typeof cur.userData?.placeId === 'string') {
      return cur.userData.placeId;
    }
    cur = cur.parent;
  }
  return null;
}

export const BlenderCampusScene = memo(
  forwardRef<BlenderCampusSceneHandle, BlenderCampusSceneProps>(
    function BlenderCampusScene(
      {
        selectedId,
        visibleIds,
        showLabels,
        showGrid,
        hasEntered,
        routePoints,
        routeKey = null,
        pdrWorldPos = null,
        pdrHeadingDeg = 0,
        isNavigating = false,
        followPdr = false,
        userGpsPos = null,
        gpsDetectedPlaceId = null,
        onSelectPlace,
      },
      ref
    ) {
      const containerRef = useRef<HTMLDivElement>(null);
      const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
      const gridLabelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
      const userGpsLabelRef = useRef<HTMLDivElement | null>(null);
      const coordReadoutRef = useRef<HTMLDivElement>(null);

      const onSelectRef = useRef(onSelectPlace);
      onSelectRef.current = onSelectPlace;

      const visibleIdsRef = useRef(visibleIds);
      visibleIdsRef.current = visibleIds;

      const showLabelsRef = useRef(showLabels);
      showLabelsRef.current = showLabels;

      const showGridRef = useRef(showGrid);
      showGridRef.current = showGrid;

      const hasEnteredRef = useRef(hasEntered);
      hasEnteredRef.current = hasEntered;

      const isNavigatingRef = useRef(isNavigating);
      isNavigatingRef.current = isNavigating;

      const followPdrRef = useRef(followPdr);
      followPdrRef.current = followPdr;

      const lastFramedRouteKeyRef = useRef<string | null>(null);

      const apiRef = useRef<{
        flyTo: (
          pos: THREE.Vector3,
          target: THREE.Vector3,
          preloadKey?: string,
          durationOverride?: number
        ) => void;
        flySequence: (stops: FlightStop[]) => void;
        zoomBy: (factor: number) => void;
        updateSelectionRing: (placeId: string | null) => void;
        updateGpsHighlightRing: (placeId: string | null) => void;
        updateUserGpsMarker: (pos: { x: number; z: number; accuracyM?: number } | null) => void;
        updateRoute: (
          points: [number, number, number][] | null,
          shouldReframe: boolean
        ) => void;
        updatePdrMarker: (
          pos: [number, number, number] | null,
          headingDeg: number,
          followCamera: boolean
        ) => void;
        setGridVisible: (visible: boolean) => void;
        requestRender: () => void;
      } | null>(null);

      useImperativeHandle(
        ref,
        () => ({
          flyToPlace: (placeId: string) => {
            const place = CAMPUS_PLACES.find((p) => p.id === placeId);
            if (!place || !apiRef.current) return;
            const [cx, cz] = place.worldCenter;
            if (placeId === 'main') {
              TMP_TARGET.set(cx - 1.8, 2.8, cz + 7.2);
              TMP_POS.set(
                cx + place.cameraOffset[0],
                place.cameraOffset[1],
                cz + place.cameraOffset[2]
              );
            } else {
              TMP_TARGET.set(cx, place.isFlat ? 0.5 : 3.2, cz);
              TMP_POS.set(
                cx + place.cameraOffset[0],
                place.cameraOffset[1],
                cz + place.cameraOffset[2]
              );
            }
            apiRef.current.flyTo(TMP_POS, TMP_TARGET, `place:${placeId}`);
          },
          flyToPreset: (presetId: CameraPreset['id']) => {
            const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
            if (!preset || !apiRef.current) return;
            TMP_POS.set(...preset.position);
            TMP_TARGET.set(...preset.target);
            apiRef.current.flyTo(TMP_POS, TMP_TARGET, `preset:${presetId}`);
          },
          enterThroughGate: () => {
            if (!apiRef.current) return;
            const overview = CAMERA_PRESETS[0];
            apiRef.current.flySequence([
              {
                pos: new THREE.Vector3(30, 5.2, 33.5),
                target: new THREE.Vector3(30, 2.2, 16),
                preloadKey: 'place:gate',
              },
              {
                pos: new THREE.Vector3(...overview.position),
                target: new THREE.Vector3(...overview.target),
                preloadKey: 'preset:isometric',
              },
            ]);
          },
          enterBuildingFast: (placeId: string) => {
            const place = CAMPUS_PLACES.find((p) => p.id === placeId);
            if (!place || !apiRef.current) return;
            const [cx, cz] = place.worldCenter;
            if (placeId === 'main') {
              TMP_TARGET.set(cx - 1.6, 2.6, cz + 7.2);
              TMP_POS.set(cx + 2.4, 4.8, cz + 16.2);
            } else {
              TMP_TARGET.set(cx, place.isFlat ? 0.5 : 3.0, cz);
              TMP_POS.set(
                cx + place.cameraOffset[0] * 0.45,
                Math.max(3.8, place.cameraOffset[1] * 0.45),
                cz + place.cameraOffset[2] * 0.45
              );
            }
            apiRef.current.flyTo(TMP_POS, TMP_TARGET, `place:${placeId}`, 0.42);
          },
          focusOnPosition: (x: number, z: number) => {
            if (!apiRef.current) return;
            TMP_TARGET.set(x, 1.4, z);
            TMP_POS.set(x + 9, 13.5, z + 12);
            apiRef.current.flyTo(TMP_POS, TMP_TARGET);
          },
          zoomBy: (factor: number) => {
            apiRef.current?.zoomBy(factor);
          },
        }),
        []
      );

      useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const isSoftwareGl = detectSoftwareWebGL();
        const fullPixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
        const travelPixelRatio = isSoftwareGl
          ? 1
          : Math.max(0.85, Math.min(1, fullPixelRatio * 0.75));

        const renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.setPixelRatio(fullPixelRatio);
        renderer.shadowMap.enabled = !isSoftwareGl;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.shadowMap.autoUpdate = !isSoftwareGl;
        renderer.setSize(
          container.clientWidth || window.innerWidth,
          container.clientHeight || window.innerHeight
        );
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x101c28);
        scene.fog = new THREE.FogExp2(0x101c28, 0.0028);

        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        roomEnv.dispose();
        pmrem.dispose();

        const width = container.clientWidth || window.innerWidth;
        const height = container.clientHeight || window.innerHeight;
        const getIntroCameraFrame = (aspect: number) => {
          if (aspect >= 1.1) {
            return {
              startPos: [31.6, 7.6, 62] as [number, number, number],
              goalPos: [30, 5.8, 54.5] as [number, number, number],
              target: [30, 3.2, 38] as [number, number, number],
            };
          }
          const zoomOut = Math.min(2.7, Math.max(1.15, 1.22 / Math.max(aspect, 0.42)));
          return {
            startPos: [30 + 1.6, 6.4 + zoomOut * 1.15, 38 + 23.5 * zoomOut] as [
              number,
              number,
              number,
            ],
            goalPos: [30, 5.2 + zoomOut * 1.05, 38 + 16.5 * zoomOut] as [
              number,
              number,
              number,
            ],
            target: [30, 1.2, 38] as [number, number, number],
          };
        };
        const introFrame = getIntroCameraFrame(width / height);
        const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 650);
        camera.position.set(...introFrame.startPos);

        const prewarmCamera = camera.clone();

        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(...introFrame.target);
        controls.enableDamping = !isSoftwareGl;
        controls.dampingFactor = 0.07;
        controls.minDistance = 12;
        controls.maxDistance = 165;
        controls.maxPolarAngle = Math.PI * 0.46;
        controls.minPolarAngle = 0.14;
        controls.screenSpacePanning = false;
        controls.update();

        const hemiLight = new THREE.HemisphereLight(0x7899b8, 0x2c3a22, 0.8);
        scene.add(hemiLight);

        const keyLight = new THREE.DirectionalLight(0xffd6a6, 1.32);
        keyLight.position.set(-95, 36, 42);
        keyLight.castShadow = !isSoftwareGl;
        keyLight.shadow.mapSize.width = 2048;
        keyLight.shadow.mapSize.height = 2048;
        keyLight.shadow.camera.near = 20;
        keyLight.shadow.camera.far = 260;
        keyLight.shadow.camera.left = -95;
        keyLight.shadow.camera.right = 95;
        keyLight.shadow.camera.top = 75;
        keyLight.shadow.camera.bottom = -75;
        keyLight.shadow.bias = -0.0004;
        keyLight.shadow.normalBias = 0.035;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x9bc4f2, 0.48);
        rimLight.position.set(68, 48, -42);
        scene.add(rimLight);

        const palette = createCampusMaterialPalette(renderer, isSoftwareGl, true);
        const envGroup = buildCampusSceneEnvironment(palette, true);
        scene.add(envGroup);

        const placeGroups: THREE.Group[] = buildCampusBuildings(palette);
        const placeGroupById = new Map<string, THREE.Group>();
        placeGroups.forEach((g) => {
          scene.add(g);
          if (typeof g.userData?.placeId === 'string') {
            placeGroupById.set(g.userData.placeId, g);
          }
        });

        // Selection highlight ring
        const ringGeo = new THREE.RingGeometry(1, 1.18, 48);
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xd4483b,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
        const selectionRing = new THREE.Mesh(ringGeo, ringMat);
        selectionRing.visible = false;
        selectionRing.position.y = 0.22;
        scene.add(selectionRing);

        // GPS-detected building highlight ring (emerald, independent of manual selection)
        const gpsHighlightMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const gpsHighlightRing = new THREE.Mesh(ringGeo, gpsHighlightMat);
        gpsHighlightRing.visible = false;
        gpsHighlightRing.position.y = 0.26;
        scene.add(gpsHighlightRing);

        // Live GPS user standing position marker + accuracy halo
        const gpsUserGroup = new THREE.Group();
        gpsUserGroup.visible = false;
        const gpsAccGeo = new THREE.CircleGeometry(1, 36);
        gpsAccGeo.rotateX(-Math.PI / 2);
        const gpsAccMat = new THREE.MeshBasicMaterial({
          color: 0x10b981,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const gpsAccCircle = new THREE.Mesh(gpsAccGeo, gpsAccMat);
        gpsAccCircle.position.y = 0.2;
        gpsUserGroup.add(gpsAccCircle);

        const gpsOuterGeo = new THREE.RingGeometry(0.62, 0.92, 32);
        gpsOuterGeo.rotateX(-Math.PI / 2);
        const gpsOuterMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const gpsOuterRing = new THREE.Mesh(gpsOuterGeo, gpsOuterMat);
        gpsOuterRing.position.y = 0.28;
        gpsUserGroup.add(gpsOuterRing);

        const gpsStemGeo = new THREE.CylinderGeometry(0.11, 0.16, 2.35, 10);
        const gpsStemMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0x10b981,
          emissiveIntensity: 0.35,
          roughness: 0.25,
        });
        const gpsStemMesh = new THREE.Mesh(gpsStemGeo, gpsStemMat);
        gpsStemMesh.position.y = 1.45;
        gpsStemMesh.castShadow = true;
        gpsUserGroup.add(gpsStemMesh);

        const gpsPinGeo = new THREE.SphereGeometry(0.68, 18, 16);
        const gpsPinMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          emissive: 0x059669,
          emissiveIntensity: 1.25,
          roughness: 0.18,
        });
        const gpsPinMesh = new THREE.Mesh(gpsPinGeo, gpsPinMat);
        gpsPinMesh.position.y = 2.85;
        gpsPinMesh.castShadow = true;
        gpsUserGroup.add(gpsPinMesh);
        scene.add(gpsUserGroup);

        // Route group & high-contrast yellow path materials
        const routeGroup = new THREE.Group();
        scene.add(routeGroup);

        const routeCasingMat = new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
          toneMapped: false,
        });
        const routeTubeMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          toneMapped: false,
        });
        const routeArrowMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.96,
          depthWrite: false,
          toneMapped: false,
        });
        const chevronShape = new THREE.Shape();
        chevronShape.moveTo(0, 0.52);
        chevronShape.lineTo(0.46, -0.22);
        chevronShape.lineTo(0.24, -0.34);
        chevronShape.lineTo(0, 0.08);
        chevronShape.lineTo(-0.24, -0.34);
        chevronShape.lineTo(-0.46, -0.22);
        chevronShape.closePath();
        const routeArrowGeo = new THREE.ShapeGeometry(chevronShape);
        routeArrowGeo.rotateX(-Math.PI / 2);

        let activeRouteCurve: THREE.CatmullRomCurve3 | null = null;
        let routeArrows: THREE.Mesh[] = [];
        let routeArrowPhase = 0;
        const routeArrowPt = new THREE.Vector3();
        const routeArrowTan = new THREE.Vector3();
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

        const startPinMat = new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 0.85,
          roughness: 0.3,
        });
        const destPinMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xd97706,
          emissiveIntensity: 0.95,
          roughness: 0.3,
        });

        // Live 3D PDR Pedestrian Marker & Heading Pointer (moving emerald source marker)
        const pdrGroup = new THREE.Group();
        pdrGroup.visible = false;
        const pdrRingGeo = new THREE.RingGeometry(0.75, 1.1, 32);
        pdrRingGeo.rotateX(-Math.PI / 2);
        const pdrRingMat = new THREE.MeshBasicMaterial({
          color: 0x22c55e,
          transparent: true,
          opacity: 0.8,
          side: THREE.DoubleSide,
        });
        const pdrRing = new THREE.Mesh(pdrRingGeo, pdrRingMat);
        pdrRing.position.y = 0.09;
        pdrGroup.add(pdrRing);

        const pdrBodyGeo = new THREE.SphereGeometry(0.46, 16, 14);
        const pdrBodyMat = new THREE.MeshStandardMaterial({
          color: 0x22c55e,
          emissive: 0x16a34a,
          emissiveIntensity: 1.05,
          roughness: 0.22,
        });
        const pdrBody = new THREE.Mesh(pdrBodyGeo, pdrBodyMat);
        pdrBody.position.y = 0.78;
        pdrGroup.add(pdrBody);

        const pdrConeGeo = new THREE.ConeGeometry(0.32, 0.95, 12);
        pdrConeGeo.rotateX(-Math.PI / 2);
        const pdrConeMat = new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xeab308,
          emissiveIntensity: 0.95,
        });
        const pdrCone = new THREE.Mesh(pdrConeGeo, pdrConeMat);
        pdrCone.position.set(0, 0.78, -0.82);
        pdrGroup.add(pdrCone);
        scene.add(pdrGroup);

        let lastPdrPos: THREE.Vector3 | null = null;
        const followPending = new THREE.Vector3();
        const followStepVec = new THREE.Vector3();

        // X/Y Coordinate Grid Overlay
        const gridGroup = new THREE.Group();
        gridGroup.visible = showGridRef.current;
        const gridVerts: number[] = [];
        for (let x = -60; x <= 60; x += 10) {
          if (x !== 0) gridVerts.push(x, 0.14, -52, x, 0.14, 44);
        }
        for (let z = -50; z <= 40; z += 10) {
          if (z !== 0) gridVerts.push(-64, 0.14, z, 64, 0.14, z);
        }
        const gridGeo = new THREE.BufferGeometry();
        gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
        const gridMat = new THREE.LineBasicMaterial({
          color: 0x1e293b,
          transparent: true,
          opacity: 0.35,
        });
        gridGroup.add(new THREE.LineSegments(gridGeo, gridMat));

        const xAxisGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-64, 0.18, 0),
          new THREE.Vector3(64, 0.18, 0),
        ]);
        const xAxisMat = new THREE.LineBasicMaterial({ color: 0xdc2626 });
        gridGroup.add(new THREE.Line(xAxisGeo, xAxisMat));

        const yAxisGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0.18, -52),
          new THREE.Vector3(0, 0.18, 44),
        ]);
        const yAxisMat = new THREE.LineBasicMaterial({ color: 0x2563eb });
        gridGroup.add(new THREE.Line(yAxisGeo, yAxisMat));
        scene.add(gridGroup);

        // Asset preloading / GPU warm-up helpers
        const initializedTextures = new WeakSet<THREE.Texture>();
        const preloadedTargets = new Set<string>();

        function warmObjectAssets(obj: THREE.Object3D): void {
          obj.updateMatrixWorld(true);
          obj.traverse((child) => {
            const mesh = child as THREE.Mesh;
            if (!mesh.isMesh) return;
            if (mesh.geometry && !mesh.geometry.boundingSphere) {
              mesh.geometry.computeBoundingSphere();
            }
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
              if (!mat) continue;
              const std = mat as THREE.MeshStandardMaterial;
              const texProps = [
                std.map,
                std.normalMap,
                std.roughnessMap,
                std.metalnessMap,
                std.emissiveMap,
                std.envMap,
              ];
              for (const tex of texProps) {
                if (tex && !initializedTextures.has(tex)) {
                  initializedTextures.add(tex);
                  renderer.initTexture(tex);
                }
              }
            }
          });
        }

        function preloadDestinationAssets(
          preloadKey?: string,
          destPos?: THREE.Vector3,
          destTarget?: THREE.Vector3
        ): void {
          if (preloadKey && preloadedTargets.has(preloadKey)) return;
          if (preloadKey) preloadedTargets.add(preloadKey);

          let targetObj: THREE.Object3D | undefined;
          if (preloadKey && preloadKey.startsWith('place:')) {
            const id = preloadKey.slice(6);
            targetObj = placeGroupById.get(id);
          }

          if (targetObj) {
            warmObjectAssets(targetObj);
          }

          if (!isSoftwareGl && destPos && destTarget) {
            prewarmCamera.aspect = camera.aspect;
            prewarmCamera.position.copy(destPos);
            prewarmCamera.lookAt(destTarget);
            prewarmCamera.updateProjectionMatrix();
            prewarmCamera.updateMatrixWorld(true);
            renderer.compile(targetObj ?? scene, prewarmCamera, targetObj ? scene : undefined);
          }
        }

        scene.updateMatrixWorld(true);
        warmObjectAssets(scene);
        if (!isSoftwareGl) {
          renderer.compile(scene, camera);
        }

        // Camera flight & adaptive quality state
        let isAnimatingCamera = !hasEnteredRef.current;
        let isUserInteracting = false;
        let isTravelQuality = false;
        let flightNeedsStart = isAnimatingCamera;
        let flightElapsed = 0;
        let flightDuration = 0.9;
        let flightDist = 8;
        let flightPosCurve: THREE.CatmullRomCurve3 | null = null;
        let flightTargetCurve: THREE.CatmullRomCurve3 | null = null;
        let avgFrameDt = 0.016;
        let currentBlurFilter = '';

        FLIGHT_START_POS.copy(camera.position);
        FLIGHT_GOAL_POS.set(...introFrame.goalPos);
        FLIGHT_START_TARGET.copy(controls.target);
        FLIGHT_GOAL_TARGET.set(...introFrame.target);
        if (isAnimatingCamera) {
          controls.enabled = false;
        }

        let lastTime = performance.now();
        let rafOrTimeoutId = 0;
        let frameScheduled = false;
        let extraFrameRequested = false;
        let disposed = false;

        function setCanvasBlur(blurPx: number): void {
          const next = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : '';
          if (next !== currentBlurFilter) {
            currentBlurFilter = next;
            renderer.domElement.style.filter = next;
          }
        }

        function enterTravelQuality(): void {
          if (isSoftwareGl || isTravelQuality) return;
          isTravelQuality = true;
          renderer.shadowMap.autoUpdate = false;
          renderer.transmissionResolutionScale = 0.25;
          if (travelPixelRatio !== fullPixelRatio) {
            renderer.setPixelRatio(travelPixelRatio);
          }
        }

        function exitTravelQuality(): boolean {
          if (!isTravelQuality) return false;
          isTravelQuality = false;
          setCanvasBlur(0);
          if (!isSoftwareGl) {
            if (travelPixelRatio !== fullPixelRatio) {
              renderer.setPixelRatio(fullPixelRatio);
            }
            renderer.transmissionResolutionScale = 1;
            renderer.shadowMap.autoUpdate = true;
            renderer.shadowMap.needsUpdate = true;
          }
          return true;
        }

        function syncOrbitControlsAfterFlight(): void {
          controls.enabled = true;
          const prevDamp = controls.enableDamping;
          controls.enableDamping = false;
          controls.update();
          controls.enableDamping = prevDamp;
        }

        function cancelCameraFlight(): void {
          if (!isAnimatingCamera) return;
          isAnimatingCamera = false;
          flightPosCurve = null;
          flightTargetCurve = null;
          setCanvasBlur(0);
          syncOrbitControlsAfterFlight();
        }

        function startSingleFlight(
          pos: THREE.Vector3,
          target: THREE.Vector3,
          preloadKey?: string,
          durationOverride?: number
        ): void {
          preloadDestinationAssets(preloadKey, pos, target);

          FLIGHT_START_POS.copy(camera.position);
          FLIGHT_GOAL_POS.copy(pos);
          FLIGHT_START_TARGET.copy(controls.target);
          FLIGHT_GOAL_TARGET.copy(target);
          flightPosCurve = null;
          flightTargetCurve = null;

          const posDist = FLIGHT_START_POS.distanceTo(FLIGHT_GOAL_POS);
          const tgtDist = FLIGHT_START_TARGET.distanceTo(FLIGHT_GOAL_TARGET);
          flightDist = Math.max(posDist, tgtDist * 1.25);

          if (flightDist < 0.05) {
            camera.position.copy(FLIGHT_GOAL_POS);
            controls.target.copy(FLIGHT_GOAL_TARGET);
            isAnimatingCamera = false;
            syncOrbitControlsAfterFlight();
            exitTravelQuality();
            requestRender();
            return;
          }

          flightDuration =
            typeof durationOverride === 'number'
              ? durationOverride
              : THREE.MathUtils.clamp(0.55 + flightDist * 0.009, 0.68, 1.45);
          flightElapsed = 0;
          flightNeedsStart = true;
          isAnimatingCamera = true;
          controls.enabled = false;
          enterTravelQuality();
          requestRender();
        }

        function startSequenceFlight(stops: FlightStop[]): void {
          if (stops.length === 0) return;
          if (stops.length === 1) {
            startSingleFlight(stops[0].pos, stops[0].target, stops[0].preloadKey);
            return;
          }

          for (const stop of stops) {
            preloadDestinationAssets(stop.preloadKey, stop.pos, stop.target);
          }

          const last = stops[stops.length - 1];
          FLIGHT_START_POS.copy(camera.position);
          FLIGHT_GOAL_POS.copy(last.pos);
          FLIGHT_START_TARGET.copy(controls.target);
          FLIGHT_GOAL_TARGET.copy(last.target);

          flightPosCurve = new THREE.CatmullRomCurve3(
            [camera.position.clone(), ...stops.map((s) => s.pos)],
            false,
            'catmullrom',
            0.35
          );
          flightTargetCurve = new THREE.CatmullRomCurve3(
            [controls.target.clone(), ...stops.map((s) => s.target)],
            false,
            'catmullrom',
            0.35
          );

          flightDist = flightPosCurve.getLength();
          flightDuration = THREE.MathUtils.clamp(1.25 + flightDist * 0.008, 1.45, 2.2);
          flightElapsed = 0;
          flightNeedsStart = true;
          isAnimatingCamera = true;
          controls.enabled = false;
          enterTravelQuality();
          requestRender();
        }

        // Cached overlay DOM state to avoid redundant style writes every frame
        const labelDomCache = new Map<string, { visible: boolean; tx: string }>();
        let gridWasHidden = false;

        function updateProjectedOverlays(): void {
          const w = container?.clientWidth || window.innerWidth;
          const h = container?.clientHeight || window.innerHeight;
          const showPlaceLabels = showLabelsRef.current && hasEnteredRef.current;
          const visSet = visibleIdsRef.current;

          for (let i = 0; i < CAMPUS_PLACES.length; i++) {
            const place = CAMPUS_PLACES[i];
            const el = labelRefs.current[place.id];
            if (!el) continue;

            const cacheKey = `p:${place.id}`;
            const cached = labelDomCache.get(cacheKey);

            if (!showPlaceLabels || !visSet.has(place.id)) {
              if (!cached || cached.visible) {
                el.style.opacity = '0';
                el.style.pointerEvents = 'none';
                labelDomCache.set(cacheKey, { visible: false, tx: '' });
              }
              continue;
            }

            const [wx, wz] = place.worldCenter;
            PROJ_VEC.set(wx, place.labelHeight, wz);
            PROJ_VEC.project(camera);
            if (PROJ_VEC.z > 1 || PROJ_VEC.z < -1) {
              if (!cached || cached.visible) {
                el.style.opacity = '0';
                el.style.pointerEvents = 'none';
                labelDomCache.set(cacheKey, { visible: false, tx: '' });
              }
              continue;
            }

            const sx = (PROJ_VEC.x * 0.5 + 0.5) * w;
            const sy = (-PROJ_VEC.y * 0.5 + 0.5) * h;
            if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) {
              if (!cached || cached.visible) {
                el.style.opacity = '0';
                el.style.pointerEvents = 'none';
                labelDomCache.set(cacheKey, { visible: false, tx: '' });
              }
            } else {
              const nextTx = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
              if (!cached || !cached.visible) {
                el.style.opacity = '1';
                el.style.pointerEvents = 'auto';
              }
              if (!cached || cached.tx !== nextTx) {
                el.style.transform = nextTx;
              }
              labelDomCache.set(cacheKey, { visible: true, tx: nextTx });
            }
          }

          // Project "You are here" badge above dropped live GPS pin
          const userGpsEl = userGpsLabelRef.current;
          if (userGpsEl) {
            if (!gpsUserGroup.visible || !hasEnteredRef.current) {
              userGpsEl.style.opacity = '0';
            } else {
              PROJ_VEC.set(gpsUserGroup.position.x, 4.15, gpsUserGroup.position.z);
              PROJ_VEC.project(camera);
              if (PROJ_VEC.z > 1 || PROJ_VEC.z < -1) {
                userGpsEl.style.opacity = '0';
              } else {
                const sx = (PROJ_VEC.x * 0.5 + 0.5) * w;
                const sy = (-PROJ_VEC.y * 0.5 + 0.5) * h;
                if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) {
                  userGpsEl.style.opacity = '0';
                } else {
                  userGpsEl.style.opacity = '1';
                  userGpsEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
                }
              }
            }
          }

          const showAxisBadges = showGridRef.current && hasEnteredRef.current;
          if (!showAxisBadges) {
            if (!gridWasHidden) {
              gridWasHidden = true;
              for (let i = 0; i < GRID_LABEL_SPECS.length; i++) {
                const spec = GRID_LABEL_SPECS[i];
                const el = gridLabelRefs.current[spec.key];
                if (!el) continue;
                const cacheKey = `g:${spec.key}`;
                const cached = labelDomCache.get(cacheKey);
                if (!cached || cached.visible) {
                  el.style.opacity = '0';
                  labelDomCache.set(cacheKey, { visible: false, tx: '' });
                }
              }
            }
            return;
          }

          gridWasHidden = false;
          for (let i = 0; i < GRID_LABEL_SPECS.length; i++) {
            const spec = GRID_LABEL_SPECS[i];
            const el = gridLabelRefs.current[spec.key];
            if (!el) continue;

            const cacheKey = `g:${spec.key}`;
            const cached = labelDomCache.get(cacheKey);

            PROJ_VEC.set(spec.x, 0.25, spec.z);
            PROJ_VEC.project(camera);
            if (PROJ_VEC.z > 1 || PROJ_VEC.z < -1) {
              if (!cached || cached.visible) {
                el.style.opacity = '0';
                labelDomCache.set(cacheKey, { visible: false, tx: '' });
              }
              continue;
            }
            const sx = (PROJ_VEC.x * 0.5 + 0.5) * w;
            const sy = (-PROJ_VEC.y * 0.5 + 0.5) * h;
            if (sx < -40 || sx > w + 40 || sy < -30 || sy > h + 30) {
              if (!cached || cached.visible) {
                el.style.opacity = '0';
                labelDomCache.set(cacheKey, { visible: false, tx: '' });
              }
            } else {
              const nextTx = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
              if (!cached || !cached.visible) {
                el.style.opacity = '1';
              }
              if (!cached || cached.tx !== nextTx) {
                el.style.transform = nextTx;
              }
              labelDomCache.set(cacheKey, { visible: true, tx: nextTx });
            }
          }
        }

        function waitSoftwareGlFence(done: () => void): void {
          const gl = renderer.getContext() as WebGL2RenderingContext | null;
          if (!gl || typeof gl.fenceSync !== 'function') {
            rafOrTimeoutId = window.setTimeout(done, 80);
            return;
          }
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) {
              if (sync) gl.deleteSync(sync);
              return;
            }
            if (sync && gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
              rafOrTimeoutId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              rafOrTimeoutId = window.setTimeout(done, 80);
            }
          };
          rafOrTimeoutId = window.setTimeout(poll, 5);
        }

        function requestRender(): void {
          if (disposed) return;
          if (frameScheduled) {
            extraFrameRequested = true;
            return;
          }
          frameScheduled = true;
          rafOrTimeoutId = requestAnimationFrame((now) => {
            if (disposed) return;
            extraFrameRequested = false;

            let dt: number;
            if (flightNeedsStart) {
              dt = 0;
              lastTime = now;
              flightNeedsStart = false;
            } else {
              dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
              lastTime = now;
            }
            avgFrameDt = avgFrameDt * 0.8 + dt * 0.2;

            let needsAnother = false;

            if (isAnimatingCamera) {
              flightElapsed = Math.min(flightDuration, flightElapsed + dt);
              const u = flightDuration > 0 ? flightElapsed / flightDuration : 1;
              const eased = easeInOutSmooth(u);

              if (flightPosCurve && flightTargetCurve) {
                flightPosCurve.getPoint(eased, camera.position);
                flightTargetCurve.getPoint(eased, controls.target);
              } else {
                camera.position.lerpVectors(FLIGHT_START_POS, FLIGHT_GOAL_POS, eased);
                controls.target.lerpVectors(FLIGHT_START_TARGET, FLIGHT_GOAL_TARGET, eased);
              }
              camera.lookAt(controls.target);
              camera.updateMatrixWorld();

              if (!isSoftwareGl && isTravelQuality && flightDist > 18 && avgFrameDt < 0.022) {
                const velNorm = (30 * u * u * (1 - u) * (1 - u)) / 1.875;
                setCanvasBlur(velNorm * 0.55);
              } else {
                setCanvasBlur(0);
              }

              if (u >= 1) {
                camera.position.copy(FLIGHT_GOAL_POS);
                controls.target.copy(FLIGHT_GOAL_TARGET);
                camera.lookAt(controls.target);
                isAnimatingCamera = false;
                flightPosCurve = null;
                flightTargetCurve = null;
                syncOrbitControlsAfterFlight();
                if (exitTravelQuality()) {
                  needsAnother = true;
                }
              } else {
                needsAnother = true;
              }
            } else {
              if (controls.update() && controls.enableDamping) {
                needsAnother = true;
              }
              if (!isUserInteracting && !needsAnother && isTravelQuality) {
                if (exitTravelQuality()) {
                  needsAnother = true;
                }
              }
            }

            if (!isAnimatingCamera && !isUserInteracting && followPending.lengthSq() > 0.0004) {
              const k = Math.min(1, dt * 6.5);
              followStepVec.copy(followPending).multiplyScalar(k);
              camera.position.add(followStepVec);
              controls.target.add(followStepVec);
              followPending.sub(followStepVec);
              needsAnother = true;
            }

            if (activeRouteCurve && routeArrows.length > 0) {
              if (!prefersReducedMotion) {
                routeArrowPhase = (routeArrowPhase + dt * 0.45) % 1;
                needsAnother = true;
              }
              const count = routeArrows.length;
              for (let i = 0; i < count; i++) {
                const u = (i + routeArrowPhase) / count;
                const arrow = routeArrows[i];
                activeRouteCurve.getPointAt(u, routeArrowPt);
                activeRouteCurve.getTangentAt(u, routeArrowTan);
                arrow.position.set(routeArrowPt.x, routeArrowPt.y + 0.34, routeArrowPt.z);
                arrow.rotation.y = Math.atan2(routeArrowTan.x, routeArrowTan.z);
                const edgeFade = Math.min(1, u / 0.08, (1 - u) / 0.08);
                const sc = 0.72 + 0.34 * edgeFade;
                arrow.scale.set(sc, sc, sc);
              }
            }

            renderer.render(scene, camera);
            updateProjectedOverlays();

            const finishFrame = () => {
              frameScheduled = false;
              if (extraFrameRequested || needsAnother) {
                requestRender();
              }
            };

            if (isSoftwareGl) {
              waitSoftwareGlFence(finishFrame);
            } else {
              finishFrame();
            }
          });
        }

        const handleControlChange = () => {
          if (!isAnimatingCamera) {
            requestRender();
          }
        };
        const handleControlStart = () => {
          isUserInteracting = true;
          followPending.set(0, 0, 0);
          cancelCameraFlight();
          enterTravelQuality();
        };
        const handleControlEnd = () => {
          isUserInteracting = false;
          requestRender();
        };
        controls.addEventListener('change', handleControlChange);
        controls.addEventListener('start', handleControlStart);
        controls.addEventListener('end', handleControlEnd);

        const raycaster = new THREE.Raycaster();
        const pointerNdc = new THREE.Vector2();
        let downPos = { x: 0, y: 0 };
        let lastHoverCheck = 0;

        const onPointerDown = (e: PointerEvent) => {
          downPos = { x: e.clientX, y: e.clientY };
          if (isAnimatingCamera) {
            cancelCameraFlight();
            enterTravelQuality();
            requestRender();
          }
        };

        const onWheel = () => {
          if (isAnimatingCamera) {
            cancelCameraFlight();
            enterTravelQuality();
            requestRender();
          }
        };

        const onPointerUp = (e: PointerEvent) => {
          if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
          if (isNavigatingRef.current) return;
          const rect = renderer.domElement.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObjects(placeGroups, true);
          if (hits.length > 0) {
            const hitId = findPlaceId(hits[0].object);
            if (hitId && visibleIdsRef.current.has(hitId)) {
              onSelectRef.current(hitId);
            }
          }
        };

        const onPointerMove = (e: PointerEvent) => {
          if (isAnimatingCamera || isUserInteracting) return;
          const now = performance.now();
          if (now - lastHoverCheck < 55 && !showGridRef.current) return;

          const rect = renderer.domElement.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);

          if (
            showGridRef.current &&
            coordReadoutRef.current &&
            raycaster.ray.intersectPlane(GROUND_PLANE, HOVER_HIT)
          ) {
            coordReadoutRef.current.textContent = `X: ${HOVER_HIT.x.toFixed(1)}   Y: ${HOVER_HIT.z.toFixed(1)}`;
          }

          if (isNavigatingRef.current) {
            renderer.domElement.style.cursor = 'grab';
            return;
          }
          if (now - lastHoverCheck < 55) return;
          lastHoverCheck = now;
          const hits = raycaster.intersectObjects(placeGroups, true);
          const hitId = hits.length > 0 ? findPlaceId(hits[0].object) : null;
          renderer.domElement.style.cursor =
            hitId && visibleIdsRef.current.has(hitId) ? 'pointer' : 'grab';
        };

        renderer.domElement.addEventListener('pointerdown', onPointerDown);
        renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
        renderer.domElement.addEventListener('pointerup', onPointerUp);
        renderer.domElement.addEventListener('pointermove', onPointerMove);

        const onResize = () => {
          if (!container) return;
          const w = container.clientWidth;
          const h = container.clientHeight;
          if (w && h) {
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            if (!hasEnteredRef.current) {
              const resizedIntro = getIntroCameraFrame(w / h);
              FLIGHT_GOAL_POS.set(...resizedIntro.goalPos);
              FLIGHT_GOAL_TARGET.set(...resizedIntro.target);
              if (!isAnimatingCamera) {
                camera.position.set(...resizedIntro.goalPos);
                controls.target.set(...resizedIntro.target);
                controls.update();
              }
            }
            requestRender();
          }
        };
        window.addEventListener('resize', onResize);

        const onContextLost = (e: Event) => {
          e.preventDefault();
          cancelAnimationFrame(rafOrTimeoutId);
        };
        const onContextRestored = () => {
          requestRender();
        };
        renderer.domElement.addEventListener('webglcontextlost', onContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

        apiRef.current = {
          flyTo: (pos, target, preloadKey, durationOverride) => {
            startSingleFlight(pos, target, preloadKey, durationOverride);
          },
          flySequence: (stops) => {
            startSequenceFlight(stops);
          },
          zoomBy: (factor) => {
            cancelCameraFlight();
            TMP_OFFSET.copy(camera.position).sub(controls.target);
            const dist = TMP_OFFSET.length();
            const nextDist = THREE.MathUtils.clamp(
              dist / factor,
              controls.minDistance,
              controls.maxDistance
            );
            TMP_OFFSET.setLength(nextDist);
            camera.position.copy(controls.target).add(TMP_OFFSET);
            controls.update();
            requestRender();
          },
          updateSelectionRing: (placeId) => {
            if (!placeId) {
              selectionRing.visible = false;
              requestRender();
              return;
            }
            const place = CAMPUS_PLACES.find((p) => p.id === placeId);
            if (!place) {
              selectionRing.visible = false;
              return;
            }
            const [wx, wz] = place.worldCenter;
            const scale =
              place.id === 'main'
                ? 11.2
                : place.id === 'ke' || place.id === 'mba'
                  ? 15
                  : place.id === 'cricket' || place.id === 'football'
                    ? 12.2
                    : place.id === 'chaya-peddika'
                      ? 3.2
                      : 9.2;
            selectionRing.position.set(wx, 0.22, wz);
            selectionRing.scale.set(scale, 1, scale);
            ringMat.color.set(PLACE_CATEGORIES[place.category].color);
            selectionRing.visible = true;
            requestRender();
          },
          updateGpsHighlightRing: (placeId) => {
            if (!placeId) {
              gpsHighlightRing.visible = false;
              requestRender();
              return;
            }
            const place = CAMPUS_PLACES.find((p) => p.id === placeId);
            if (!place) {
              gpsHighlightRing.visible = false;
              requestRender();
              return;
            }
            const [wx, wz] = place.worldCenter;
            const scale =
              place.id === 'main'
                ? 11.8
                : place.id === 'ke' || place.id === 'mba'
                  ? 15.6
                  : place.id === 'cricket' || place.id === 'football'
                    ? 12.8
                    : place.id === 'chaya-peddika'
                      ? 3.8
                      : 9.8;
            gpsHighlightRing.position.set(wx, 0.26, wz);
            gpsHighlightRing.scale.set(scale, 1, scale);
            gpsHighlightRing.visible = true;
            requestRender();
          },
          updateUserGpsMarker: (pos) => {
            if (!pos) {
              gpsUserGroup.visible = false;
              requestRender();
              return;
            }
            gpsUserGroup.visible = true;
            gpsUserGroup.position.set(pos.x, 0, pos.z);
            const accUnits =
              typeof pos.accuracyM === 'number' && Number.isFinite(pos.accuracyM)
                ? THREE.MathUtils.clamp(pos.accuracyM / 3.6, 1.4, 9)
                : 2.2;
            gpsAccCircle.scale.set(accUnits, 1, accUnits);
            requestRender();
          },
          updateRoute: (points, shouldReframe) => {
            while (routeGroup.children.length > 0) {
              const child = routeGroup.children[0] as THREE.Mesh;
              routeGroup.remove(child);
              if (child.geometry && child.geometry !== routeArrowGeo) {
                child.geometry.dispose();
              }
            }
            activeRouteCurve = null;
            routeArrows = [];

            if (!points || points.length < 2) {
              requestRender();
              return;
            }

            const curvePts = points.map(([x, y, z]) => new THREE.Vector3(x, y + 0.14, z));
            const curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.14);
            const totalLen = curve.getLength();
            if (totalLen < 0.25) {
              requestRender();
              return;
            }

            const tubularSegs = Math.max(20, Math.min(200, Math.round(totalLen * 3)));
            const casingMesh = new THREE.Mesh(
              new THREE.TubeGeometry(curve, tubularSegs, 0.36, 8, false),
              routeCasingMat
            );
            casingMesh.position.y = -0.04;
            routeGroup.add(casingMesh);

            const tubeMesh = new THREE.Mesh(
              new THREE.TubeGeometry(curve, tubularSegs, 0.24, 8, false),
              routeTubeMat
            );
            routeGroup.add(tubeMesh);

            // Minimal running forward chevron arrows along the yellow path
            const arrowCount = Math.max(2, Math.min(26, Math.floor(totalLen / 4.2)));
            activeRouteCurve = curve;
            for (let i = 0; i < arrowCount; i++) {
              const u = (i + routeArrowPhase) / arrowCount;
              const arrow = new THREE.Mesh(routeArrowGeo, routeArrowMat);
              curve.getPointAt(u, routeArrowPt);
              curve.getTangentAt(u, routeArrowTan);
              arrow.position.set(routeArrowPt.x, routeArrowPt.y + 0.34, routeArrowPt.z);
              arrow.rotation.y = Math.atan2(routeArrowTan.x, routeArrowTan.z);
              routeGroup.add(arrow);
              routeArrows.push(arrow);
            }

            // Only show a destination beacon; the moving emerald user marker serves as the source
            const [ex, ey, ez] = points[points.length - 1];
            const pinRingGeo = new THREE.TorusGeometry(0.85, 0.13, 8, 24);
            pinRingGeo.rotateX(Math.PI / 2);

            const destRing = new THREE.Mesh(pinRingGeo, destPinMat);
            destRing.position.set(ex, ey + 0.12, ez);
            routeGroup.add(destRing);

            const destPole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.14, 0.14, 3.2, 10),
              destPinMat
            );
            destPole.position.set(ex, ey + 1.7, ez);
            routeGroup.add(destPole);

            const destGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), destPinMat);
            destGem.position.set(ex, ey + 3.5, ez);
            routeGroup.add(destGem);

            if (shouldReframe && hasEnteredRef.current) {
              const [sx, sy, sz] = points[0];
              const [nx, , nz] = points[1];
              const dirLen = Math.hypot(nx - sx, nz - sz) || 1;
              const dx = (nx - sx) / dirLen;
              const dz = (nz - sz) / dirLen;
              TMP_TARGET.set(sx + dx * 3.5, sy + 1.2, sz + dz * 3.5);
              TMP_POS.set(sx - dx * 13.5, sy + 15.5, sz - dz * 13.5);
              startSingleFlight(TMP_POS, TMP_TARGET);
            } else {
              requestRender();
            }
          },
          updatePdrMarker: (pos, headingDeg, followCamera) => {
            if (!pos) {
              pdrGroup.visible = false;
              lastPdrPos = null;
              followPending.set(0, 0, 0);
              requestRender();
              return;
            }
            if (followCamera && lastPdrPos && !isUserInteracting && !isAnimatingCamera) {
              const dx = pos[0] - lastPdrPos.x;
              const dz = pos[2] - lastPdrPos.z;
              const stepDist = Math.hypot(dx, dz);
              if (stepDist > 0.01 && stepDist < 12) {
                followPending.x += dx;
                followPending.z += dz;
              }
            }
            if (!lastPdrPos) {
              lastPdrPos = new THREE.Vector3(pos[0], pos[1], pos[2]);
            } else {
              lastPdrPos.set(pos[0], pos[1], pos[2]);
            }
            pdrGroup.visible = true;
            pdrGroup.position.set(pos[0], pos[1], pos[2]);
            pdrGroup.rotation.y = -THREE.MathUtils.degToRad(headingDeg);
            requestRender();
          },
          setGridVisible: (visible) => {
            gridGroup.visible = visible;
            requestRender();
          },
          requestRender,
        };

        requestRender();

        return () => {
          disposed = true;
          cancelAnimationFrame(rafOrTimeoutId);
          clearTimeout(rafOrTimeoutId);
          window.removeEventListener('resize', onResize);
          controls.removeEventListener('change', handleControlChange);
          controls.removeEventListener('start', handleControlStart);
          controls.removeEventListener('end', handleControlEnd);
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('wheel', onWheel);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

          controls.dispose();
          disposeObjectSubtree(envGroup);
          placeGroups.forEach((g) => disposeObjectSubtree(g));
          palette.dispose();
          ringGeo.dispose();
          ringMat.dispose();
          gpsHighlightMat.dispose();
          gpsAccGeo.dispose();
          gpsAccMat.dispose();
          gpsOuterGeo.dispose();
          gpsOuterMat.dispose();
          gpsStemGeo.dispose();
          gpsStemMat.dispose();
          gpsPinGeo.dispose();
          gpsPinMat.dispose();

          while (routeGroup.children.length > 0) {
            const child = routeGroup.children[0] as THREE.Mesh;
            routeGroup.remove(child);
            if (child.geometry && child.geometry !== routeArrowGeo) {
              child.geometry.dispose();
            }
          }
          routeCasingMat.dispose();
          routeTubeMat.dispose();
          routeArrowGeo.dispose();
          routeArrowMat.dispose();
          startPinMat.dispose();
          destPinMat.dispose();
          pdrRingGeo.dispose();
          pdrRingMat.dispose();
          pdrBodyGeo.dispose();
          pdrBodyMat.dispose();
          pdrConeGeo.dispose();
          pdrConeMat.dispose();

          gridGeo.dispose();
          gridMat.dispose();
          xAxisGeo.dispose();
          xAxisMat.dispose();
          yAxisGeo.dispose();
          yAxisMat.dispose();
          envRT.dispose();
          renderer.dispose();

          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
          apiRef.current = null;
        };
      }, []);

      useEffect(() => {
        apiRef.current?.updateSelectionRing(selectedId);
      }, [selectedId]);

      useEffect(() => {
        const shouldReframe = Boolean(
          routePoints && routePoints.length >= 2 && routeKey && routeKey !== lastFramedRouteKeyRef.current
        );
        lastFramedRouteKeyRef.current = routePoints && routePoints.length >= 2 ? routeKey : null;
        apiRef.current?.updateRoute(routePoints, shouldReframe);
      }, [routeKey, routePoints]);

      useEffect(() => {
        apiRef.current?.updatePdrMarker(pdrWorldPos, pdrHeadingDeg, followPdr);
      }, [followPdr, pdrHeadingDeg, pdrWorldPos]);

      useEffect(() => {
        apiRef.current?.updateUserGpsMarker(userGpsPos);
      }, [userGpsPos]);

      useEffect(() => {
        apiRef.current?.updateGpsHighlightRing(gpsDetectedPlaceId);
      }, [gpsDetectedPlaceId]);

      useEffect(() => {
        apiRef.current?.requestRender();
      }, [visibleIds, showLabels, hasEntered]);

      useEffect(() => {
        apiRef.current?.setGridVisible(showGrid && hasEntered);
      }, [showGrid, hasEntered]);

      return (
        <div className="relative w-full h-full overflow-hidden">
          <div
            ref={containerRef}
            className="absolute inset-0 w-full h-full"
            aria-label="Interactive 3D map of RSET campus"
          />

          {/* Projected coordinate grid labels */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden z-9">
            {GRID_LABEL_SPECS.map((spec) => (
              <span
                key={spec.key}
                ref={(el) => {
                  gridLabelRefs.current[spec.key] = el;
                }}
                className={`absolute left-0 top-0 will-change-transform px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold whitespace-nowrap shadow-xs ${
                  spec.axis === 'x'
                    ? 'bg-red-600/90 text-white'
                    : spec.axis === 'y'
                      ? 'bg-blue-600/90 text-white'
                      : 'bg-slate-900 text-white'
                }`}
                style={{ opacity: 0 }}
              >
                {spec.label}
              </span>
            ))}
          </div>

          {/* Live cursor ground coordinate readout */}
          {showGrid && hasEntered && (
            <div
              ref={coordReadoutRef}
              className="pointer-events-none fixed top-4 right-4 z-15 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-mono font-semibold shadow-md border border-white/15"
            >
              X: 0.0 {'\u00A0'} Y: 0.0
            </div>
          )}

          {/* 3D-projected clickable place labels */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
            {CAMPUS_PLACES.map((place) => {
              const isSelected = selectedId === place.id;
              const cat = PLACE_CATEGORIES[place.category];
              return (
                <button
                  key={place.id}
                  ref={(el) => {
                    labelRefs.current[place.id] = el;
                  }}
                  type="button"
                  onClick={() => onSelectPlace(place.id)}
                  className={`absolute left-0 top-0 will-change-transform flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 shadow-sm ${
                    isSelected
                      ? 'bg-slate-900 text-white border border-red-400 dark:bg-white dark:text-slate-900'
                      : 'bg-white/94 text-slate-900 border border-slate-900/12 hover:bg-white dark:bg-slate-900/92 dark:text-slate-100 dark:border-white/15 dark:hover:bg-slate-900'
                  }`}
                  style={{ opacity: 0 }}
                >
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                  <span>{place.name}</span>
                </button>
              );
            })}
          </div>

          {/* Projected live GPS "You are here" badge */}
          <div className="pointer-events-none fixed inset-0 overflow-hidden z-12">
            <div
              ref={userGpsLabelRef}
              className="absolute left-0 top-0 will-change-transform px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 text-[11px] font-bold whitespace-nowrap shadow-xl border-2 border-white"
              style={{ opacity: 0 }}
            >
              You are here
            </div>
          </div>
        </div>
      );
    }
  )
);

