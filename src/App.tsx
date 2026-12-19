import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  FastForward,
  Flag,
  Footprints,
  Grid3x3,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BlenderCampusScene,
  BlenderCampusSceneHandle,
} from './components/BlenderCampusScene';
import { FloorPlanView } from './components/FloorPlanView';
import { MainBuildingFloorsModal } from './components/MainBuildingFloorsModal';
import {
  CAMERA_PRESETS,
  CAMPUS_PLACES,
  CameraPreset,
  PLACE_CATEGORIES,
  WALK_NODES,
} from './data/explorerCampus';
import {
  EXPLORER_PLACE_TO_BUILDING,
  FloorRoomBox,
  FloorSkybridge,
  FloorStaircase,
  getBuildingFloorPlan,
  getBuildingFloorRange,
} from './data/floorPlans';
import {
  ALL_NAV_ENDPOINTS,
  NavEndpoint,
  PDR_STRIDE_METERS,
  computePdrNavigationPlan,
  evaluatePdrState,
  filterNavEndpoints,
  findNavEndpointById,
} from './utils/pdrNavigator';
import {
  DetectedBuildingMatch,
  computeAffineAlignment,
  detectUserBuilding,
  gpsToMapPosition,
  isPointInsideCampus,
} from './utils/gpsAlignment';

type ActivePanel = 'places' | 'navigate' | null;
type PickMode = 'source' | 'destination' | null;

interface CampusEventItem {
  id: string;
  title: string;
  destinationId: string;
  venueLabel: string;
}

const CAMPUS_EVENTS: CampusEventItem[] = [
  {
    id: 'evt_campus_uncharted',
    title: 'Campus Uncharted',
    destinationId: 'room:rm_main_lh15',
    venueLabel: 'LH - 15 · Main Building, 2nd Floor',
  },
];

