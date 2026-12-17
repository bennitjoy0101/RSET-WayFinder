import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  CAMPUS_PLACES,
  CATEGORIES,
  type CameraPresetId,
  type CampusPlace,
} from '../data/campusData';
import { createCampusMaterials } from '../scene/materials';
import { createMainBuildingGroup } from '../scene/mainBuilding';
import { createOtherCampusBuildings } from '../scene/campusBuildings';
import { createCampusEnvironment } from '../scene/campusEnvironment';

export interface CampusViewportHandle {
  flyToPlace: (placeId: string) => void;
  flyToPreset: (presetId: CameraPresetId) => void;
  enterThroughGate: () => void;
  zoomBy: (factor: number) => void;
}

interface CampusViewportProps {
  selectedId: string | null;
  visibleIds: Set<string>;
  showLabels: boolean;
  showGrid: boolean;
  hasEntered: boolean;
  routePoints: [number, number, number][] | null;
  onSelectPlace: (id: string) => void;
}

const _projVec = new THREE.Vector3();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hoverPt = new THREE.Vector3();

interface AxisTick {
  key: string;
  label: string;
  axis: 'x' | 'y' | 'origin';
  x: number;
  z: number;
}

const AXIS_TICKS: AxisTick[] = [
  { key: 'origin', label: '0, 0', axis: 'origin', x: 0, z: 0 },
  ...[-60, -50, -40, -30, -20, -10, 10, 20, 30, 40, 50, 60].map((v) => ({
    key: `x_${v}`,
    label: `X ${v}`,
    axis: 'x' as const,
    x: v,
    z: 0,
  })),
  ...[-50, -40, -30, -20, -10, 10, 20, 30, 40].map((v) => ({
    key: `y_${v}`,
    label: `Y ${v}`,
    axis: 'y' as const,
    x: 0,
    z: v,
  })),
];

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function findPlaceId(obj: THREE.Object3D | null): string | null {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (typeof curr.userData?.placeId === 'string') {
      return curr.userData.placeId;
    }
    curr = curr.parent;
  }
  return null;
}

