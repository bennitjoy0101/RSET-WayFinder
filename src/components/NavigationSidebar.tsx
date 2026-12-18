import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  Compass,
  Flag,
  Footprints,
  MapPin,
  Pause,
  Play,
  Route,
  X,
} from 'lucide-react';
import {
  CampusLocation,
  RouteStep,
  filterLocations,
} from '../data/campusData';

interface NavigationSidebarProps {
  isOpen: boolean;
  onToggleOpen: (open: boolean) => void;
  srcLoc: CampusLocation | null;
  dstLoc: CampusLocation | null;
  onSelectSource: (loc: CampusLocation | null) => void;
  onSelectDest: (loc: CampusLocation | null) => void;
  onSwapEndpoints: () => void;
  hasRoute: boolean;
  totalDistanceM: number;
  remainingDistanceM: number;
  steps: RouteStep[];
  onCalculateRoute: (src: CampusLocation | null, dst: CampusLocation | null) => void;
  onClearRoute: () => void;
  onFocusNode: (nodeId: string) => void;
  pdrAutoWalk: boolean;
  onToggleAutoWalk: () => void;
  onPdrStep: () => void;
  onResetHome: () => void;
  pdrArrived: boolean;
}

export const NavigationSidebar: React.FC<NavigationSidebarProps> = ({
  isOpen,
  onToggleOpen,
  srcLoc,
  dstLoc,
  onSelectSource,
  onSelectDest,
  onSwapEndpoints,
  hasRoute,
  totalDistanceM,
  remainingDistanceM,
  steps,
  onCalculateRoute,
  onClearRoute,
  onFocusNode,
  pdrAutoWalk,
  onToggleAutoWalk,
  onPdrStep,
  onResetHome,
  pdrArrived,
}) => {
  const [srcQuery, setSrcQuery] = useState(srcLoc?.name ?? '');
  const [dstQuery, setDstQuery] = useState(dstLoc?.name ?? '');
  const [srcOpen, setSrcOpen] = useState(false);
  const [dstOpen, setDstOpen] = useState(false);

  React.useEffect(() => {
    setSrcQuery(srcLoc ? srcLoc.name : '');
  }, [srcLoc]);

  React.useEffect(() => {
    setDstQuery(dstLoc ? dstLoc.name : '');
  }, [dstLoc]);

  const srcMatches = useMemo(() => filterLocations(srcQuery), [srcQuery]);
  const dstMatches = useMemo(() => filterLocations(dstQuery), [dstQuery]);

  const handleCalculateClick = () => {
    let resolvedSrc = srcLoc;
    let resolvedDst = dstLoc;
    if (!resolvedSrc && srcQuery.trim()) {
      const m = filterLocations(srcQuery);
      if (m[0]) {
        resolvedSrc = m[0];
        onSelectSource(m[0]);
      }
    }
    if (!resolvedDst && dstQuery.trim()) {
      const m = filterLocations(dstQuery);
      if (m[0]) {
        resolvedDst = m[0];
        onSelectDest(m[0]);
      }
    }
    if (resolvedSrc && resolvedDst) {
      onCalculateRoute(resolvedSrc, resolvedDst);
    }
  };

  const handleResetClick = () => {
    setSrcQuery('');
    setDstQuery('');
    setSrcOpen(false);
    setDstOpen(false);
    onResetHome();
  };

  return (
    <>
      <aside
        aria-label="Campus route tray"
        className={`fixed top-4 bottom-4 left-4 z-20 flex w-[356px] max-w-[calc(100vw-32px)] flex-col rounded-2xl border border-white/10 bg-slate-900/92 shadow-2xl backdrop-blur-xl transition-transform duration-200 ease-out max-sm:top-3 max-sm:bottom-auto max-sm:left-3 max-sm:max-h-[60vh] max-sm:w-[calc(100vw-24px)] ${
          isOpen ? 'translate-x-0' : '-translate-x-[calc(100%+28px)]'
        }`}
      >
        {/* Tray Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <span className="truncate text-sm font-bold tracking-tight text-slate-50">
            Campus Navigator
          </span>
          <button
            type="button"
            onClick={() => onToggleOpen(false)}
            title="Hide navigation tray"
            aria-label="Hide navigation tray"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 text-slate-300 transition-colors hover:border-sky-400/60 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="custom-scrollbar flex flex-1 flex-col gap-3.5 overflow-y-auto p-4">
          {/* Source & Destination Inputs */}
          <div className="flex flex-col gap-3">
            {/* Source */}
            <div className="relative">
              <label
                htmlFor="source-input"
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-300"
              >
                <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                <span>Source</span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="source-input"
                  type="text"
                  value={srcQuery}
                  onFocus={() => setSrcOpen(true)}
                  onBlur={() => setTimeout(() => setSrcOpen(false), 150)}
                  onChange={(e) => {
                    setSrcQuery(e.target.value);
                    onSelectSource(null);
                    setSrcOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && srcMatches[0]) {
                      onSelectSource(srcMatches[0]);
                      setSrcOpen(false);
                    }
                  }}
                  placeholder="Room, floor (LH-1, KE LH - 1), or gate..."
                  autoComplete="off"
                  className="h-10 w-full rounded-lg border border-white/15 bg-slate-950/90 pr-9 pl-3 text-[13px] text-slate-50 placeholder-slate-500 outline-none transition-colors focus:border-sky-400"
                />
                {srcQuery && (
                  <button
                    type="button"
                    aria-label="Clear source"
                    onClick={() => {
                      setSrcQuery('');
                      onSelectSource(null);
                      onClearRoute();
                    }}
                    className="absolute right-2 grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              {srcOpen && (
                <div className="custom-scrollbar absolute top-[calc(100%+4px)] right-0 left-0 z-50 max-h-56 overflow-y-auto rounded-xl border border-sky-400/35 bg-slate-950 shadow-2xl">
                  {srcMatches.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-400">
                      No matching location found
                    </div>
                  ) : (
                    srcMatches.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onSelectSource(loc);
                          setSrcOpen(false);
                        }}
                        className="flex w-full flex-col gap-0.5 border-b border-white/10 px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-sky-400/15"
                      >
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {loc.name}
                        </span>
                        <span className="truncate text-[11px] text-slate-400">{loc.hint}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Destination */}
            <div className="relative">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="dest-input"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-300"
                >
                  <Flag className="h-3.5 w-3.5 text-orange-400" />
                  <span>Destination</span>
                </label>
                <button
                  type="button"
                  onClick={onSwapEndpoints}
                  title="Swap source and destination"
                  className="flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold text-slate-300 transition-colors hover:bg-white/10 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  <ArrowUpDown className="h-3 w-3" />
                  <span>Swap</span>
                </button>
              </div>
              <div className="relative flex items-center">
                <input
                  id="dest-input"
                  type="text"
                  value={dstQuery}
                  onFocus={() => setDstOpen(true)}
                  onBlur={() => setTimeout(() => setDstOpen(false), 150)}
                  onChange={(e) => {
                    setDstQuery(e.target.value);
                    onSelectDest(null);
                    setDstOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && dstMatches[0]) {
                      onSelectDest(dstMatches[0]);
                      setDstOpen(false);
                    }
                  }}
                  placeholder="Room, floor (KE Auditorium, Chavara Hall)..."
                  autoComplete="off"
                  className="h-10 w-full rounded-lg border border-white/15 bg-slate-950/90 pr-9 pl-3 text-[13px] text-slate-50 placeholder-slate-500 outline-none transition-colors focus:border-sky-400"
                />
                {dstQuery && (
                  <button
                    type="button"
                    aria-label="Clear destination"
                    onClick={() => {
                      setDstQuery('');
                      onSelectDest(null);
                      onClearRoute();
                    }}
                    className="absolute right-2 grid h-6 w-6 place-items-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              {dstOpen && (
                <div className="custom-scrollbar absolute top-[calc(100%+4px)] right-0 left-0 z-50 max-h-56 overflow-y-auto rounded-xl border border-sky-400/35 bg-slate-950 shadow-2xl">
                  {dstMatches.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-400">
                      No matching location found
                    </div>
                  ) : (
                    dstMatches.map((loc) => (
                      <button
                        key={loc.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          onSelectDest(loc);
                          setDstOpen(false);
                        }}
                        className="flex w-full flex-col gap-0.5 border-b border-white/10 px-3 py-2 text-left transition-colors last:border-b-0 hover:bg-sky-400/15"
                      >
                        <span className="truncate text-xs font-semibold text-slate-100">
                          {loc.name}
                        </span>
                        <span className="truncate text-[11px] text-slate-400">{loc.hint}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCalculateClick}
                className="flex h-10 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-sky-500 px-4 text-[13px] font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-white"
              >
                <Route className="h-4 w-4" />
                <span>Get Directions</span>
              </button>
              <button
                type="button"
                onClick={handleResetClick}
                title="Clear all fields and return to home screen"
                className="h-10 shrink-0 rounded-lg border border-white/15 bg-slate-800/80 px-3.5 text-[13px] font-semibold text-slate-200 transition-colors hover:border-sky-400/60 hover:text-white"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="border-t border-white/10" />

          {/* Distance, PDR Navigation & Directions */}
          {hasRoute ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300">
                  {pdrArrived ? 'Arrived' : 'Remaining Distance'}
                </span>
                <span className="text-lg font-bold text-sky-400 font-mono-tabular">
                  {pdrArrived ? '0 m' : `${remainingDistanceM} m`}
                  <span className="ml-1.5 text-xs font-medium text-slate-400">
                    / {totalDistanceM} m
                  </span>
                </span>
              </div>

              {/* PDR Walking Controls */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleAutoWalk}
                  className={`flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                    pdrAutoWalk
                      ? 'border-sky-400 bg-sky-400/20 text-sky-300'
                      : 'border-white/15 bg-slate-800/80 text-slate-100 hover:border-sky-400/60'
                  }`}
                >
                  {pdrAutoWalk ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{pdrAutoWalk ? 'Pause PDR' : 'Walk PDR'}</span>
                </button>
                <button
                  type="button"
                  onClick={onPdrStep}
                  title="Take 1 PDR step forward (W / Up Arrow)"
                  className="flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-white/15 bg-slate-800/80 px-3 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/60"
                >
                  <Footprints className="h-3.5 w-3.5 text-sky-400" />
                  <span>Step</span>
                </button>
              </div>

              {pdrArrived && (
                <div
                  role="status"
                  aria-live="polite"
                  className="flex items-center gap-2 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="truncate">
                    Your destination has arrived{dstLoc ? `: ${dstLoc.name}` : '.'}
                  </span>
                </div>
              )}

              <div className="text-xs font-semibold text-slate-300">Directions</div>
              <div className="custom-scrollbar flex flex-1 flex-col gap-2 overflow-y-auto pr-0.5">
                {steps.map((st, idx) => (
                  <button
                    key={`${st.nodeId}-${idx}`}
                    type="button"
                    onClick={() => onFocusNode(st.nodeId)}
                    className="flex items-start gap-2.5 rounded-lg border border-white/10 bg-slate-950/60 p-2.5 text-left transition-colors hover:border-sky-400/60"
                  >
                    <span className="mt-0.5 text-xs font-bold text-sky-400 font-mono-tabular">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs leading-relaxed text-slate-100">{st.text}</div>
                      {st.dist > 0 && (
                        <div className="mt-0.5 text-[11px] text-slate-400 font-mono-tabular">
                          {st.dist} m
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs leading-relaxed text-slate-400">
              Select a source and destination to view distance and directions.
            </p>
          )}
        </div>
      </aside>

      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggleOpen(true)}
          className="fixed top-4 left-4 z-25 flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-slate-900/90 px-4 text-xs font-semibold text-slate-100 shadow-2xl backdrop-blur-md transition-colors hover:border-sky-400/60 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400 max-sm:top-3 max-sm:left-3"
        >
          <Compass className="h-4 w-4 text-sky-400" />
          <span>Directions</span>
        </button>
      )}
    </>
  );
};
