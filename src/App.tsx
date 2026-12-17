import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Eye,
  EyeOff,
  Flag,
  Grid3x3,
  Home,
  ListFilter,
  MapPin,
  Minus,
  Plus,
  Route,
  Search,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CAMPUS_PLACES,
  CATEGORIES,
  type CameraPresetId,
  type PlaceCategory,
} from './data/campusData';
import { findCampusRoute } from './data/campusNavigation';
import {
  CampusViewport,
  type CampusViewportHandle,
} from './components/CampusViewport';

export default function App() {
  const viewportRef = useRef<CampusViewportHandle | null>(null);

  const [hasEntered, setHasEntered] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('isometric');
  const [showLabels, setShowLabels] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [activePanel, setActivePanel] = useState<'places' | 'navigate' | null>(
    null,
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);

  // Campus walking navigation state
  const [sourceId, setSourceId] = useState('');
  const [destinationId, setDestinationId] = useState('');
  const [pickTarget, setPickTarget] = useState<'source' | 'destination' | null>(
    null,
  );

  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  const filteredPlaces = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CAMPUS_PLACES.filter((place) => {
      const catMatch = category === 'all' || place.category === category;
      const textMatch =
        !q ||
        place.name.toLowerCase().includes(q) ||
        place.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, category]);

  const visibleIds = useMemo(
    () => new Set(filteredPlaces.map((p) => p.id)),
    [filteredPlaces],
  );

  const selectedPlace = useMemo(
    () => CAMPUS_PLACES.find((p) => p.id === selectedId) ?? null,
    [selectedId],
  );

  const activeRoute = useMemo(
    () => findCampusRoute(sourceId, destinationId),
    [sourceId, destinationId],
  );

  const handleEnterCampus = () => {
    setHasEntered(true);
    setSelectedId(null);
    setActivePreset('isometric');
    viewportRef.current?.enterThroughGate();
  };

  const handleSelectPlace = (id: string) => {
    if (!hasEntered) setHasEntered(true);

    if (pickTarget === 'source') {
      setSourceId(id);
      if (destinationId === id) setDestinationId('');
      setPickTarget(null);
      setActivePanel('navigate');
      return;
    }

    if (pickTarget === 'destination') {
      setDestinationId(id);
      if (sourceId === id) setSourceId('');
      setPickTarget(null);
      setActivePanel('navigate');
      return;
    }

    setSelectedId(id);
    viewportRef.current?.flyToPlace(id);
  };

  const handleSetRouteEndpoint = (
    role: 'source' | 'destination',
    placeId: string,
  ) => {
    if (role === 'source') {
      setSourceId(placeId);
      if (destinationId === placeId) setDestinationId('');
    } else {
      setDestinationId(placeId);
      if (sourceId === placeId) setSourceId('');
    }
    setPickTarget(null);
    setActivePanel('navigate');
  };

  const handleSwapRoute = () => {
    setSourceId(destinationId);
    setDestinationId(sourceId);
  };

  const handleClearRoute = () => {
    setSourceId('');
    setDestinationId('');
    setPickTarget(null);
  };

  const handleResetOverview = () => {
    setSelectedId(null);
    setActivePreset('isometric');
    viewportRef.current?.flyToPreset('isometric');
  };

  const handleSelectPreset = (presetId: CameraPresetId) => {
    setSelectedId(null);
    setActivePreset(presetId);
    viewportRef.current?.flyToPreset(presetId);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!hasEntered && e.key === 'Enter') {
        handleEnterCampus();
        return;
      }
      if (e.key === 'Escape') {
        if (pickTarget) {
          setPickTarget(null);
          return;
        }
        handleResetOverview();
        setActivePanel(null);
      } else if (
        hasEntered &&
        e.key.toLowerCase() === 'h' &&
        document.activeElement?.tagName !== 'INPUT'
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasEntered, pickTarget]);

  return (
    <div className="relative w-full h-full select-none bg-[#101c28] text-slate-100">
      {/* Full-Viewport Interactive 3D Campus */}
      <CampusViewport
        ref={viewportRef}
        selectedId={selectedId}
        visibleIds={visibleIds}
        showLabels={showLabels}
        showGrid={showGrid}
        hasEntered={hasEntered}
        routePoints={activeRoute?.points ?? null}
        onSelectPlace={handleSelectPlace}
      />

      {/* Animated Main Gate Arrival Greeting (shown on first entry before navigating campus) */}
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
              Begin at the Rajagiri Vidya Peetham main gateway and step inside to explore every building, court, and ground in 3D.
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

      {/* Top-Left Brand & Collapsible Directory / Navigation Trigger */}
      <div
        className={`fixed top-4 left-4 z-20 flex flex-col gap-2.5 max-w-[calc(100vw-2rem)] sm:max-w-sm transition-all duration-300 ${
          hasEntered
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 -translate-y-3 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2 bg-slate-900/95 border border-white/12 rounded-xl px-3.5 py-2.5 shadow-md">
          <div className="min-w-0 pr-1">
            <h1 className="font-display text-base font-bold tracking-tight text-white leading-tight whitespace-nowrap">
              RSET Campus Explorer
            </h1>
            <p className="text-xs text-slate-400 whitespace-nowrap">
              Rajagiri School of Engineering &amp; Technology
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setActivePanel((p) => (p === 'places' ? null : 'places'))
              }
              aria-expanded={activePanel === 'places'}
              aria-label="Toggle campus directory"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activePanel === 'places'
                  ? 'bg-white text-slate-900'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Places</span>
              <span className="font-mono-tabular opacity-75">
                {filteredPlaces.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() =>
                setActivePanel((p) => (p === 'navigate' ? null : 'navigate'))
              }
              aria-expanded={activePanel === 'navigate'}
              aria-label="Toggle walking navigation"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activePanel === 'navigate' || activeRoute
                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Route className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Navigate</span>
            </button>
          </div>
        </div>

        {/* Collapsible Campus Navigation Drawer */}
        {activePanel === 'navigate' && (
          <aside
            aria-label="Campus walking navigation"
            className="bg-slate-900/95 border border-white/12 rounded-xl p-3.5 shadow-lg flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                Campus Walking Route
              </h2>
              {(sourceId || destinationId) && (
                <button
                  type="button"
                  onClick={handleClearRoute}
                  className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {pickTarget && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-sky-500/15 border border-sky-400/35 text-xs text-sky-200">
                <span>
                  Click any building or pin on the map to set{' '}
                  <strong className="text-white">
                    {pickTarget === 'source' ? 'Source' : 'Destination'}
                  </strong>
                  .
                </span>
                <button
                  type="button"
                  onClick={() => setPickTarget(null)}
                  className="text-sky-300 hover:text-white font-medium shrink-0 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {/* Source Picker */}
              <div className="flex items-center gap-1.5">
                <MapPin
                  className="w-4 h-4 text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label="Starting location"
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs sm:text-sm bg-slate-800/90 border border-white/12 rounded-lg text-slate-100 focus:outline-2 focus:outline-sky-500"
                >
                  <option value="">Select starting point...</option>
                  {CAMPUS_PLACES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setPickTarget((t) => (t === 'source' ? null : 'source'))
                  }
                  title="Click a building on the map to set source"
                  aria-label="Pick source on map"
                  className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    pickTarget === 'source'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pick</span>
                </button>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={handleSwapRoute}
                  disabled={!sourceId && !destinationId}
                  aria-label="Swap source and destination"
                  title="Swap start and destination"
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-300 bg-slate-800/70 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                  <span>Swap</span>
                </button>
              </div>

              {/* Destination Picker */}
              <div className="flex items-center gap-1.5">
                <Flag
                  className="w-4 h-4 text-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <select
                  aria-label="Destination location"
                  value={destinationId}
                  onChange={(e) => setDestinationId(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 text-xs sm:text-sm bg-slate-800/90 border border-white/12 rounded-lg text-slate-100 focus:outline-2 focus:outline-sky-500"
                >
                  <option value="">Select destination...</option>
                  {CAMPUS_PLACES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setPickTarget((t) =>
                      t === 'destination' ? null : 'destination',
                    )
                  }
                  title="Click a building on the map to set destination"
                  aria-label="Pick destination on map"
                  className={`flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    pickTarget === 'destination'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pick</span>
                </button>
              </div>
            </div>

            {sourceId && destinationId && sourceId === destinationId && (
              <p className="text-xs text-amber-300">
                Choose two different locations to show a walking path.
              </p>
            )}

            {activeRoute && (
              <div className="pt-2.5 border-t border-white/10 flex flex-col gap-1">
                <div className="flex items-center gap-2 text-xs text-slate-200">
                  <span className="font-mono-tabular font-semibold text-sky-300">
                    ~{activeRoute.distanceMeters} m
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {activeRoute.walkMinutes} min walk
                  </span>
                </div>
                {activeRoute.viaLabels.length > 0 && (
                  <p className="text-xs text-slate-400">
                    Via {activeRoute.viaLabels.join(' → ')}
                  </p>
                )}
              </div>
            )}

            <p className="text-[11px] text-slate-400 leading-snug">
              Tip: You can also click any building on the map and choose Set as Source or Set as Destination.
            </p>
          </aside>
        )}

        {/* Collapsible Search & Campus Directory Drawer */}
        {activePanel === 'places' && (
          <aside
            aria-label="Campus directory"
            className="bg-slate-900/95 border border-white/12 rounded-xl p-3 shadow-lg flex flex-col gap-2.5 max-h-[62vh]"
          >
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search buildings and grounds..."
                aria-label="Search campus places"
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-800/80 border border-white/10 rounded-lg text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-red-600"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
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
                  const cat = CATEGORIES[place.category];
                  const active = selectedId === place.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelectPlace(place.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-sm transition-colors cursor-pointer ${
                        active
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
                          active ? 'text-slate-600' : 'text-slate-400'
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

      {/* Selected Building Inspector Card */}
      {selectedPlace && (
        <section
          aria-live="polite"
          aria-label="Selected building details"
          className="fixed z-20 right-4 top-14 left-4 sm:left-auto sm:w-84 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-white/12 rounded-xl p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {selectedPlace.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                <span
                  className="inline-block w-2 h-2 rounded-xs mr-1.5 align-middle"
                  style={{
                    backgroundColor: CATEGORIES[selectedPlace.category].color,
                  }}
                  aria-hidden="true"
                />
                <span>{CATEGORIES[selectedPlace.category].label}</span>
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

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSetRouteEndpoint('source', selectedPlace.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                sourceId === selectedPlace.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30 hover:bg-emerald-500/25'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Set as Source</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleSetRouteEndpoint('destination', selectedPlace.id)
              }
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                destinationId === selectedPlace.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25'
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Set as Destination</span>
            </button>
            <button
              type="button"
              onClick={handleResetOverview}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-white text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              Back to Overview
            </button>
            {selectedPlace.id === 'main' && (
              <button
                type="button"
                onClick={() => handleSelectPreset('main-front')}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                Front Elevation
              </button>
            )}
          </div>
        </section>
      )}

      {/* Collapsible Unified Bottom Control Dock (Zero Viewport Occlusion) */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-all duration-300 max-w-[95vw] ${
          !hasEntered
            ? 'opacity-0 translate-y-6 pointer-events-none'
            : dockCollapsed
              ? 'opacity-100 translate-y-[calc(100%-26px)]'
              : 'opacity-100 translate-y-0'
        }`}
      >
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-t-lg text-[11px] font-medium bg-white/95 dark:bg-slate-900/95 border border-b-0 border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shadow-sm cursor-pointer whitespace-nowrap"
        >
          {dockCollapsed ? (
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

        <div className="bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-white/12 rounded-xl px-3 py-2 shadow-lg flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          {/* Category Filters */}
          <div
            role="group"
            aria-label="Filter campus places"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === 'all'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              All
            </button>
            {(Object.keys(CATEGORIES) as PlaceCategory[]).map((catKey) => {
              const cat = CATEGORIES[catKey];
              const active = category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => setCategory(catKey)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div
            className="hidden sm:block w-px h-5 bg-slate-200 dark:bg-white/12"
            aria-hidden="true"
          />

          {/* Camera Angle Presets */}
          <div
            role="group"
            aria-label="Camera views"
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
          >
            <Compass
              className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-1.5 mr-0.5 shrink-0"
              aria-hidden="true"
            />
            {CAMERA_PRESETS.map((preset) => {
              const active = !selectedId && activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div
            className="hidden sm:block w-px h-5 bg-slate-200 dark:bg-white/12"
            aria-hidden="true"
          />

          {/* Viewport Actions: Zoom, Reset, Labels, Theme */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => viewportRef.current?.zoomBy(1.25)}
              aria-label="Zoom in"
              title="Zoom in"
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => viewportRef.current?.zoomBy(1 / 1.25)}
              aria-label="Zoom out"
              title="Zoom out"
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleResetOverview}
              aria-label="Reset camera overview"
              title="Reset view"
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              aria-label={showLabels ? 'Hide map labels' : 'Show map labels'}
              title={showLabels ? 'Hide labels' : 'Show labels'}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                showLabels
                  ? 'text-slate-900 bg-slate-100 dark:text-white dark:bg-slate-800'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {showLabels ? (
                <Eye className="w-4 h-4" />
              ) : (
                <EyeOff className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-label={showGrid ? 'Hide X/Y axis grid' : 'Show X/Y axis grid'}
              title={showGrid ? 'Hide X/Y grid' : 'Show X/Y grid'}
              className={`p-2 rounded-lg transition-colors cursor-pointer ${
                showGrid
                  ? 'text-white bg-slate-800'
                  : 'text-slate-400 hover:bg-slate-800'
              }`}
            >
              <Grid3x3 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