export const CampusViewport = forwardRef<CampusViewportHandle, CampusViewportProps>(
  function CampusViewport(
    {
      selectedId,
      visibleIds,
      showLabels,
      showGrid,
      hasEntered,
      routePoints,
      onSelectPlace,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
    const tickRefs = useRef<Record<string, HTMLSpanElement | null>>({});
    const coordReadoutRef = useRef<HTMLDivElement | null>(null);

    // Stable refs for callbacks & active props inside Three.js closures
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

    const controllerRef = useRef<{
      flyTo: (pos: THREE.Vector3, target: THREE.Vector3) => void;
      flySequence: (steps: { pos: THREE.Vector3; target: THREE.Vector3 }[]) => void;
      zoomBy: (factor: number) => void;
      updateSelectionRing: (id: string | null) => void;
      updateRoute: (pts: [number, number, number][] | null) => void;
      setGridVisible: (visible: boolean) => void;
      requestRender: () => void;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      flyToPlace: (placeId: string) => {
        const place = CAMPUS_PLACES.find((p) => p.id === placeId);
        if (!place || !controllerRef.current) return;
        const [wx, wz] = place.worldCenter;
        const target = new THREE.Vector3(wx, place.isFlat ? 0.5 : 3.2, wz);
        const pos = new THREE.Vector3(
          wx + place.cameraOffset[0],
          place.cameraOffset[1],
          wz + place.cameraOffset[2],
        );
        controllerRef.current.flyTo(pos, target);
      },
      flyToPreset: (presetId: CameraPresetId) => {
        const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
        if (!preset || !controllerRef.current) return;
        controllerRef.current.flyTo(
          new THREE.Vector3(...preset.position),
          new THREE.Vector3(...preset.target),
        );
      },
      enterThroughGate: () => {
        if (!controllerRef.current) return;
        const overview = CAMERA_PRESETS[0];
        controllerRef.current.flySequence([
          {
            pos: new THREE.Vector3(30, 5.2, 33.5),
            target: new THREE.Vector3(30, 2.2, 16),
          },
          {
            pos: new THREE.Vector3(...overview.position),
            target: new THREE.Vector3(...overview.target),
          },
        ]);
      },
      zoomBy: (factor: number) => {
        controllerRef.current?.zoomBy(factor);
      },
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
      );
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const darkSky = new THREE.Color(0x101c28);
      scene.background = darkSky;
      scene.fog = new THREE.FogExp2(0x101c28, 0.0028);

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(
        38,
        container.clientWidth / container.clientHeight,
        0.5,
        650,
      );
      // Greet the visitor facing the Main Gate from Rajagiri Valley Road
      camera.position.set(31.6, 7.6, 62.0);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(30, 3.2, 38);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.minDistance = 12;
      controls.maxDistance = 165;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.minPolarAngle = 0.14;
      controls.screenSpacePanning = false;
      controls.update();

      // Always-on twilight evening lighting: balanced even sky fill + warm side sun for gentle shadows
      const hemiLight = new THREE.HemisphereLight(0x7898b8, 0x2c3a32, 0.8);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xffd6a6, 1.32);
      // Low evening sun from the West-Southwest side (~20° elevation) casting gentle side shadows
      sunLight.position.set(-95, 36, 42);
      sunLight.castShadow = !isSoftwareGl;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 20;
      sunLight.shadow.camera.far = 260;
      sunLight.shadow.camera.left = -95;
      sunLight.shadow.camera.right = 95;
      sunLight.shadow.camera.top = 75;
      sunLight.shadow.camera.bottom = -75;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.035;
      scene.add(sunLight);

      // Gentle opposite-side sky fill so shadowed facades remain evenly legible
      const rimLight = new THREE.DirectionalLight(0x9bc4f2, 0.48);
      rimLight.position.set(68, 48, -42);
      scene.add(rimLight);

      // Scene content (always dark/evening palette)
      const mats = createCampusMaterials(renderer, isSoftwareGl, true);
      const envGroup = createCampusEnvironment(mats, true);
      scene.add(envGroup);

      const clickableRoots: THREE.Group[] = [];
      const mainBldg = createMainBuildingGroup(mats);
      mainBldg.position.set(0, 0, 10);
      scene.add(mainBldg);
      clickableRoots.push(mainBldg);

      const others = createOtherCampusBuildings(mats);
      others.forEach((b) => {
        scene.add(b);
        clickableRoots.push(b);
      });

      // Ground selection indicator ring
      const selRingGeo = new THREE.RingGeometry(1.0, 1.18, 48);
      selRingGeo.rotateX(-Math.PI / 2);
      const selRingMat = new THREE.MeshBasicMaterial({
        color: 0xd4483b,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const selRing = new THREE.Mesh(selRingGeo, selRingMat);
      selRing.visible = false;
      selRing.position.y = 0.22;
      scene.add(selRing);

      // 3D Walking Navigation Path group & shared route materials
      const routeGroup = new THREE.Group();
      scene.add(routeGroup);
      const routeTubeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.95,
        roughness: 0.3,
        metalness: 0.1,
      });
      const routeDotMat = new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.1,
        roughness: 0.25,
      });
      const startBeaconMat = new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x16a34a,
        emissiveIntensity: 0.85,
        roughness: 0.3,
      });
      const endBeaconMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.95,
        roughness: 0.3,
      });

      // Temporary X / Y Reference Grid & Axes
      const gridGroup = new THREE.Group();
      gridGroup.visible = showGridRef.current;

      const gridVerts: number[] = [];
      for (let x = -60; x <= 60; x += 10) {
        if (x === 0) continue;
        gridVerts.push(x, 0.14, -52, x, 0.14, 44);
      }
      for (let z = -50; z <= 40; z += 10) {
        if (z === 0) continue;
        gridVerts.push(-64, 0.14, z, 64, 0.14, z);
      }
      const gridGeo = new THREE.BufferGeometry();
      gridGeo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(gridVerts, 3),
      );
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

      // Pre-warm shaders on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Camera transition state (supports gentle welcome push-in + multi-waypoint gate fly-through)
      let isAnimatingCamera = !hasEnteredRef.current;
      const desiredCamPos = new THREE.Vector3(30, 5.8, 54.5);
      const desiredTarget = new THREE.Vector3(30, 3.2, 38);
      let flightQueue: { pos: THREE.Vector3; target: THREE.Vector3 }[] = [];
      let flightLambda = 3.2;
      let lastTime = performance.now();

      // On-demand render scheduler with afterDraw pacing on software WebGL
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      function updateProjectedLabels() {
        const w = container?.clientWidth || window.innerWidth;
        const h = container?.clientHeight || window.innerHeight;
        const show = showLabelsRef.current && hasEnteredRef.current;
        const vis = visibleIdsRef.current;

        CAMPUS_PLACES.forEach((place) => {
          const btn = labelRefs.current[place.id];
          if (!btn) return;
          if (!show || !vis.has(place.id)) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            return;
          }
          const [wx, wz] = place.worldCenter;
          _projVec.set(wx, place.labelHeight, wz);
          _projVec.project(camera);

          if (_projVec.z > 1 || _projVec.z < -1) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            return;
          }

          const sx = (_projVec.x * 0.5 + 0.5) * w;
          const sy = (-_projVec.y * 0.5 + 0.5) * h;

          if (sx < -60 || sx > w + 60 || sy < -40 || sy > h + 40) {
            btn.style.opacity = '0';
            btn.style.pointerEvents = 'none';
            return;
          }

          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
          btn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
        });

        const gridOn = showGridRef.current && hasEnteredRef.current;
        AXIS_TICKS.forEach((tick) => {
          const el = tickRefs.current[tick.key];
          if (!el) return;
          if (!gridOn) {
            el.style.opacity = '0';
            return;
          }
          _projVec.set(tick.x, 0.25, tick.z);
          _projVec.project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) {
            el.style.opacity = '0';
            return;
          }
          const sx = (_projVec.x * 0.5 + 0.5) * w;
          const sy = (-_projVec.y * 0.5 + 0.5) * h;
          if (sx < -40 || sx > w + 40 || sy < -30 || sy > h + 30) {
            el.style.opacity = '0';
            return;
          }
          el.style.opacity = '1';
          el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
        });
      }

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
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
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          let keepGoing = false;
          if (isAnimatingCamera) {
            const lambda = isSoftwareGl ? Math.max(8, flightLambda * 1.6) : flightLambda;
            camera.position.x = THREE.MathUtils.damp(
              camera.position.x,
              desiredCamPos.x,
              lambda,
              dt,
            );
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              desiredCamPos.y,
              lambda,
              dt,
            );
            camera.position.z = THREE.MathUtils.damp(
              camera.position.z,
              desiredCamPos.z,
              lambda,
              dt,
            );
            controls.target.x = THREE.MathUtils.damp(
              controls.target.x,
              desiredTarget.x,
              lambda,
              dt,
            );
            controls.target.y = THREE.MathUtils.damp(
              controls.target.y,
              desiredTarget.y,
              lambda,
              dt,
            );
            controls.target.z = THREE.MathUtils.damp(
              controls.target.z,
              desiredTarget.z,
              lambda,
              dt,
            );

            const hasNextWaypoint = flightQueue.length > 0;
            const posThreshold = hasNextWaypoint ? 4.2 : 0.08;
            const targetThreshold = hasNextWaypoint ? 3.5 : 0.05;

            if (
              camera.position.distanceTo(desiredCamPos) < posThreshold &&
              controls.target.distanceTo(desiredTarget) < targetThreshold
            ) {
              if (hasNextWaypoint) {
                const next = flightQueue.shift()!;
                desiredCamPos.copy(next.pos);
                desiredTarget.copy(next.target);
                flightLambda = 3.4;
                keepGoing = true;
              } else {
                camera.position.copy(desiredCamPos);
                controls.target.copy(desiredTarget);
                isAnimatingCamera = false;
              }
            } else {
              keepGoing = true;
            }
          }

          const controlsChanged = controls.update();
          if (controlsChanged && controls.enableDamping) {
            keepGoing = true;
          }

          renderer.render(scene, camera);
          updateProjectedLabels();

          const done = () => {
            renderBusy = false;
            if (renderDirty || keepGoing) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      controls.addEventListener('change', requestRender);
      controls.addEventListener('start', () => {
        isAnimatingCamera = false;
        flightQueue = [];
      });

      // Pointer picking (click vs drag)
      const raycaster = new THREE.Raycaster();
      const mouse = new THREE.Vector2();
      let downPos = { x: 0, y: 0 };
      let lastHoverCheck = 0;

      const onPointerDown = (e: PointerEvent) => {
        downPos = { x: e.clientX, y: e.clientY };
      };

      const onPointerUp = (e: PointerEvent) => {
        const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
        if (moved > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);
        const hits = raycaster.intersectObjects(clickableRoots, true);
        if (hits.length > 0) {
          const pid = findPlaceId(hits[0].object);
          if (pid && visibleIdsRef.current.has(pid)) {
            onSelectRef.current(pid);
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const now = performance.now();
        const rect = renderer.domElement.getBoundingClientRect();
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(mouse, camera);

        if (showGridRef.current && coordReadoutRef.current) {
          const hit = raycaster.ray.intersectPlane(_groundPlane, _hoverPt);
          if (hit) {
            coordReadoutRef.current.textContent = `X: ${_hoverPt.x.toFixed(1)}   Y: ${_hoverPt.z.toFixed(1)}`;
          }
        }

        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;
        const hits = raycaster.intersectObjects(clickableRoots, true);
        const pid = hits.length > 0 ? findPlaceId(hits[0].object) : null;
        renderer.domElement.style.cursor =
          pid && visibleIdsRef.current.has(pid) ? 'pointer' : 'grab';
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointermove', onPointerMove);

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };
      window.addEventListener('resize', onResize);

      const onContextLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(frameId);
      };
      const onContextRestored = () => {
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener(
        'webglcontextrestored',
        onContextRestored,
      );

      controllerRef.current = {
        flyTo: (pos, target) => {
          flightQueue = [];
          flightLambda = 6.2;
          desiredCamPos.copy(pos);
          desiredTarget.copy(target);
          lastTime = performance.now();
          isAnimatingCamera = true;
          requestRender();
        },
        flySequence: (steps) => {
          if (steps.length === 0) return;
          const [first, ...rest] = steps;
          flightQueue = rest;
          flightLambda = 4.6;
          desiredCamPos.copy(first.pos);
          desiredTarget.copy(first.target);
          lastTime = performance.now();
          isAnimatingCamera = true;
          requestRender();
        },
        zoomBy: (factor) => {
          isAnimatingCamera = false;
          const offset = camera.position.clone().sub(controls.target);
          const dist = offset.length();
          const nextDist = THREE.MathUtils.clamp(
            dist / factor,
            controls.minDistance,
            controls.maxDistance,
          );
          offset.setLength(nextDist);
          camera.position.copy(controls.target).add(offset);
          controls.update();
          requestRender();
        },
        updateSelectionRing: (id) => {
          if (!id) {
            selRing.visible = false;
            requestRender();
            return;
          }
          const place = CAMPUS_PLACES.find((p) => p.id === id);
          if (!place) {
            selRing.visible = false;
            return;
          }
          const [wx, wz] = place.worldCenter;
          const rad =
            place.id === 'main'
              ? 11.2
              : place.id === 'ke' || place.id === 'mba'
                ? 15.0
                : place.id === 'cricket' || place.id === 'football'
                  ? 12.2
                  : place.id === 'chaya-peddika'
                    ? 3.2
                    : 9.2;
          selRing.position.set(wx, 0.22, wz);
          selRing.scale.set(rad, 1, rad);
          selRingMat.color.set(CATEGORIES[place.category].color);
          selRing.visible = true;
          requestRender();
        },
        updateRoute: (pts) => {
          while (routeGroup.children.length > 0) {
            const child = routeGroup.children[0] as THREE.Mesh;
            routeGroup.remove(child);
            if (child.geometry) child.geometry.dispose();
          }

          if (!pts || pts.length < 2) {
            requestRender();
            return;
          }

          const vectors = pts.map(
            ([x, y, z]) => new THREE.Vector3(x, y + 0.08, z),
          );
          const curve = new THREE.CatmullRomCurve3(
            vectors,
            false,
            'catmullrom',
            0.18,
          );
          const totalLen = curve.getLength();
          const segs = Math.max(24, Math.min(220, Math.round(totalLen * 3)));

          const tubeGeo = new THREE.TubeGeometry(curve, segs, 0.22, 8, false);
          const tubeMesh = new THREE.Mesh(tubeGeo, routeTubeMat);
          routeGroup.add(tubeMesh);

          // Glowing stepping beads along the walking path
          const dotCount = Math.max(4, Math.floor(totalLen / 3.0));
          const dotGeo = new THREE.SphereGeometry(0.28, 10, 8);
          for (let i = 1; i < dotCount; i++) {
            const pt = curve.getPointAt(i / dotCount);
            const dot = new THREE.Mesh(dotGeo, routeDotMat);
            dot.position.set(pt.x, pt.y + 0.14, pt.z);
            routeGroup.add(dot);
          }

          // Start (green) & Destination (amber) beacons
          const [sx, sy, sz] = pts[0];
          const [ex, ey, ez] = pts[pts.length - 1];

          const ringGeo = new THREE.TorusGeometry(0.85, 0.13, 8, 24);
          ringGeo.rotateX(Math.PI / 2);

          const startRing = new THREE.Mesh(ringGeo, startBeaconMat);
          startRing.position.set(sx, sy + 0.12, sz);
          routeGroup.add(startRing);

          const startPin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 2.8, 10),
            startBeaconMat,
          );
          startPin.position.set(sx, sy + 1.5, sz);
          routeGroup.add(startPin);

          const startCap = new THREE.Mesh(
            new THREE.SphereGeometry(0.42, 14, 12),
            startBeaconMat,
          );
          startCap.position.set(sx, sy + 3.05, sz);
          routeGroup.add(startCap);

          const endRing = new THREE.Mesh(ringGeo.clone(), endBeaconMat);
          endRing.position.set(ex, ey + 0.12, ez);
          routeGroup.add(endRing);

          const endPin = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 3.2, 10),
            endBeaconMat,
          );
          endPin.position.set(ex, ey + 1.7, ez);
          routeGroup.add(endPin);

          const endCap = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.54, 0),
            endBeaconMat,
          );
          endCap.position.set(ex, ey + 3.5, ez);
          routeGroup.add(endCap);

          // Smoothly frame the entire walking path if user has entered campus
          if (hasEnteredRef.current) {
            const box = new THREE.Box3().setFromPoints(vectors);
            const center = new THREE.Vector3();
            const size = new THREE.Vector3();
            box.getCenter(center);
            box.getSize(size);
            const span = Math.max(22, Math.hypot(size.x, size.z));
            const target = new THREE.Vector3(center.x, 1.5, center.z);
            const camPos = new THREE.Vector3(
              center.x + span * 0.42,
              Math.min(72, Math.max(20, span * 0.72)),
              center.z + span * 0.85,
            );
            flightQueue = [];
            flightLambda = 5.4;
            desiredCamPos.copy(camPos);
            desiredTarget.copy(target);
            lastTime = performance.now();
            isAnimatingCamera = true;
          }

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
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener(
          'webglcontextrestored',
          onContextRestored,
        );
        controls.dispose();
        mats.dispose();
        selRingGeo.dispose();
        selRingMat.dispose();
        while (routeGroup.children.length > 0) {
          const child = routeGroup.children[0] as THREE.Mesh;
          routeGroup.remove(child);
          if (child.geometry) child.geometry.dispose();
        }
        routeTubeMat.dispose();
        routeDotMat.dispose();
        startBeaconMat.dispose();
        endBeaconMat.dispose();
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
        controllerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Sync selection ring & label reprojection when filters/selection change
    useEffect(() => {
      controllerRef.current?.updateSelectionRing(selectedId);
    }, [selectedId]);

    useEffect(() => {
      controllerRef.current?.updateRoute(routePoints);
    }, [routePoints]);

    useEffect(() => {
      controllerRef.current?.requestRender();
    }, [visibleIds, showLabels, hasEntered]);

    useEffect(() => {
      controllerRef.current?.setGridVisible(showGrid && hasEntered);
    }, [showGrid, hasEntered]);

    return (
      <div className="relative w-full h-full overflow-hidden">
        {/* Isolated WebGL mount container */}
        <div
          ref={mountRef}
          className="absolute inset-0 w-full h-full"
          aria-label="Interactive 3D map of RSET campus"
        />

        {/* Temporary X / Y axis tick markers */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-9">
          {AXIS_TICKS.map((tick) => (
            <span
              key={tick.key}
              ref={(el) => {
                tickRefs.current[tick.key] = el;
              }}
              className={`absolute left-0 top-0 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold whitespace-nowrap shadow-xs ${
                tick.axis === 'x'
                  ? 'bg-red-600/90 text-white'
                  : tick.axis === 'y'
                    ? 'bg-blue-600/90 text-white'
                    : 'bg-slate-900 text-white'
              }`}
              style={{ opacity: 0 }}
            >
              {tick.label}
            </span>
          ))}
        </div>

        {/* Live cursor coordinate readout when grid is enabled */}
        {showGrid && hasEntered && (
          <div
            ref={coordReadoutRef}
            className="pointer-events-none fixed top-4 right-4 z-15 px-3 py-1.5 rounded-lg bg-slate-900/90 text-white text-xs font-mono font-semibold shadow-md border border-white/15"
          >
            X: 0.0 &nbsp; Y: 0.0
          </div>
        )}

        {/* 3D-projected semantic DOM labels */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-10">
          {CAMPUS_PLACES.map((place: CampusPlace) => {
            const isSelected = selectedId === place.id;
            const cat = CATEGORIES[place.category];
            return (
              <button
                key={place.id}
                ref={(el) => {
                  labelRefs.current[place.id] = el;
                }}
                type="button"
                onClick={() => onSelectPlace(place.id)}
                className={`absolute left-0 top-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 shadow-sm ${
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
      </div>
    );
  },
);