export default function App() {
  const sceneRef = useRef<BlenderCampusSceneHandle>(null);
  const srcInputRef = useRef<HTMLInputElement>(null);
  const srcBlurTimerRef = useRef<number | null>(null);
  const mainZoomTimerRef = useRef<number | null>(null);
  const arrivedMainRef = useRef(false);
  const topLeftPanelRef = useRef<HTMLDivElement | null>(null);
  const eventsPanelRef = useRef<HTMLDivElement | null>(null);

  const [hasEntered, setHasEntered] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPreset['id']>('isometric');
  const [showGrid, setShowGrid] = useState(false);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [mainFloorsOpen, setMainFloorsOpen] = useState(false);

  // Navigation endpoints (can be outdoor places, building floors, or lecture halls)
  const [srcId, setSrcId] = useState('');
  const [dstId, setDstId] = useState('');
  const [srcQuery, setSrcQuery] = useState('');
  const [dstQuery, setDstQuery] = useState('');
  const [srcDropdownOpen, setSrcDropdownOpen] = useState(false);
  const [dstDropdownOpen, setDstDropdownOpen] = useState(false);
  const [pickMode, setPickMode] = useState<PickMode>(null);
  const [eventsOpen, setEventsOpen] = useState(false);

  // Dismiss Events card when clicking or tapping anywhere outside
  useEffect(() => {
    if (!eventsOpen) return;
    const handlePointerDownOutside = (e: PointerEvent) => {
      const container = eventsPanelRef.current;
      if (!container || container.contains(e.target as Node)) return;
      setEventsOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
    };
  }, [eventsOpen]);

  // Dismiss Navigate / Where are you / Places dropdowns when clicking or tapping anywhere outside
  useEffect(() => {
    if (!activePanel || pickMode) return;
    const handlePointerDownOutside = (e: PointerEvent) => {
      const container = topLeftPanelRef.current;
      if (!container || container.contains(e.target as Node)) return;
      setSrcDropdownOpen(false);
      setDstDropdownOpen(false);
      setActivePanel(null);
    };
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
    };
  }, [activePanel, pickMode]);

  // PDR (Pedestrian Dead Reckoning) navigation state
  const [pdrProgressM, setPdrProgressM] = useState(0);
  const [pdrAutoWalk, setPdrAutoWalk] = useState(false);
  const [manualIndoorOverride, setManualIndoorOverride] = useState<{
    buildingId: string;
    floor: number;
    x: number;
    y: number;
    headingDeg: number;
    extraSteps: number;
  } | null>(null);
  const [floorPlanMinimized, setFloorPlanMinimized] = useState(false);
  const [headerBubbleExpanded, setHeaderBubbleExpanded] = useState(false);
  const [fastWalk, setFastWalk] = useState(false);
  const [enteredBuildingForRoute, setEnteredBuildingForRoute] = useState(false);
  const [pendingEntryPlaceId, setPendingEntryPlaceId] = useState<string | null>(null);
  const [arrivedNotice, setArrivedNotice] = useState<string | null>(null);
  const arrivedCloseTimerRef = useRef<number | null>(null);
  const [imuEnabled, setImuEnabled] = useState(false);
  const [imuNotice, setImuNotice] = useState<string | null>(null);

  // Real-world GPS alignment (18 calibrated campus reference points in src/data/gpsConfig.ts)
  const gpsAlignment = useMemo(() => computeAffineAlignment(), []);
  const gpsWatchIdRef = useRef<number | null>(null);
  const lastRawGpsRef = useRef<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const gpsAlignmentRef = useRef(gpsAlignment);
  gpsAlignmentRef.current = gpsAlignment;
  const [userGpsPos, setUserGpsPos] = useState<{ x: number; z: number; accuracyM?: number } | null>(null);
  const [gpsDetectedBuilding, setGpsDetectedBuilding] = useState<DetectedBuildingMatch | null>(null);
  const [gpsOutOfCampus, setGpsOutOfCampus] = useState(false);
  const [gpsLocationError, setGpsLocationError] = useState(false);
  const [gpsNotice, setGpsNotice] = useState<string | null>(null);
  const [gpsLocating, setGpsLocating] = useState(false);
  const [navBlinking, setNavBlinking] = useState(false);
  const navBlinkTimerRef = useRef<number | null>(null);

  const triggerNavigateBlink = useCallback(() => {
    if (navBlinkTimerRef.current !== null) {
      window.clearTimeout(navBlinkTimerRef.current);
      navBlinkTimerRef.current = null;
    }
    setNavBlinking(false);
    requestAnimationFrame(() => {
      setNavBlinking(true);
      navBlinkTimerRef.current = window.setTimeout(() => {
        setNavBlinking(false);
        navBlinkTimerRef.current = null;
      }, 1100);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (navBlinkTimerRef.current !== null) {
        window.clearTimeout(navBlinkTimerRef.current);
      }
      if (gpsWatchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
        gpsWatchIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const filteredPlaces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CAMPUS_PLACES.filter((place) => {
      return (
        !q ||
        place.name.toLowerCase().includes(q) ||
        place.description.toLowerCase().includes(q)
      );
    });
  }, [search]);

  // Always show every campus label on the 3D map
  const visibleIds = useMemo(
    () => new Set(CAMPUS_PLACES.map((place) => place.id)),
    []
  );

  const selectedPlace = useMemo(
    () => CAMPUS_PLACES.find((place) => place.id === selectedId) ?? null,
    [selectedId]
  );

  const selectedBuildingFloors = useMemo(() => {
    if (!selectedPlace) return [];
    const bId = EXPLORER_PLACE_TO_BUILDING[selectedPlace.id];
    if (!bId) return [];
    return ALL_NAV_ENDPOINTS.filter((e) => e.buildingId === bId && e.kind === 'floor');
  }, [selectedPlace]);

  const srcEndpoint = useMemo(() => findNavEndpointById(srcId), [srcId]);
  const dstEndpoint = useMemo(() => findNavEndpointById(dstId), [dstId]);

  const srcMatches = useMemo(() => filterNavEndpoints(srcQuery).slice(0, 28), [srcQuery]);
  const dstMatches = useMemo(() => filterNavEndpoints(dstQuery).slice(0, 28), [dstQuery]);

  const pdrPlan = useMemo(
    () => computePdrNavigationPlan(srcEndpoint, dstEndpoint),
    [srcEndpoint, dstEndpoint]
  );

  // Reset PDR progress whenever route endpoints change; auto-close dropdown once both Source & Destination are set
  useEffect(() => {
    if (arrivedCloseTimerRef.current !== null) {
      window.clearTimeout(arrivedCloseTimerRef.current);
      arrivedCloseTimerRef.current = null;
    }
    setPdrProgressM(0);
    setPdrAutoWalk(false);
    setFastWalk(false);
    setManualIndoorOverride(null);
    setFloorPlanMinimized(false);
    setEnteredBuildingForRoute(false);
    setPendingEntryPlaceId(null);
    setArrivedNotice(null);
    if (srcId && dstId && srcId !== dstId) {
      setActivePanel(null);
      setSrcDropdownOpen(false);
      setDstDropdownOpen(false);
      setSelectedId(null);
    }
  }, [srcId, dstId]);

  const awaitsBuildingEntry = Boolean(
    pdrPlan &&
      !pdrPlan.hasIndoorSource &&
      pdrPlan.outdoorEndDistM !== null &&
      pdrPlan.dstBuildingId &&
      !enteredBuildingForRoute
  );

  const pdrState = useMemo(() => {
    if (!pdrPlan) return null;
    return evaluatePdrState(pdrPlan, pdrProgressM, {
      deferBuildingEntry: awaitsBuildingEntry,
    });
  }, [pdrPlan, pdrProgressM, awaitsBuildingEntry]);

  // Trim the outdoor path so it always starts at the user's moving position and shortens forward
  const remainingOutdoorRoute = useMemo<[number, number, number][] | null>(() => {
    const full = pdrPlan?.outdoorRoutePoints;
    if (!full || full.length < 2) return null;
    const userPos = pdrState?.outdoorPos;
    if (!userPos) return full;

    let bestSegIdx = 0;
    let bestDistSq = Infinity;
    let bestPt: [number, number, number] = full[0];

    for (let i = 0; i < full.length - 1; i++) {
      const a = full[i];
      const b = full[i + 1];
      const abx = b[0] - a[0];
      const abz = b[2] - a[2];
      const lenSq = abx * abx + abz * abz;
      const t =
        lenSq > 1e-6
          ? Math.max(0, Math.min(1, ((userPos[0] - a[0]) * abx + (userPos[2] - a[2]) * abz) / lenSq))
          : 0;
      const cx = a[0] + abx * t;
      const cy = a[1] + (b[1] - a[1]) * t;
      const cz = a[2] + abz * t;
      const dx = userPos[0] - cx;
      const dz = userPos[2] - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSegIdx = i;
        bestPt = [cx, cy, cz];
      }
    }

    const tail = full.slice(bestSegIdx + 1);
    if (tail.length === 0) return [bestPt, full[full.length - 1]];
    return [bestPt, ...tail];
  }, [pdrPlan?.outdoorRoutePoints, pdrState?.outdoorPos]);

  // Determine the active indoor floor plan strictly according to the visibility rule:
  // Visible ONLY when a floor/room is chosen as source OR when we reach near to the destination.
  const activeIndoorView = useMemo(() => {
    // Case 1: Active route exists and PDR says floor plan should be visible
    if (pdrPlan && pdrState) {
      if (manualIndoorOverride) {
        const plan = getBuildingFloorPlan(
          manualIndoorOverride.buildingId,
          manualIndoorOverride.floor
        );
        if (!plan) return null;
        return {
          plan,
          x: manualIndoorOverride.x,
          y: manualIndoorOverride.y,
          headingDeg: manualIndoorOverride.headingDeg,
          visibilityReason: pdrState.visibilityReason === 'hidden' ? 'source-floor' as const : pdrState.visibilityReason,
        };
      }
      if (!pdrState.floorPlanVisible || !pdrState.indoorPos) return null;
      const plan = getBuildingFloorPlan(pdrState.indoorPos.buildingId, pdrState.indoorPos.floor);
      if (!plan) return null;
      return {
        plan,
        x: pdrState.indoorPos.x,
        y: pdrState.indoorPos.y,
        headingDeg: pdrState.headingDeg,
        visibilityReason: pdrState.visibilityReason,
      };
    }

    // Wait until a destination is also selected before opening the indoor floor plan.
    return null;
  }, [manualIndoorOverride, pdrPlan, pdrState]);

  const showFloorPlan = Boolean(activeIndoorView && !floorPlanMinimized);
  const isNavigatingOutdoor = Boolean(
    pdrPlan && pdrState && pdrState.mode === 'outdoor' && !pendingEntryPlaceId && !showFloorPlan
  );

  // Always collapse RSET Way finder back into the side bubble whenever floor view opens/closes
  useEffect(() => {
    setHeaderBubbleExpanded(false);
  }, [showFloorPlan]);

  // Collapse the expanded header bubble when clicking outside during floor view
  useEffect(() => {
    if (!showFloorPlan || !headerBubbleExpanded || pickMode) return;
    const handlePointerDownOutside = (e: PointerEvent) => {
      const container = topLeftPanelRef.current;
      if (!container || container.contains(e.target as Node)) return;
      setSrcDropdownOpen(false);
      setDstDropdownOpen(false);
      setActivePanel(null);
      setHeaderBubbleExpanded(false);
    };
    document.addEventListener('pointerdown', handlePointerDownOutside, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside, true);
    };
  }, [headerBubbleExpanded, pickMode, showFloorPlan]);

  // Detect if pedestrian is standing at/near a staircase or skybridge
  const atStaircase: FloorStaircase | null = useMemo(() => {
    if (!activeIndoorView) return null;
    const { plan, x, y } = activeIndoorView;
    let nearest: FloorStaircase | null = null;
    let bestDist = 7.5;
    for (const st of plan.stairs) {
      const cx = st.x + st.w / 2;
      const cy = st.y + st.h / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestDist) {
        bestDist = d;
        nearest = st;
      }
    }
    return nearest;
  }, [activeIndoorView]);

  const atSkybridge: FloorSkybridge | null = useMemo(() => {
    if (!activeIndoorView) return null;
    const { plan, x, y } = activeIndoorView;
    for (const sky of plan.skybridges) {
      const cx = sky.x + sky.w / 2;
      const cy = sky.y + sky.h / 2;
      if (Math.hypot(x - cx, y - cy) < 8) return sky;
    }
    return null;
  }, [activeIndoorView]);

  const selectSourceEndpoint = useCallback(
    (ep: NavEndpoint | null, focusOutdoorMap = true) => {
      if (!ep) {
        setSrcId('');
        setSrcQuery('');
        return;
      }
      setSrcId(ep.id);
      setSrcQuery(ep.name);
      setSrcDropdownOpen(false);
      setFloorPlanMinimized(false);
      if (focusOutdoorMap && ep.floor === null) {
        const walkNode = WALK_NODES.find((n) => n.id === ep.explorerPlaceId);
        const place = CAMPUS_PLACES.find((p) => p.id === ep.explorerPlaceId);
        const px = walkNode?.x ?? place?.worldCenter[0];
        const pz = walkNode?.z ?? place?.worldCenter[1];
        if (px !== undefined && pz !== undefined) {
          setGpsOutOfCampus(false);
          setGpsLocationError(false);
          setUserGpsPos({ x: px, z: pz });
          setSelectedId(null);
          setMainFloorsOpen(false);
          setHasEntered(true);
          sceneRef.current?.focusOnPosition(px, pz);
        }
      }
    },
    []
  );

  const selectDestEndpoint = useCallback((ep: NavEndpoint | null) => {
    if (!ep) {
      setDstId('');
      setDstQuery('');
      return;
    }
    setDstId(ep.id);
    setDstQuery(ep.name);
    setDstDropdownOpen(false);
  }, []);

  const handleSelectEvent = useCallback(
    (event: CampusEventItem) => {
      const ep = findNavEndpointById(event.destinationId);
      if (!ep) return;
      setEventsOpen(false);
      setSelectedId(null);
      setPickMode(null);
      selectDestEndpoint(ep);
      if (srcId === ep.id) {
        selectSourceEndpoint(null);
        setActivePanel('navigate');
      } else if (!srcId) {
        setActivePanel('navigate');
      } else {
        setActivePanel(null);
      }
    },
    [selectDestEndpoint, selectSourceEndpoint, srcId]
  );

  const handleEnterCampus = () => {
    setHasEntered(true);
    setSelectedId(null);
    setMainFloorsOpen(false);
    setActivePreset('isometric');
    sceneRef.current?.enterThroughGate();
  };

  const handleEnterMainBuilding = useCallback(() => {
    if (mainZoomTimerRef.current !== null) {
      window.clearTimeout(mainZoomTimerRef.current);
    }
    setActivePanel(null);
    sceneRef.current?.enterBuildingFast('main');
    mainZoomTimerRef.current = window.setTimeout(() => {
      setMainFloorsOpen(true);
      mainZoomTimerRef.current = null;
    }, 240);
  }, []);

  const handleEnterBuildingForRoute = useCallback(
    (placeId: string) => {
      if (
        pdrPlan &&
        !pdrPlan.hasIndoorSource &&
        pdrPlan.outdoorEndDistM !== null &&
        pdrPlan.dstBuildingId &&
        dstEndpoint?.explorerPlaceId === placeId &&
        pendingEntryPlaceId === placeId
      ) {
        setEnteredBuildingForRoute(true);
        setPendingEntryPlaceId(null);
        setSelectedId(null);
        setActivePanel(null);
        setFloorPlanMinimized(false);
        setManualIndoorOverride(null);
        sceneRef.current?.enterBuildingFast(placeId);
        setPdrProgressM(+(pdrPlan.outdoorEndDistM + 0.1).toFixed(2));
        setPdrAutoWalk(true);
        return;
      }
      if (placeId === 'main') {
        handleEnterMainBuilding();
      }
    },
    [dstEndpoint, handleEnterMainBuilding, pdrPlan, pendingEntryPlaceId]
  );

  useEffect(() => {
    return () => {
      if (mainZoomTimerRef.current !== null) {
        window.clearTimeout(mainZoomTimerRef.current);
      }
      if (arrivedCloseTimerRef.current !== null) {
        window.clearTimeout(arrivedCloseTimerRef.current);
      }
    };
  }, []);

  const selectPlaceStateRef = useRef({
    hasEntered,
    pickMode,
    srcId,
    dstId,
    isNavigatingOutdoor,
    floorPlanMinimized,
    activeIndoorBuildingId: activeIndoorView?.plan.buildingId ?? null,
  });
  selectPlaceStateRef.current = {
    hasEntered,
    pickMode,
    srcId,
    dstId,
    isNavigatingOutdoor,
    floorPlanMinimized,
    activeIndoorBuildingId: activeIndoorView?.plan.buildingId ?? null,
  };

  const handleSelectPlace = useCallback(
    (placeId: string) => {
      if (mainZoomTimerRef.current !== null) {
        window.clearTimeout(mainZoomTimerRef.current);
        mainZoomTimerRef.current = null;
      }
      const state = selectPlaceStateRef.current;
      // While actively navigating/PDRing outdoors, ignore building clicks so the map stays focused on the route
      if (state.isNavigatingOutdoor && !state.pickMode) {
        return;
      }
      // If user minimized this building's floor plan during navigation, reopen it on click
      const mappedBuildingId = EXPLORER_PLACE_TO_BUILDING[placeId] ?? null;
      if (
        !state.pickMode &&
        state.floorPlanMinimized &&
        mappedBuildingId &&
        state.activeIndoorBuildingId === mappedBuildingId
      ) {
        setFloorPlanMinimized(false);
        return;
      }
      setMainFloorsOpen(false);
      if (!state.hasEntered) setHasEntered(true);
      const ep = findNavEndpointById(`place:${placeId}`);
      if (state.pickMode === 'source' && ep) {
        selectSourceEndpoint(ep);
        if (state.dstId === ep.id) selectDestEndpoint(null);
        setPickMode(null);
        setActivePanel('navigate');
        return;
      }
      if (state.pickMode === 'destination' && ep) {
        selectDestEndpoint(ep);
        if (state.srcId === ep.id) selectSourceEndpoint(null);
        setPickMode(null);
        setActivePanel('navigate');
        return;
      }
      sceneRef.current?.flyToPlace(placeId);
      setSelectedId(placeId);
    },
    [selectDestEndpoint, selectSourceEndpoint]
  );

  // When outdoor PDR reaches the entry of a destination building, pause & show the building entry screen
  useEffect(() => {
    const outdoorEnd = pdrPlan?.outdoorEndDistM ?? null;
    const targetPlaceId = dstEndpoint?.explorerPlaceId ?? null;
    const reachedEntry = Boolean(
      awaitsBuildingEntry &&
        outdoorEnd !== null &&
        targetPlaceId &&
        pdrProgressM >= outdoorEnd - 0.35
    );
    if (reachedEntry && targetPlaceId && !arrivedMainRef.current) {
      arrivedMainRef.current = true;
      setPdrAutoWalk(false);
      setFastWalk(false);
      setActivePanel(null);
      setPendingEntryPlaceId(targetPlaceId);
      setSelectedId(targetPlaceId);
      sceneRef.current?.flyToPlace(targetPlaceId);
    } else if (!reachedEntry) {
      arrivedMainRef.current = false;
    }
  }, [awaitsBuildingEntry, dstEndpoint, pdrPlan?.outdoorEndDistM, pdrProgressM]);

  const handleAssignEndpoint = (role: 'source' | 'destination', endpointId: string) => {
    const ep = findNavEndpointById(endpointId);
    if (!ep) return;
    if (role === 'source') {
      selectSourceEndpoint(ep);
      if (dstId === ep.id) selectDestEndpoint(null);
    } else {
      selectDestEndpoint(ep);
      if (srcId === ep.id) selectSourceEndpoint(null);
    }
    setPickMode(null);
    setActivePanel('navigate');
  };

  const handleSwapEndpoints = () => {
    const prevSrc = srcEndpoint;
    const prevDst = dstEndpoint;
    selectSourceEndpoint(prevDst);
    selectDestEndpoint(prevSrc);
  };

  const handleClearRoute = useCallback(() => {
    if (arrivedCloseTimerRef.current !== null) {
      window.clearTimeout(arrivedCloseTimerRef.current);
      arrivedCloseTimerRef.current = null;
    }
    setSrcId('');
    setDstId('');
    setSrcQuery('');
    setDstQuery('');
    setPickMode(null);
    setPdrProgressM(0);
    setPdrAutoWalk(false);
    setFastWalk(false);
    setManualIndoorOverride(null);
    setFloorPlanMinimized(false);
    setEnteredBuildingForRoute(false);
    setPendingEntryPlaceId(null);
  }, []);

  const handleResetOverview = useCallback(() => {
    if (mainZoomTimerRef.current !== null) {
      window.clearTimeout(mainZoomTimerRef.current);
      mainZoomTimerRef.current = null;
    }
    setMainFloorsOpen(false);
    setPendingEntryPlaceId(null);
    setSelectedId(null);
    setActivePreset('isometric');
    sceneRef.current?.flyToPreset('isometric');
  }, []);

  // Return from 2D floor plan to campus overview (keeping route if mid-way, clearing if arrived)
  const handleExitFloorToOverview = useCallback(() => {
    if (arrivedCloseTimerRef.current !== null) {
      window.clearTimeout(arrivedCloseTimerRef.current);
      arrivedCloseTimerRef.current = null;
    }
    if (pdrState?.arrived) {
      const label = dstEndpoint?.shortLabel ?? 'your destination';
      setArrivedNotice(`Arrived at ${label}`);
      handleClearRoute();
      handleResetOverview();
      return;
    }
    setFloorPlanMinimized(true);
    setActivePanel(null);
    handleResetOverview();
  }, [dstEndpoint, handleClearRoute, handleResetOverview, pdrState?.arrived]);

  // Show Arrived confirmation and automatically return to campus overview after reaching an indoor destination
  useEffect(() => {
    if (!pdrState?.arrived || !showFloorPlan) {
      if (arrivedCloseTimerRef.current !== null) {
        window.clearTimeout(arrivedCloseTimerRef.current);
        arrivedCloseTimerRef.current = null;
      }
      return;
    }
    const label = dstEndpoint?.shortLabel ?? 'your destination';
    setPdrAutoWalk(false);
    setFastWalk(false);
    setArrivedNotice(`Arrived at ${label}`);
    if (arrivedCloseTimerRef.current !== null) {
      window.clearTimeout(arrivedCloseTimerRef.current);
    }
    arrivedCloseTimerRef.current = window.setTimeout(() => {
      arrivedCloseTimerRef.current = null;
      handleClearRoute();
      handleResetOverview();
    }, 2400);
  }, [dstEndpoint, handleClearRoute, handleResetOverview, pdrState?.arrived, showFloorPlan]);

  const handleSelectPreset = (presetId: CameraPreset['id']) => {
    if (mainZoomTimerRef.current !== null) {
      window.clearTimeout(mainZoomTimerRef.current);
      mainZoomTimerRef.current = null;
    }
    setMainFloorsOpen(false);
    setSelectedId(null);
    setActivePreset(presetId);
    sceneRef.current?.flyToPreset(presetId);
  };

  const navActiveRef = useRef(false);
  navActiveRef.current = Boolean(pdrPlan || showFloorPlan || pendingEntryPlaceId);

  const applyGpsFix = useCallback(
    (pos: GeolocationPosition, focusCamera: boolean) => {
      const alignment = gpsAlignmentRef.current;
      if (!alignment) return;
      const { latitude, longitude, accuracy } = pos.coords;
      lastRawGpsRef.current = { lat: latitude, lng: longitude, accuracy };
      const mapped = gpsToMapPosition(latitude, longitude, alignment);

      // Ignore noisy background GPS watch ticks while actively navigating or viewing a floor plan
      // so real mobile GPS drift never resets srcId or closes the indoor floor view.
      if (!focusCamera && navActiveRef.current) {
        return;
      }

      // If the user is outside the rendered campus bounds, do not drop an off-map pin
      if (!isPointInsideCampus(mapped)) {
        setUserGpsPos(null);
        setGpsDetectedBuilding(null);
        setGpsLocationError(false);
        setGpsOutOfCampus(true);
        setGpsNotice('You are not in campus');
        return;
      }

      setGpsOutOfCampus(false);
      setGpsLocationError(false);
      setUserGpsPos({ x: mapped.x, z: mapped.z, accuracyM: accuracy });
      const detected = detectUserBuilding(
        { lat: latitude, lng: longitude },
        mapped,
        alignment
      );
      setGpsDetectedBuilding(detected);
      if (detected) {
        const ep = findNavEndpointById(`place:${detected.placeId}`);
        if (ep) {
          selectSourceEndpoint(ep, false);
        }
        setGpsNotice(
          detected.match === 'inside'
            ? `You are in ${detected.name}`
            : `You are near ${detected.name} (~${detected.distanceMeters} m)`
        );
      } else {
        setGpsNotice('You are here on campus');
      }
      if (focusCamera) {
        setSelectedId(null);
        setMainFloorsOpen(false);
        setHasEntered(true);
        sceneRef.current?.focusOnPosition(mapped.x, mapped.z);
        triggerNavigateBlink();
      }
    },
    [selectSourceEndpoint, triggerNavigateBlink]
  );

  // Re-project the last live GPS fix immediately whenever calibration changes
  useEffect(() => {
    const last = lastRawGpsRef.current;
    if (!last || !gpsAlignment) return;
    const mapped = gpsToMapPosition(last.lat, last.lng, gpsAlignment);
    if (!isPointInsideCampus(mapped)) {
      setUserGpsPos(null);
      setGpsDetectedBuilding(null);
      setGpsOutOfCampus(true);
      setGpsNotice('You are not in campus');
      return;
    }
    setGpsOutOfCampus(false);
    setUserGpsPos({ x: mapped.x, z: mapped.z, accuracyM: last.accuracy });
    const detected = detectUserBuilding(
      { lat: last.lat, lng: last.lng },
      mapped,
      gpsAlignment
    );
    setGpsDetectedBuilding(detected);
  }, [gpsAlignment]);

  const handleSetCurrentLocation = useCallback(() => {
    if (srcBlurTimerRef.current !== null) {
      window.clearTimeout(srcBlurTimerRef.current);
      srcBlurTimerRef.current = null;
    }
    setPickMode(null);
    setSrcDropdownOpen(false);
    setDstDropdownOpen(false);
    setActivePanel(null);
    setHasEntered(true);
    setGpsOutOfCampus(false);
    setGpsLocationError(false);

    const activeAlignment = gpsAlignmentRef.current;

    if (activeAlignment && 'geolocation' in navigator) {
      setGpsLocating(true);
      setGpsNotice('Finding your GPS location...');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsLocating(false);
          applyGpsFix(pos, true);
          if (gpsWatchIdRef.current !== null) {
            navigator.geolocation.clearWatch(gpsWatchIdRef.current);
          }
          gpsWatchIdRef.current = navigator.geolocation.watchPosition(
            (nextPos) => applyGpsFix(nextPos, false),
            () => {
              // Keep last good fix silently on intermittent watch errors
            },
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 }
          );
        },
        () => {
          setGpsLocating(false);
          setGpsLocationError(true);
          setGpsNotice('Location error');
        },
        { enableHighAccuracy: true, maximumAge: 4000, timeout: 10000 }
      );
      return;
    }

    setGpsLocationError(true);
    setGpsNotice('Location error');
  }, [applyGpsFix]);

  // Take 1 PDR step (+0.72 m stride)
  const handlePdrStep = useCallback(() => {
    if (pdrPlan) {
      setManualIndoorOverride(null);
      setFloorPlanMinimized(false);
      const stopDist =
        awaitsBuildingEntry && pdrPlan.outdoorEndDistM !== null
          ? pdrPlan.outdoorEndDistM
          : pdrPlan.totalDistanceM;
      setPdrProgressM((prev) => {
        const next = Math.min(stopDist, +(prev + PDR_STRIDE_METERS).toFixed(2));
        if (next >= stopDist) {
          setPdrAutoWalk(false);
        }
        return next;
      });
      return;
    }

    // Free indoor PDR step when exploring a source floor before setting a destination
    if (activeIndoorView) {
      const { plan, x, y, headingDeg } = activeIndoorView;
      const rad = (headingDeg * Math.PI) / 180;
      const nx = Math.max(3, Math.min(plan.widthM - 3, x + Math.sin(rad) * PDR_STRIDE_METERS));
      const ny = Math.max(3, Math.min(plan.heightM - 3, y - Math.cos(rad) * PDR_STRIDE_METERS));
      setManualIndoorOverride((prev) => ({
        buildingId: plan.buildingId,
        floor: plan.floor,
        x: nx,
        y: ny,
        headingDeg,
        extraSteps: (prev?.extraSteps ?? 0) + 1,
      }));
    }
  }, [activeIndoorView, awaitsBuildingEntry, pdrPlan]);

  // Turn PDR heading manually
  const handleTurnHeading = useCallback(
    (deltaDeg: number) => {
      if (!activeIndoorView) return;
      const { plan, x, y, headingDeg } = activeIndoorView;
      const nextHeading = (headingDeg + deltaDeg + 360) % 360;
      setManualIndoorOverride((prev) => ({
        buildingId: plan.buildingId,
        floor: plan.floor,
        x,
        y,
        headingDeg: nextHeading,
        extraSteps: prev?.extraSteps ?? 0,
      }));
    },
    [activeIndoorView]
  );

  // Staircase climb up / down transitions the 2D floor plan directly
  const handleClimbFloor = useCallback(
    (delta: 1 | -1) => {
      if (!activeIndoorView) return;
      const { plan, x, y, headingDeg } = activeIndoorView;
      const range = getBuildingFloorRange(plan.buildingId);
      if (!range) return;
      const nextFloor = Math.max(range.minFloor, Math.min(range.maxFloor, plan.floor + delta));
      if (nextFloor === plan.floor) return;

      // If route has a matching stair-climb segment on this floor, advance PDR progress to the next floor
      if (pdrPlan) {
        const stairSeg = pdrPlan.segments.find(
          (s) =>
            s.kind === 'stair-climb' &&
            s.buildingId === plan.buildingId &&
            s.fromFloor === plan.floor &&
            s.toFloor === nextFloor
        );
        if (stairSeg) {
          setManualIndoorOverride(null);
          setPdrProgressM(stairSeg.endDistM + 0.1);
          return;
        }
      }

      const nextPlan = getBuildingFloorPlan(plan.buildingId, nextFloor);
      if (!nextPlan) return;
      const stairOnNext =
        (atStaircase && nextPlan.stairs.find((s) => s.id === atStaircase.id)) ??
        nextPlan.stairs[0];
      const stairNode = stairOnNext ? nextPlan.nodes[stairOnNext.navNodeId] : null;
      setManualIndoorOverride((prev) => ({
        buildingId: plan.buildingId,
        floor: nextFloor,
        x: stairNode?.x ?? x,
        y: stairNode?.y ?? y,
        headingDeg,
        extraSteps: (prev?.extraSteps ?? 0) + 6,
      }));
    },
    [activeIndoorView, atStaircase, pdrPlan]
  );

  const activeBuildingFloorOptions = useMemo(() => {
    if (!activeIndoorView) return [];
    const range = getBuildingFloorRange(activeIndoorView.plan.buildingId);
    if (!range) return [];
    const opts: { floor: number; label: string }[] = [];
    for (let f = range.minFloor; f <= range.maxFloor; f++) {
      opts.push({ floor: f, label: f === 0 ? 'GF' : `${f}F` });
    }
    return opts;
  }, [activeIndoorView]);

  const handleSwitchFloorOnPlan = useCallback(
    (nextFloor: number) => {
      if (!activeIndoorView) return;
      const { plan, x, y, headingDeg } = activeIndoorView;
      if (nextFloor === plan.floor) return;

      if (pdrPlan) {
        const walkSeg = pdrPlan.segments.find(
          (s) =>
            s.kind === 'indoor-walk' &&
            s.buildingId === plan.buildingId &&
            s.floor === nextFloor
        );
        if (walkSeg) {
          setManualIndoorOverride(null);
          setPdrProgressM(walkSeg.startDistM + 0.1);
          return;
        }
      }

      const nextPlan = getBuildingFloorPlan(plan.buildingId, nextFloor);
      if (!nextPlan) return;
      const fallbackStair = nextPlan.stairs[0];
      const node = fallbackStair
        ? nextPlan.nodes[fallbackStair.navNodeId]
        : Object.values(nextPlan.nodes)[0];
      setManualIndoorOverride((prev) => ({
        buildingId: plan.buildingId,
        floor: nextFloor,
        x: node?.x ?? x,
        y: node?.y ?? y,
        headingDeg,
        extraSteps: prev?.extraSteps ?? 0,
      }));
    },
    [activeIndoorView, pdrPlan]
  );

  const handleCrossSkybridge = useCallback(
    (sky: FloorSkybridge) => {
      if (pdrPlan) {
        const skySeg = pdrPlan.segments.find(
          (s) =>
            s.kind === 'skybridge-cross' &&
            s.toBuildingId === sky.targetBuildingId &&
            s.floor === sky.targetFloor
        );
        if (skySeg) {
          setManualIndoorOverride(null);
          setPdrProgressM(skySeg.endDistM + 0.1);
          return;
        }
      }
      setManualIndoorOverride((prev) => ({
        buildingId: sky.targetBuildingId,
        floor: sky.targetFloor,
        x: sky.targetX,
        y: sky.targetY,
        headingDeg: 90,
        extraSteps: (prev?.extraSteps ?? 0) + 14,
      }));
    },
    [pdrPlan]
  );

  const handleSelectRoomOnPlan = useCallback(
    (room: FloorRoomBox) => {
      if (!room.roomId) return;
      const ep = findNavEndpointById(`room:${room.roomId}`);
      if (!ep) return;
      if (!srcId) {
        selectSourceEndpoint(ep);
      } else {
        selectDestEndpoint(ep);
      }
      setActivePanel('navigate');
    },
    [selectDestEndpoint, selectSourceEndpoint, srcId]
  );

  // Guided PDR Auto-Walk timer (normal: 0.72 m / 520 ms; fast Skip mode: 2.4 m / 170 ms)
  useEffect(() => {
    if (!pdrAutoWalk || !pdrPlan) return;
    const stopDist =
      awaitsBuildingEntry && pdrPlan.outdoorEndDistM !== null
        ? pdrPlan.outdoorEndDistM
        : pdrPlan.totalDistanceM;
    const stride = fastWalk ? 2.4 : PDR_STRIDE_METERS;
    const intervalMs = fastWalk ? 170 : 520;
    const id = window.setInterval(() => {
      setManualIndoorOverride(null);
      setPdrProgressM((prev) => {
        const next = +(prev + stride).toFixed(2);
        if (next >= stopDist) {
          setPdrAutoWalk(false);
          setFastWalk(false);
          return stopDist;
        }
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [awaitsBuildingEntry, fastWalk, pdrAutoWalk, pdrPlan]);

  const handleToggleFastWalk = useCallback(() => {
    if (!pdrPlan) return;
    setManualIndoorOverride(null);
    setFastWalk((prev) => {
      const next = !prev;
      if (next) {
        if (pdrState?.arrived) {
          setPdrProgressM(0);
          setEnteredBuildingForRoute(false);
          setPendingEntryPlaceId(null);
        }
        setPdrAutoWalk(true);
      }
      return next;
    });
  }, [pdrPlan, pdrState?.arrived]);

  // Live Device IMU (Accelerometer Step Detection + Gyroscope/Magnetometer Heading)
  const handleToggleImu = async () => {
    if (imuEnabled) {
      setImuEnabled(false);
      setImuNotice(null);
      return;
    }

    try {
      const dm = window.DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (dm && typeof dm.requestPermission === 'function') {
        const res = await dm.requestPermission();
        if (res !== 'granted') {
          setImuNotice('Motion sensor permission declined. Use Walk PDR or Step.');
          return;
        }
      }
      if (!('ondevicemotion' in window)) {
        setImuNotice('Hardware IMU unavailable on this device. Using interactive PDR.');
        return;
      }
      setImuEnabled(true);
      setImuNotice('IMU step detector active (shake/walk to advance PDR steps).');
    } catch {
      setImuNotice('Motion sensors unavailable. Use Walk PDR or Step controls.');
    }
  };

  useEffect(() => {
    if (!imuEnabled) return;
    let lastStepTs = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const acc = e.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const delta = Math.abs(mag - 9.81);
      const now = performance.now();
      if (delta > 2.3 && now - lastStepTs > 380) {
        lastStepTs = now;
        handlePdrStep();
      }
    };
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [imuEnabled, handlePdrStep]);

  // Keyboard shortcuts for PDR walking, heading, and staircase climbing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (!hasEntered && e.key === 'Enter') {
        handleEnterCampus();
        return;
      }
      if (e.key === 'Escape') {
        if (pickMode) {
          setPickMode(null);
          return;
        }
        handleResetOverview();
        setActivePanel(null);
        return;
      }
      if (typing || !hasEntered) return;

      const lower = e.key.toLowerCase();
      if (lower === 'h') {
        setControlsCollapsed((prev) => !prev);
      } else if (lower === 'w' || e.key === 'ArrowUp') {
        if (pdrPlan || activeIndoorView) {
          e.preventDefault();
          handlePdrStep();
        }
      } else if (lower === 'a' || e.key === 'ArrowLeft') {
        if (activeIndoorView) {
          e.preventDefault();
          handleTurnHeading(-30);
        }
      } else if (lower === 'd' || e.key === 'ArrowRight') {
        if (activeIndoorView) {
          e.preventDefault();
          handleTurnHeading(30);
        }
      } else if (lower === 'u' || e.key === 'PageUp') {
        if (activeIndoorView) {
          e.preventDefault();
          handleClimbFloor(1);
        }
      } else if (lower === 'j' || e.key === 'PageDown') {
        if (activeIndoorView) {
          e.preventDefault();
          handleClimbFloor(-1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndoorView, handleClimbFloor, handlePdrStep, handleTurnHeading, hasEntered, pdrPlan, pickMode]);

  const totalStepsDisplay =
    (pdrState?.stepsTaken ?? 0) + (manualIndoorOverride?.extraSteps ?? 0);

  return (
    <div className="relative w-full h-full select-none bg-[#101c28] text-slate-100">
      <BlenderCampusScene
        ref={sceneRef}
        selectedId={selectedId}
        visibleIds={visibleIds}
        showLabels={true}
        showGrid={showGrid}
        hasEntered={hasEntered}
        routePoints={remainingOutdoorRoute}
        routeKey={pdrPlan ? `${srcId}|${dstId}` : null}
        pdrWorldPos={pdrState?.outdoorPos ?? null}
        pdrHeadingDeg={pdrState?.headingDeg ?? 0}
        isNavigating={isNavigatingOutdoor}
        followPdr={isNavigatingOutdoor}
        userGpsPos={isNavigatingOutdoor ? null : userGpsPos}
        gpsDetectedPlaceId={gpsDetectedBuilding?.placeId ?? null}
        onSelectPlace={handleSelectPlace}
      />

      {/* Floating Start + Exit Navigation bar while navigating outdoors (replaces bottom dock with zero overlap) */}
      {hasEntered && pdrPlan && !showFloorPlan && !mainFloorsOpen && !pendingEntryPlaceId && (
        <>
          <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 bg-slate-900/95 border border-white/12 rounded-2xl p-2 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                if (pdrState?.arrived) {
                  setPdrProgressM(0);
                  setEnteredBuildingForRoute(false);
                  setPendingEntryPlaceId(null);
                }
                if (pdrAutoWalk) setFastWalk(false);
                setManualIndoorOverride(null);
                setPdrAutoWalk((prev) => !prev);
              }}
              aria-label={pdrAutoWalk ? 'Pause walking' : 'Start navigation'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-md text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              {pdrAutoWalk ? (
                <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{pdrAutoWalk ? 'Pause' : pdrState?.arrived ? 'Replay' : 'Start'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                handleClearRoute();
                handleResetOverview();
              }}
              aria-label="Exit navigation"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-950/95 border border-rose-400/60 text-rose-100 hover:bg-rose-900 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
            >
              <X className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
              <span>Exit Navigation</span>
            </button>
          </div>

          {/* Small Skip (Fast-Forward) button at bottom-right corner */}
          <button
            type="button"
            onClick={handleToggleFastWalk}
            aria-pressed={fastWalk}
            aria-label={fastWalk ? 'Stop fast walking' : 'Skip ahead faster'}
            title={fastWalk ? 'Return to normal walking speed' : 'Move faster along the route'}
            className={`fixed bottom-5 right-4 z-30 inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xl transition-colors cursor-pointer whitespace-nowrap ${
              fastWalk
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/20 bg-slate-900/95 text-slate-100 hover:border-amber-400/70 hover:text-amber-200'
            }`}
          >
            <FastForward className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{fastWalk ? 'Fast' : 'Skip'}</span>
          </button>
        </>
      )}

      {/* Contextual 2D Architectural Floor Plan (ONLY when floor is Source OR near Destination) */}
      {showFloorPlan && activeIndoorView && (
        <FloorPlanView
          plan={activeIndoorView.plan}
          indoorSegments={pdrPlan?.indoorSegments ?? []}
          pdrPos={{
            x: activeIndoorView.x,
            y: activeIndoorView.y,
            headingDeg: activeIndoorView.headingDeg,
          }}
          targetRoomId={dstEndpoint?.roomId}
          targetFloor={dstEndpoint?.floor}
          visibilityReason={activeIndoorView.visibilityReason}
          currentInstruction={
            pdrState?.currentInstruction ??
            `Exploring ${activeIndoorView.plan.buildingName} · ${activeIndoorView.plan.floorLabel}`
          }
          stepsTaken={totalStepsDisplay}
          remainingMeters={pdrState?.remainingMeters ?? 0}
          pdrAutoWalk={pdrAutoWalk}
          atStaircase={atStaircase}
          atSkybridge={atSkybridge}
          floorOptions={activeBuildingFloorOptions}
          onSwitchFloor={handleSwitchFloorOnPlan}
          onClimbUp={() => handleClimbFloor(1)}
          onClimbDown={() => handleClimbFloor(-1)}
          onCrossSkybridge={handleCrossSkybridge}
          onToggleAutoWalk={() => {
            if (pdrState?.arrived) {
              setPdrProgressM(0);
              setEnteredBuildingForRoute(false);
              setPendingEntryPlaceId(null);
            }
            setManualIndoorOverride(null);
            setPdrAutoWalk((prev) => !prev);
          }}
          onPdrStep={handlePdrStep}
          onTurnHeading={handleTurnHeading}
          onSelectRoom={handleSelectRoomOnPlan}
          onMinimizeTo3D={handleExitFloorToOverview}
          arrived={Boolean(pdrState?.arrived)}
          destinationLabel={dstEndpoint?.shortLabel}
          isFastWalk={fastWalk}
          onToggleFastWalk={pdrPlan ? handleToggleFastWalk : undefined}
        />
      )}

      {/* Welcome Hero Overlay before entering campus */}
      {!hasEntered && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center justify-end px-6 pb-8 pt-28 bg-gradient-to-t from-slate-950/88 via-slate-950/48 to-transparent text-center">
          <div className="pointer-events-auto max-w-xl flex flex-col items-center">
            <p className="animate-welcome-up text-xs sm:text-sm font-medium tracking-wide text-amber-200/95">
              Rajagiri School of Engineering &amp; Technology · Kochi
            </p>
            <div
              className="animate-welcome-line w-16 h-0.5 bg-amber-400/90 my-3 origin-center"
              aria-hidden="true"
            />
            <h1 className="animate-welcome-up-delay-1 font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance drop-shadow-sm">
              Welcome to RSET Campus
            </h1>
            <p className="animate-welcome-up-delay-1 mt-2.5 text-sm sm:text-base text-slate-200/90 max-w-md text-balance">
              Begin at the Rajagiri Vidya Peetham main gateway and step inside to explore every
              building, floor plan, and lecture hall with PDR navigation.
            </p>
            <div className="animate-welcome-up-delay-2 mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handleEnterCampus}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-lg transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <span>Enter Campus</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Building Intro-style Enter Building Overlay (Main Building click, or arriving at any destination building entry) */}
      {hasEntered &&
        selectedPlace &&
        !showFloorPlan &&
        !mainFloorsOpen &&
        (selectedPlace.id === 'main' || pendingEntryPlaceId === selectedPlace.id) && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center justify-end px-6 pb-8 pt-28 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent text-center">
          <div className="pointer-events-auto max-w-lg flex flex-col items-center">
            <p className="animate-welcome-up text-xs sm:text-sm font-medium tracking-wide text-amber-200/95">
              {pendingEntryPlaceId === selectedPlace.id
                ? 'You have arrived at the entrance'
                : `Rajagiri School of Engineering & Technology · ${selectedPlace.name}`}
            </p>
            <div
              className="animate-welcome-line w-16 h-0.5 bg-amber-400/90 my-3 origin-center"
              aria-hidden="true"
            />
            <h2 className="animate-welcome-up-delay-1 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white drop-shadow-sm">
              {selectedPlace.name}
            </h2>
            <p className="animate-welcome-up-delay-1 mt-2 text-sm text-slate-200/90">
              {pendingEntryPlaceId === selectedPlace.id && dstEndpoint
                ? `Enter building to continue to ${dstEndpoint.shortLabel}`
                : selectedPlace.floors || 'Ground, 1st, 2nd & 3rd Floor Maps'}
            </p>
            <div className="animate-welcome-up-delay-2 mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleEnterBuildingForRoute(selectedPlace.id)}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 shadow-lg transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <span>Enter Building</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              {pendingEntryPlaceId !== selectedPlace.id && (
                <>
                  <button
                    type="button"
                    onClick={() => handleAssignEndpoint('source', `place:${selectedPlace.id}`)}
                    className={`h-11 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      srcId === `place:${selectedPlace.id}`
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-900/95 text-emerald-200 border border-emerald-400/40 hover:bg-slate-800'
                    }`}
                  >
                    <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>I&apos;m here</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAssignEndpoint('destination', `place:${selectedPlace.id}`)}
                    className={`h-11 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      dstId === `place:${selectedPlace.id}`
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900/95 text-amber-200 border border-amber-400/40 hover:bg-slate-800'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Go here</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleResetOverview}
                aria-label="Back to overview"
                className="h-11 inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-semibold bg-slate-900/95 border border-white/15 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Overview</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Building 4-Floor Maps Modal (Ground, 1st, 2nd, 3rd Floors) */}
      {mainFloorsOpen && (
        <MainBuildingFloorsModal
          initialSrcId={srcId}
          initialDstId={dstId}
          onClose={() => {
            setMainFloorsOpen(false);
            sceneRef.current?.flyToPlace('main');
          }}
          onNavigateFloor={(floor) => {
            setMainFloorsOpen(false);
            const targetRole = srcId ? 'destination' : 'source';
            handleAssignEndpoint(targetRole, `floor:b_main:${floor}`);
          }}
          onStartNavigation={(newSrcId, newDstId) => {
            const srcEp = newSrcId ? findNavEndpointById(newSrcId) : null;
            const dstEp = newDstId ? findNavEndpointById(newDstId) : null;
            selectSourceEndpoint(srcEp);
            selectDestEndpoint(dstEp);
            setMainFloorsOpen(false);
            setFloorPlanMinimized(false);
            setActivePanel('navigate');
          }}
        />
      )}

      {/* Floating Arrived Confirmation Toast (visible after returning to overview) */}
      {hasEntered && !showFloorPlan && arrivedNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-950/95 border border-emerald-400/60 text-emerald-100 text-xs sm:text-sm font-semibold shadow-2xl whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>{arrivedNotice}</span>
          <button
            type="button"
            onClick={() => setArrivedNotice(null)}
            aria-label="Dismiss arrival notice"
            className="ml-1 p-0.5 rounded text-emerald-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Floating Out-of-Campus / Location Error Alert Banner */}
      {hasEntered && (gpsOutOfCampus || gpsLocationError) && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-rose-950/95 border border-rose-400/60 text-rose-100 text-xs sm:text-sm font-semibold shadow-2xl whitespace-nowrap"
        >
          <LocateFixed className="w-4 h-4 text-rose-300 shrink-0" aria-hidden="true" />
          <span>{gpsOutOfCampus ? 'You are not in campus' : 'Location error'}</span>
          <button
            type="button"
            onClick={() => {
              setGpsOutOfCampus(false);
              setGpsLocationError(false);
            }}
            aria-label="Dismiss location notice"
            className="ml-1 p-0.5 rounded text-rose-300 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Side Bubble to toggle RSET Way finder while on building floor view */}
      {hasEntered && showFloorPlan && !headerBubbleExpanded && (
        <button
          type="button"
          onClick={() => setHeaderBubbleExpanded(true)}
          aria-label="Open RSET Way finder"
          title="Open RSET Way finder"
          className="fixed left-3 top-1/2 -translate-y-1/2 z-40 grid h-11 w-11 place-items-center rounded-full bg-slate-900/95 border border-sky-400/55 text-sky-300 hover:bg-sky-400 hover:text-slate-950 shadow-2xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
        >
          <Navigation className="w-5 h-5" aria-hidden="true" />
        </button>
      )}

      {/* Top-Left Explorer Header + Organized Primary Actions (collapsed to side bubble while on floor view) */}
      <div
        ref={topLeftPanelRef}
        className={`fixed top-4 left-4 z-40 flex flex-col gap-2.5 w-[400px] max-w-[calc(100vw-2rem)] transition-all duration-300 ${
          hasEntered && (!showFloorPlan || headerBubbleExpanded)
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <div className="flex flex-col gap-2.5 bg-slate-900/95 border border-white/12 rounded-2xl p-3.5 shadow-xl">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="min-w-0">
              <h1 className="font-display text-base font-bold tracking-tight text-white leading-tight truncate">
                RSET Way finder
              </h1>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                Rajagiri School of Engineering &amp; Technology
              </p>
            </div>
            {showFloorPlan && (
              <button
                type="button"
                onClick={() => {
                  setActivePanel(null);
                  setHeaderBubbleExpanded(false);
                }}
                aria-label="Collapse RSET Way finder to side bubble"
                title="Hide to side bubble"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-[1.05fr_1.15fr_auto] items-center gap-2">
            <button
              type="button"
              onClick={() => setActivePanel((p) => (p === 'navigate' ? null : 'navigate'))}
              aria-expanded={activePanel === 'navigate'}
              aria-label="Open campus navigation"
              className={`h-10 flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${
                activePanel === 'navigate'
                  ? 'bg-sky-300 text-slate-950 shadow-lg shadow-sky-500/30 ring-2 ring-white/80'
                  : 'bg-sky-400 text-slate-950 hover:bg-sky-300 shadow-md shadow-sky-500/25 ring-1 ring-sky-200/60'
              } ${navBlinking ? 'animate-nav-blink' : ''}`}
            >
              <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Navigate</span>
            </button>

            <button
              type="button"
              onClick={handleSetCurrentLocation}
              disabled={gpsLocating}
              aria-label="Find my current location"
              title="Find your current GPS location and set it as the navigation source"
              className="h-10 flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold min-w-0 transition-colors cursor-pointer disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 bg-emerald-500/15 text-emerald-200 border border-emerald-400/35 hover:bg-emerald-500/25"
            >
              <LocateFixed
                className={`w-3.5 h-3.5 text-emerald-300 shrink-0 ${gpsLocating ? 'animate-pulse' : ''}`}
                aria-hidden="true"
              />
              <span className="truncate">{gpsLocating ? 'Finding...' : 'Find me'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel((p) => (p === 'places' ? null : 'places'))}
              aria-expanded={activePanel === 'places'}
              aria-label="Toggle campus places directory"
              className={`h-10 flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 ${
                activePanel === 'places'
                  ? 'bg-white text-slate-950 font-semibold shadow-sm'
                  : 'bg-slate-800/90 text-slate-200 border border-white/10 hover:bg-slate-700'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Places</span>
            </button>
          </div>
        </div>

        {/* PDR Indoor & Outdoor Navigation Panel */}
        {activePanel === 'navigate' && (
          <aside
            aria-label="Campus PDR navigation"
            className="bg-slate-900/95 border border-white/12 rounded-2xl p-3.5 shadow-xl flex flex-col gap-3 max-h-[calc(100vh-148px)] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <h2 className="font-display text-sm font-semibold text-white">
                  PDR Wayfinder
                </h2>
                <span className="text-[11px] text-slate-400">
                  Pedestrian Dead Reckoning · Indoor &amp; Outdoor
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeIndoorView && floorPlanMinimized && (
                  <button
                    type="button"
                    onClick={() => setFloorPlanMinimized(false)}
                    className="flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/20 border border-sky-400/40 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3 h-3" aria-hidden="true" />
                    <span>Floor Plan</span>
                  </button>
                )}
                {(srcId || dstId) && (
                  <button
                    type="button"
                    onClick={handleClearRoute}
                    className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {gpsNotice && (
              <div
                role="status"
                aria-live="polite"
                className={`px-2.5 py-2 rounded-lg border text-[11px] leading-snug ${
                  gpsOutOfCampus
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-100 font-semibold'
                    : gpsDetectedBuilding || userGpsPos
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100 font-medium'
                      : gpsLocating
                        ? 'bg-sky-500/15 border-sky-400/35 text-sky-100'
                        : 'bg-slate-800/80 border-white/10 text-slate-300'
                }`}
              >
                {gpsNotice}
              </div>
            )}

            {pickMode && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-sky-500/15 border border-sky-400/35 text-xs text-sky-200">
                <span>
                  Click any building on the 3D map to set{' '}
                  <strong className="text-white">
                    {pickMode === 'source' ? 'Source' : 'Destination'}
                  </strong>
                  .
                </span>
                <button
                  type="button"
                  onClick={() => setPickMode(null)}
                  className="text-sky-300 hover:text-white font-medium shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* Source & Destination Searchable Inputs */}
            <div className="flex flex-col gap-2">
              {/* Source */}
              <div className="relative">
                <p className="text-[11px] font-medium text-emerald-300/90 mb-1 pl-5.5">
                  1. Where are you currently?
                </p>
                <div className="flex items-center gap-1.5">
                  <LocateFixed className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <div className="relative flex-1 min-w-0">
                    <input
                      ref={srcInputRef}
                      type="text"
                      aria-label="Where are you currently?"
                      value={srcQuery}
                      onFocus={() => {
                        if (srcBlurTimerRef.current !== null) {
                          window.clearTimeout(srcBlurTimerRef.current);
                          srcBlurTimerRef.current = null;
                        }
                        setSrcDropdownOpen(true);
                      }}
                      onBlur={() => {
                        srcBlurTimerRef.current = window.setTimeout(() => {
                          setSrcDropdownOpen(false);
                          srcBlurTimerRef.current = null;
                        }, 160);
                      }}
                      onChange={(e) => {
                        setSrcQuery(e.target.value);
                        if (srcId) setSrcId('');
                        setSrcDropdownOpen(true);
                      }}
                      placeholder="Gate, floor, LH-1, KE LH - 1..."
                      autoComplete="off"
                      className="w-full pr-7 pl-2.5 py-2 text-xs sm:text-sm bg-slate-800/90 border border-white/12 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-emerald-400"
                    />
                    {srcQuery && (
                      <button
                        type="button"
                        aria-label="Clear starting location"
                        onClick={() => selectSourceEndpoint(null)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickMode((m) => (m === 'source' ? null : 'source'))}
                    title="Pick a building on the 3D map"
                    aria-label="Pick source on 3D map"
                    className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      pickMode === 'source'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pick</span>
                  </button>
                </div>

                {srcDropdownOpen && (
                  <div className="absolute top-[calc(100%+4px)] left-5 right-0 z-50 max-h-56 overflow-y-auto rounded-lg border border-sky-400/35 bg-slate-950 shadow-2xl">
                    {srcMatches.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-slate-400">
                        No matching floor, hall, or landmark
                      </div>
                    ) : (
                      srcMatches.map((ep) => (
                        <button
                          key={ep.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectSourceEndpoint(ep);
                          }}
                          className="flex w-full items-center justify-between gap-2 border-b border-white/8 px-3 py-2 text-left text-xs hover:bg-sky-500/15 last:border-b-0 cursor-pointer"
                        >
                          <span className="font-medium text-slate-100 truncate">{ep.name}</span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {ep.categoryLabel}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwapEndpoints}
                  disabled={!srcId && !dstId}
                  aria-label="Swap source and destination"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-300 bg-slate-800/70 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  <span>Swap</span>
                </button>
              </div>

              {/* Destination */}
              <div className="relative">
                <p className="text-[11px] font-medium text-amber-300/90 mb-1 pl-5.5">
                  2. Where are you going?
                </p>
                <div className="flex items-center gap-1.5">
                  <Flag className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  <div className="relative flex-1 min-w-0">
                    <input
                      type="text"
                      aria-label="Destination location or hall"
                      value={dstQuery}
                      onFocus={() => setDstDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setDstDropdownOpen(false), 160)}
                      onChange={(e) => {
                        setDstQuery(e.target.value);
                        if (dstId) setDstId('');
                        setDstDropdownOpen(true);
                      }}
                      placeholder="KE Auditorium, LH-4, Canteen..."
                      autoComplete="off"
                      className="w-full pr-7 pl-2.5 py-2 text-xs sm:text-sm bg-slate-800/90 border border-white/12 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-sky-500"
                    />
                    {dstQuery && (
                      <button
                        type="button"
                        aria-label="Clear destination"
                        onClick={() => selectDestEndpoint(null)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPickMode((m) => (m === 'destination' ? null : 'destination'))}
                    title="Pick a building on the 3D map"
                    aria-label="Pick destination on 3D map"
                    className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      pickMode === 'destination'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pick</span>
                  </button>
                </div>

                {dstDropdownOpen && (
                  <div className="absolute top-[calc(100%+4px)] left-5 right-0 z-50 max-h-56 overflow-y-auto rounded-lg border border-sky-400/35 bg-slate-950 shadow-2xl">
                    {dstMatches.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-slate-400">
                        No matching floor, hall, or landmark
                      </div>
                    ) : (
                      dstMatches.map((ep) => (
                        <button
                          key={ep.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            selectDestEndpoint(ep);
                          }}
                          className="flex w-full items-center justify-between gap-2 border-b border-white/8 px-3 py-2 text-left text-xs hover:bg-sky-500/15 last:border-b-0 cursor-pointer"
                        >
                          <span className="font-medium text-slate-100 truncate">{ep.name}</span>
                          <span className="text-[11px] text-slate-400 shrink-0">
                            {ep.categoryLabel}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {srcId && dstId && srcId === dstId && (
              <p className="text-xs text-amber-300">
                Choose two different locations to compute a PDR route.
              </p>
            )}

            {/* PDR Telemetry & Walking Controls */}
            {pdrPlan && pdrState && (
              <div className="pt-2.5 border-t border-white/10 flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-300 font-mono-tabular">
                    <span>
                      Steps <strong className="text-white">{totalStepsDisplay}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Heading <strong className="text-white">{Math.round(pdrState.headingDeg)}°</strong>
                    </span>
                  </div>
                  <span className="text-sm font-bold text-sky-300 font-mono-tabular">
                    {pdrState.arrived ? '0 m' : `${pdrState.remainingMeters} m`}
                    <span className="ml-1 text-xs font-normal text-slate-400">
                      / {Math.round(
                        awaitsBuildingEntry && pdrPlan.outdoorEndDistM !== null
                          ? pdrPlan.outdoorEndDistM
                          : pdrPlan.totalDistanceM
                      )} m
                    </span>
                  </span>
                </div>

                {/* PDR Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (pdrState.arrived) {
                        setPdrProgressM(0);
                        setEnteredBuildingForRoute(false);
                        setPendingEntryPlaceId(null);
                      }
                      setManualIndoorOverride(null);
                      setPdrAutoWalk((prev) => !prev);
                    }}
                    className={`flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      pdrAutoWalk
                        ? 'border-sky-400 bg-sky-500 text-slate-950'
                        : 'border-white/15 bg-slate-800 text-slate-100 hover:border-sky-400/60'
                    }`}
                  >
                    {pdrAutoWalk ? (
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{pdrAutoWalk ? 'Pause PDR' : pdrState.arrived ? 'Replay PDR' : 'Walk PDR'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePdrStep}
                    title="Take 1 PDR step of 0.72 m (W / Up Arrow)"
                    className="flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-slate-800 px-3 text-xs font-semibold text-slate-100 hover:border-sky-400/60 cursor-pointer"
                  >
                    <Footprints className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    <span>Step</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleImu}
                    title="Toggle device accelerometer step detection"
                    aria-pressed={imuEnabled}
                    className={`flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                      imuEnabled
                        ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                        : 'border-white/15 bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>IMU</span>
                  </button>
                </div>

                {imuNotice && (
                  <p className="text-[11px] text-slate-300 leading-snug">{imuNotice}</p>
                )}

                {pdrState.arrived && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span className="truncate">Arrived at {dstEndpoint?.shortLabel}</span>
                  </div>
                )}

                {/* Turn-by-Turn Steps (outdoor-only while still outside before entering the building) */}
                <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                  {(awaitsBuildingEntry
                    ? pdrPlan.steps.filter((st) => !st.indoor)
                    : pdrPlan.steps
                  ).map((st, idx) => {
                    const isActive = idx === pdrState.activeStepIndex && !pdrState.arrived;
                    const isDone = idx < pdrState.activeStepIndex || pdrState.arrived;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setManualIndoorOverride(null);
                          setPdrProgressM(st.startDistM + 0.05);
                        }}
                        className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                          isActive
                            ? 'border-sky-400/60 bg-sky-500/15 text-white'
                            : isDone
                              ? 'border-white/8 bg-slate-950/40 text-slate-400'
                              : 'border-white/10 bg-slate-950/70 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span className="font-mono-tabular font-bold text-sky-400 shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="flex-1 leading-snug">{st.text}</span>
                        {st.distMeters > 0 && (
                          <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                            {st.distMeters}m
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-400 leading-snug">
              {awaitsBuildingEntry
                ? 'Walk outdoors to the building entrance, then tap Enter Building to continue inside.'
                : '2D floor plans open automatically when a floor or lecture hall is chosen as Source or after you enter the destination building. Keys: W/↑ Step · A/D Turn · U/J Stairs.'}
            </p>
          </aside>
        )}

        {/* Campus Places Directory Panel */}
        {activePanel === 'places' && (
          <aside
            aria-label="Campus directory"
            className="bg-slate-900/95 border border-white/12 rounded-2xl p-3 shadow-xl flex flex-col gap-2.5 max-h-[60vh]"
          >
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search buildings and grounds..."
                aria-label="Search campus places"
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-800/80 border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-red-600"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="overflow-y-auto flex flex-col gap-1 pr-0.5">
              {filteredPlaces.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No campus locations match your filter.
                </p>
              ) : (
                filteredPlaces.map((place) => {
                  const cat = PLACE_CATEGORIES[place.category];
                  const isSelected = selectedId === place.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelectPlace(place.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-white text-slate-900'
                          : 'text-slate-200 hover:bg-slate-800/80'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="font-medium truncate">{place.name}</span>
                      <span
                        className={`ml-auto text-xs whitespace-nowrap ${
                          isSelected ? 'text-slate-600' : 'text-slate-400'
                        }`}
                      >
                        {cat.label}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Small Events Card with Predefined Destinations */}
      {hasEntered &&
        !showFloorPlan &&
        !mainFloorsOpen &&
        !pendingEntryPlaceId &&
        !(selectedPlace && selectedPlace.id !== 'main') && (
        <div
          ref={eventsPanelRef}
          className="fixed right-4 top-[152px] sm:top-4 z-30 flex flex-col items-end gap-2"
        >
          <button
            type="button"
            onClick={() => {
              setEventsOpen((prev) => !prev);
              setActivePanel(null);
            }}
            aria-expanded={eventsOpen}
            aria-label="Toggle campus events"
            className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm font-semibold shadow-xl transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
              eventsOpen
                ? 'bg-amber-400 border-amber-300 text-slate-950'
                : 'bg-slate-900/95 border-white/12 text-white hover:border-amber-400/60 hover:text-amber-200'
            }`}
          >
            <Calendar
              className={`w-4 h-4 shrink-0 ${eventsOpen ? 'text-slate-950' : 'text-amber-400'}`}
              aria-hidden="true"
            />
            <span>Events</span>
          </button>

          {eventsOpen && (
            <section
              aria-label="Campus events"
              className="w-64 sm:w-72 rounded-2xl border border-white/12 bg-slate-900/95 p-3 shadow-2xl flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="font-display text-sm font-semibold text-white">Events</h2>
                <button
                  type="button"
                  onClick={() => setEventsOpen(false)}
                  aria-label="Close events card"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {CAMPUS_EVENTS.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => handleSelectEvent(evt)}
                    className="w-full text-left rounded-xl border border-white/10 bg-slate-800/80 hover:border-amber-400/60 hover:bg-slate-800 px-3 py-2.5 transition-colors cursor-pointer flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-white truncate">
                        {evt.title}
                      </p>
                      <p className="text-[11px] text-amber-300/90 truncate mt-0.5">
                        {evt.venueLabel}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Top-Right Selected Building Details Card (hidden for Main Building, pending entry overlay, floor plan, or floors modal) */}
      {selectedPlace &&
        selectedPlace.id !== 'main' &&
        pendingEntryPlaceId !== selectedPlace.id &&
        !showFloorPlan &&
        !mainFloorsOpen && (
        <section
          aria-live="polite"
          aria-label="Selected building details"
          className="fixed z-20 right-4 top-4 left-4 sm:left-auto sm:w-88 bg-slate-900/95 border border-white/12 rounded-2xl p-4 shadow-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {selectedPlace.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span
                  className="inline-block w-2 h-2 rounded-xs mr-1.5 align-middle"
                  style={{ backgroundColor: PLACE_CATEGORIES[selectedPlace.category].color }}
                  aria-hidden="true"
                />
                <span>{PLACE_CATEGORIES[selectedPlace.category].label}</span>
                {selectedPlace.floors && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{selectedPlace.floors}</span>
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetOverview}
              aria-label="Close details and reset view"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
            {selectedPlace.description}
          </p>

          {selectedPlace.highlights.length > 0 && (
            <ul className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-1.5">
              {selectedPlace.highlights.map((item) => (
                <li
                  key={item}
                  className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2"
                >
                  <span
                    className="w-1.5 h-1.5 rounded-xs bg-slate-400 dark:bg-slate-500 mt-1.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {/* Floor Quick-Select for Source / Destination */}
          {selectedBuildingFloors.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-200/80 dark:border-white/10">
              <p className="text-[11px] font-semibold text-slate-400 mb-1.5">
                Start or navigate to a floor
              </p>
              <div className="flex flex-wrap gap-1.5">
                {selectedBuildingFloors.map((fl) => (
                  <button
                    key={fl.id}
                    type="button"
                    onClick={() => handleAssignEndpoint('source', fl.id)}
                    title={`Set ${fl.name} as Source (opens 2D floor plan)`}
                    className="px-2 py-1 rounded-md text-[11px] font-medium bg-slate-800 text-slate-200 hover:bg-emerald-500 hover:text-slate-950 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {fl.floorLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAssignEndpoint('source', `place:${selectedPlace.id}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                srcId === `place:${selectedPlace.id}`
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/35 hover:bg-emerald-500/25'
              }`}
            >
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
              <span>I&apos;m here</span>
            </button>
            <button
              type="button"
              onClick={() => handleAssignEndpoint('destination', `place:${selectedPlace.id}`)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                dstId === `place:${selectedPlace.id}`
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-amber-400/15 text-amber-200 border border-amber-400/35 hover:bg-amber-400/25'
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Go here</span>
            </button>
            <button
              type="button"
              onClick={handleResetOverview}
              className="px-3 py-2 rounded-xl text-xs font-semibold bg-white text-slate-950 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Overview
            </button>
          </div>
        </section>
      )}

      {/* Bottom-Center Collapsible Control Dock (hidden when floor plan, floors modal, or Main Building hero is open) */}
      {!showFloorPlan &&
        !mainFloorsOpen &&
        !isNavigatingOutdoor &&
        selectedPlace?.id !== 'main' &&
        !(pendingEntryPlaceId && selectedPlace?.id === pendingEntryPlaceId) && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-all duration-300 max-w-[95vw] ${
            hasEntered
              ? controlsCollapsed
                ? 'opacity-100 translate-y-[calc(100%-26px)]'
                : 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-6 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-t-xl text-[11px] font-medium bg-slate-900/95 border border-b-0 border-white/12 text-slate-300 hover:text-white shadow-sm cursor-pointer whitespace-nowrap"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            )}
          </button>

          <div className="bg-slate-900/95 border border-white/12 rounded-2xl px-2.5 py-2 shadow-xl flex flex-wrap items-center justify-center gap-2">
            {/* Camera Views Group: Overview & Aerial View */}
            <div
              role="group"
              aria-label="Camera views"
              className="flex items-center gap-1 p-1 bg-slate-800/90 border border-white/8 rounded-xl"
            >
              <Compass
                className="w-3.5 h-3.5 text-slate-400 ml-1.5 mr-0.5 shrink-0"
                aria-hidden="true"
              />
              {CAMERA_PRESETS.map((preset) => {
                const isActive = !selectedId && activePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`h-8 px-3 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-950 font-semibold shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden sm:block w-px h-6 bg-white/12" aria-hidden="true" />

            {/* Zoom / Reset / Grid Controls */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => sceneRef.current?.zoomBy(1.25)}
                aria-label="Zoom in"
                title="Zoom in"
                className="h-9 w-9 flex items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => sceneRef.current?.zoomBy(0.8)}
                aria-label="Zoom out"
                title="Zoom out"
                className="h-9 w-9 flex items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetOverview}
                aria-label="Reset camera overview"
                title="Reset view"
                className="h-9 px-2.5 flex items-center gap-1.5 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((prev) => !prev)}
                aria-label={showGrid ? 'Hide X/Y axis grid' : 'Show X/Y axis grid'}
                aria-pressed={showGrid}
                title={showGrid ? 'Hide X/Y grid' : 'Show X/Y grid'}
                className={`h-9 px-2.5 flex items-center gap-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showGrid
                    ? 'text-white bg-slate-800 border border-white/15'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Grid3x3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Grid</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
