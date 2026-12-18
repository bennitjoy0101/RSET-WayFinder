import React, { useState } from 'react';
import { Box, ChevronRight, Minus, Plus, SlidersHorizontal } from 'lucide-react';

export type RendererMode = 'canvas' | 'three';

interface MapHudAndControlsProps {
  pitchDeg: number;
  rendererMode: RendererMode;
  onChangeRendererMode: (mode: RendererMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onToggle3DView: () => void;
}

export const MapHudAndControls: React.FC<MapHudAndControlsProps> = ({
  pitchDeg,
  rendererMode,
  onChangeRendererMode,
  onZoomIn,
  onZoomOut,
  onToggle3DView,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const is3DActive = pitchDeg < 80;

  return (
    <div className="fixed right-4 bottom-4 z-20 max-sm:right-3 max-sm:bottom-3">
      {isOpen ? (
        <div
          role="region"
          aria-label="Map view controls"
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/95 p-1.5 shadow-2xl transition-transform duration-200 ease-out"
        >
          <div
            role="group"
            aria-label="Map renderer"
            className="flex items-center rounded-lg border border-white/10 bg-slate-950/80 p-0.5"
          >
            <button
              type="button"
              onClick={() => onChangeRendererMode('canvas')}
              aria-pressed={rendererMode === 'canvas'}
              title="Use 2.5D Canvas Renderer"
              className={`h-9 shrink-0 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                rendererMode === 'canvas'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Canvas
            </button>
            <button
              type="button"
              onClick={() => onChangeRendererMode('three')}
              aria-pressed={rendererMode === 'three'}
              title="Use Three.js Real-Time 3D Renderer"
              className={`h-9 shrink-0 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
                rendererMode === 'three'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              3D WebGL
            </button>
          </div>

          <button
            type="button"
            onClick={onZoomIn}
            title="Zoom In"
            aria-label="Zoom In"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-slate-800/80 text-slate-100 transition-colors hover:border-sky-400/60 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Plus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onZoomOut}
            title="Zoom Out"
            aria-label="Zoom Out"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-slate-800/80 text-slate-100 transition-colors hover:border-sky-400/60 hover:text-sky-300 focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <Minus className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggle3DView}
            aria-pressed={is3DActive}
            title={is3DActive ? 'Switch to 2D Top View' : 'Switch to 3D View'}
            className={`flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-sky-400 ${
              is3DActive
                ? 'border-sky-400 bg-sky-400/20 text-sky-300'
                : 'border-white/10 bg-slate-800/80 text-slate-200 hover:border-sky-400/60 hover:text-sky-300'
            }`}
          >
            <Box className="h-3.5 w-3.5" />
            <span>3D View</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            title="Hide controls tray"
            aria-label="Hide controls tray"
            className="grid h-10 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          title="Show map controls"
          aria-label="Show map controls"
          className="flex h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-white/15 bg-slate-900/90 px-3.5 text-xs font-semibold text-slate-100 shadow-2xl backdrop-blur-md transition-colors hover:border-sky-400/60 hover:text-white focus-visible:outline-2 focus-visible:outline-sky-400"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
          <span>View</span>
        </button>
      )}
    </div>
  );
};
