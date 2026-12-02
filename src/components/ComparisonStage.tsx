import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Columns2,
  Contrast,
  Eye,
  Image as ImageIcon,
  Minus,
  MoveHorizontal,
  Plus,
  Search,
  Upload,
} from 'lucide-react';
import { LoadedImageSource, UpscaleProgress, UpscaleResult } from '../utils/upscaleCanvas';
import { TargetDimensions } from '../utils/imageMath';

export type ViewMode = 'split' | 'side-by-side' | 'after' | 'before';

interface ComparisonStageProps {
  source: LoadedImageSource | null;
  result: UpscaleResult | null;
  targetDimensions: TargetDimensions | null;
  isProcessing: boolean;
  progress: UpscaleProgress;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  darkStage: boolean;
  onToggleDarkStage: () => void;
  onDropFile: (file: File) => void;
  onTriggerUpload: () => void;
  isStale: boolean;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.5;

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z * 100) / 100));
}

function clampPan(
  pan: { x: number; y: number },
  scale: number,
  width: number,
  height: number
): { x: number; y: number } {
  if (scale <= 1 || width <= 0 || height <= 0) {
    return { x: 0, y: 0 };
  }
  const maxPanX = width * (scale - 1);
  const maxPanY = height * (scale - 1);
  return {
    x: Math.max(-maxPanX, Math.min(0, pan.x)),
    y: Math.max(-maxPanY, Math.min(0, pan.y)),
  };
}

export const ComparisonStage: React.FC<ComparisonStageProps> = ({
  source,
  result,
  targetDimensions,
  isProcessing,
  progress,
  viewMode,
  onViewModeChange,
  darkStage,
  onToggleDarkStage,
  onDropFile,
  onTriggerUpload,
  isStale,
}) => {
  const [splitPercent, setSplitPercent] = useState(50);
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [loupeEnabled, setLoupeEnabled] = useState(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number }>({ x: 52, y: 42 });
  const [isTouchInteraction, setIsTouchInteraction] = useState(false);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isPeekingOriginal, setIsPeekingOriginal] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sidePaneRef = useRef<HTMLDivElement>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragModeRef = useRef<'none' | 'pan' | 'split' | 'loupe' | 'pinch'>('none');
  const handleDraggingRef = useRef(false);
  const dragStartRef = useRef<{
    clientX: number;
    clientY: number;
    startPan: { x: number; y: number };
  }>({ clientX: 0, clientY: 0, startPan: { x: 0, y: 0 } });
  const pinchStartRef = useRef<{
    dist: number;
    startZoom: number;
    imgFocusX: number;
    imgFocusY: number;
  } | null>(null);

  const zoomRef = useRef(zoomScale);
  const panRef = useRef(pan);
  const stageSizeRef = useRef(stageSize);
  zoomRef.current = zoomScale;
  panRef.current = pan;
  stageSizeRef.current = stageSize;

  // Reset zoom, pan, peek, and error state when loading a different photo
  useEffect(() => {
    setImgError(false);
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
    setSplitPercent(50);
    setIsPeekingOriginal(false);
    activePointersRef.current.clear();
    dragModeRef.current = 'none';
  }, [source?.id, source?.srcUrl]);

  // Keep stage dimensions synced cleanly for clamping & loupe coordinates
  useEffect(() => {
    const el = viewMode === 'side-by-side' ? sidePaneRef.current : stageRef.current;
    if (!el) return;
    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
        setPan((prev) => clampPan(prev, zoomRef.current, rect.width, rect.height));
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(syncSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [source?.id, source?.srcUrl, result?.blobUrl, viewMode, loupeEnabled]);

  const applyZoomAroundPoint = useCallback(
    (nextScaleRaw: number, anchorX: number, anchorY: number) => {
      const { width, height } = stageSizeRef.current;
      const prevScale = zoomRef.current;
      const prevPan = panRef.current;
      const nextScale = clampZoom(nextScaleRaw);

      if (nextScale <= 1 || width <= 0 || height <= 0) {
        setZoomScale(1);
        setPan({ x: 0, y: 0 });
        return;
      }

      const imgX = (anchorX - prevPan.x) / prevScale;
      const imgY = (anchorY - prevPan.y) / prevScale;
      const nextPan = clampPan(
        {
          x: anchorX - imgX * nextScale,
          y: anchorY - imgY * nextScale,
        },
        nextScale,
        width,
        height
      );

      setZoomScale(nextScale);
      setPan(nextPan);
    },
    []
  );

  const handleStepZoom = (delta: number) => {
    const { width, height } = stageSizeRef.current;
    const next = zoomScale + delta;
    applyZoomAroundPoint(next, width / 2, height / 2);
  };

  const handleResetZoom = () => {
    setZoomScale(1);
    setPan({ x: 0, y: 0 });
  };

  // Mouse wheel & trackpad pinch zoom directly over the image frame
  useEffect(() => {
    const targets = [stageRef.current, sidePaneRef.current].filter(Boolean) as HTMLDivElement[];
    if (targets.length === 0 || !source) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const targetEl = e.currentTarget as HTMLElement;
      const rect = targetEl.getBoundingClientRect();
      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;
      const factor = e.ctrlKey ? 1 - e.deltaY * 0.01 : e.deltaY < 0 ? 1.15 : 0.87;
      applyZoomAroundPoint(zoomRef.current * factor, anchorX, anchorY);
    };

    targets.forEach((el) => el.addEventListener('wheel', handleWheel, { passive: false }));
    return () => {
      targets.forEach((el) => el.removeEventListener('wheel', handleWheel));
    };
  }, [source, viewMode, applyZoomAroundPoint]);

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(2, Math.min(98, Math.round(pct * 10) / 10)));
  }, []);

  const updateLoupeFromClient = useCallback((clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(4, Math.min(96, ((clientY - rect.top) / rect.height) * 100));
    setLoupePos({ x, y });
  }, []);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (handleDraggingRef.current) return;
    const isTouch = e.pointerType === 'touch';
    setIsTouchInteraction(isTouch);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = e.currentTarget.getBoundingClientRect();
      const localMidX = midX - rect.left;
      const localMidY = midY - rect.top;

      dragModeRef.current = 'pinch';
      pinchStartRef.current = {
        dist,
        startZoom: zoomRef.current,
        imgFocusX: (localMidX - panRef.current.x) / zoomRef.current,
        imgFocusY: (localMidY - panRef.current.y) / zoomRef.current,
      };
      return;
    }

    if (loupeEnabled && result && viewMode !== 'side-by-side') {
      dragModeRef.current = 'loupe';
      updateLoupeFromClient(e.clientX, e.clientY);
      return;
    }

    if (zoomRef.current > 1) {
      dragModeRef.current = 'pan';
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        startPan: panRef.current,
      };
      return;
    }

    if (viewMode === 'split' && result) {
      dragModeRef.current = 'split';
      updateSplitFromClientX(e.clientX);
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (handleDraggingRef.current) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (
      dragModeRef.current === 'pinch' &&
      activePointersRef.current.size >= 2 &&
      pinchStartRef.current
    ) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const rect = e.currentTarget.getBoundingClientRect();
      const localMidX = midX - rect.left;
      const localMidY = midY - rect.top;

      const nextZoom = clampZoom(pinchStartRef.current.startZoom * (dist / pinchStartRef.current.dist));
      const { width, height } = stageSizeRef.current;

      if (nextZoom <= 1 || width <= 0 || height <= 0) {
        setZoomScale(1);
        setPan({ x: 0, y: 0 });
      } else {
        const nextPan = clampPan(
          {
            x: localMidX - pinchStartRef.current.imgFocusX * nextZoom,
            y: localMidY - pinchStartRef.current.imgFocusY * nextZoom,
          },
          nextZoom,
          width,
          height
        );
        setZoomScale(nextZoom);
        setPan(nextPan);
      }
      return;
    }

    if (dragModeRef.current === 'loupe' || (loupeEnabled && result && !isTouchInteraction)) {
      if (e.pointerType === 'touch') setIsTouchInteraction(true);
      if (viewMode !== 'side-by-side') {
        updateLoupeFromClient(e.clientX, e.clientY);
      }
      return;
    }

    if (dragModeRef.current === 'pan') {
      const { width, height } = stageSizeRef.current;
      const dx = e.clientX - dragStartRef.current.clientX;
      const dy = e.clientY - dragStartRef.current.clientY;
      setPan(
        clampPan(
          {
            x: dragStartRef.current.startPan.x + dx,
            y: dragStartRef.current.startPan.y + dy,
          },
          zoomRef.current,
          width,
          height
        )
      );
      return;
    }

    if (dragModeRef.current === 'split') {
      updateSplitFromClientX(e.clientX);
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragModeRef.current = 'none';
    } else if (activePointersRef.current.size === 1 && zoomRef.current > 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      dragModeRef.current = 'pan';
      dragStartRef.current = {
        clientX: remaining.x,
        clientY: remaining.y,
        startPan: panRef.current,
      };
    }
  };

  // Handle-isolated pointer handlers so Split line can always be dragged even when zoomed in
  const handleSplitThumbPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    handleDraggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors
    }
    updateSplitFromClientX(e.clientX);
  };

  const handleSplitThumbPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!handleDraggingRef.current) return;
    e.stopPropagation();
    updateSplitFromClientX(e.clientX);
  };

  const handleSplitThumbPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    handleDraggingRef.current = false;
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSplitPercent((prev) => Math.max(2, prev - 3));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setSplitPercent((prev) => Math.min(98, prev + 3));
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverFile(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOverFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setImgError(false);
      onDropFile(file);
    }
  };

  const afterSrc = result?.blobUrl ?? source?.srcUrl ?? '';
  const hasEnhanced = Boolean(result);
  const isZoomed = zoomScale > 1.001;

  const transformStyle: React.CSSProperties = {
    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
    transformOrigin: '0 0',
    willChange: isZoomed ? 'transform' : undefined,
  };

  // Exact photo aspect ratio box style with zero empty margins
  const exactRatioStageStyle: React.CSSProperties | undefined = source
    ? {
        aspectRatio: `${source.width} / ${source.height}`,
        width: `min(100%, calc(72svh * ${source.width} / ${source.height}))`,
      }
    : undefined;

  const zoomPercentLabel = isZoomed ? `${Math.round(zoomScale * 100)}%` : 'Fit';

  return (
    <div className="flex flex-col gap-3">
      {/* Stage Top Toolbar Card */}
      <div className="flex flex-col rounded-xl border border-amber-900/15 bg-white/84 backdrop-blur-md overflow-hidden shadow-lg dark:border-amber-200/[0.12] dark:bg-[#0B0E14]/72">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5">
          <div
            role="tablist"
            aria-label="Comparison view mode"
            className="grid grid-cols-4 sm:inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 p-1 dark:bg-[#07090E]/75"
          >
            {(
              [
                { id: 'split', label: 'Split', mobileLabel: 'Split' },
                { id: 'side-by-side', label: 'Side by Side', mobileLabel: 'Side' },
                { id: 'after', label: 'Enhanced', mobileLabel: 'Enhanced' },
                { id: 'before', label: 'Original', mobileLabel: 'Original' },
              ] as { id: ViewMode; label: string; mobileLabel: string }[]
            ).map((tab) => {
              const active = viewMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setIsPeekingOriginal(false);
                    onViewModeChange(tab.id);
                  }}
                  className={`min-h-[38px] sm:min-h-[32px] rounded-md px-2 sm:px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-amber-800 shadow-xs dark:bg-white/[0.12] dark:text-amber-300'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-1.5 sm:gap-2">
            <div className="flex items-center gap-1.5">
              {viewMode !== 'side-by-side' && viewMode !== 'before' && (
                <button
                  type="button"
                  aria-pressed={isPeekingOriginal}
                  aria-label="Hold to peek original photo"
                  title="Hold to peek original"
                  disabled={!hasEnhanced || isProcessing}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setIsPeekingOriginal(true);
                  }}
                  onPointerUp={() => setIsPeekingOriginal(false)}
                  onPointerLeave={() => setIsPeekingOriginal(false)}
                  onPointerCancel={() => setIsPeekingOriginal(false)}
                  onBlur={() => setIsPeekingOriginal(false)}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      setIsPeekingOriginal(true);
                    }
                  }}
                  onKeyUp={() => setIsPeekingOriginal(false)}
                  className={`inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-xs font-medium select-none transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
                    isPeekingOriginal
                      ? 'border-amber-700 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                      : 'border-slate-200/80 bg-white/75 text-slate-700 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Hold Original</span>
                  <span className="sm:hidden">Orig</span>
                </button>
              )}

              {viewMode !== 'side-by-side' && (
                <button
                  type="button"
                  aria-pressed={loupeEnabled}
                  disabled={!hasEnhanced}
                  onClick={() => {
                    setIsPeekingOriginal(false);
                    setLoupeEnabled((v) => !v);
                  }}
                  className={`inline-flex min-h-[36px] sm:min-h-[34px] items-center gap-1.5 rounded-lg border px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 cursor-pointer ${
                    loupeEnabled
                      ? 'border-amber-700 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                      : 'border-slate-200/80 bg-white/75 text-slate-700 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">Face Loupe</span>
                  <span className="sm:hidden">Loupe</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Zoom controls"
                className="inline-flex items-center gap-0.5 rounded-lg bg-slate-200/70 p-1 dark:bg-[#07090E]/75"
              >
                <button
                  type="button"
                  aria-label="Zoom out"
                  disabled={!source || zoomScale <= MIN_ZOOM}
                  onClick={() => handleStepZoom(-ZOOM_STEP)}
                  className="inline-flex min-h-[32px] min-w-[30px] sm:min-h-[28px] sm:min-w-[28px] items-center justify-center rounded-md text-slate-700 hover:bg-white hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Reset zoom to fit"
                  disabled={!source}
                  onClick={handleResetZoom}
                  className={`min-h-[32px] sm:min-h-[28px] min-w-[44px] sm:min-w-[48px] rounded-md px-1.5 sm:px-2 text-xs font-mono font-semibold tabular-nums transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isZoomed
                      ? 'bg-white text-amber-800 shadow-xs dark:bg-white/[0.12] dark:text-amber-300'
                      : 'bg-white text-slate-900 shadow-xs dark:bg-white/[0.12] dark:text-slate-100'
                  }`}
                >
                  {zoomPercentLabel}
                </button>
                <button
                  type="button"
                  aria-label="Zoom in"
                  disabled={!source || zoomScale >= MAX_ZOOM}
                  onClick={() => handleStepZoom(ZOOM_STEP)}
                  className="inline-flex min-h-[32px] min-w-[30px] sm:min-h-[28px] sm:min-w-[28px] items-center justify-center rounded-md text-slate-700 hover:bg-white hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={onToggleDarkStage}
                aria-label={darkStage ? 'Switch to light canvas backdrop' : 'Switch to dark canvas backdrop'}
                title={darkStage ? 'Light backdrop for transparent PNG' : 'Dark backdrop for transparent PNG'}
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white/75 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12] dark:hover:text-white cursor-pointer"
              >
                <Contrast className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Subtle Guidance Strip */}
        {loupeEnabled && hasEnhanced && viewMode !== 'side-by-side' ? (
          <div className="border-t border-amber-200/80 bg-amber-50/85 px-3 py-1.5 text-center text-[11px] sm:text-xs font-medium text-amber-950 dark:border-white/[0.06] dark:bg-amber-500/[0.14] dark:text-amber-200">
            <span className="sm:hidden">Touch and drag over any face to inspect 2.5× Orig vs Clear</span>
            <span className="hidden sm:inline">Move cursor over any face to inspect 2.5× Orig vs Clear</span>
          </div>
        ) : isZoomed && viewMode === 'split' && hasEnhanced ? (
          <div className="border-t border-slate-200/70 bg-slate-50/75 px-3 py-1 text-center text-[11px] text-slate-600 dark:border-white/[0.06] dark:bg-[#07090E]/55 dark:text-slate-300">
            Drag photo to pan · Drag center handle to slide Split · Tap {zoomPercentLabel} to reset
          </div>
        ) : null}
      </div>

      {/* Main Image Viewport — hugs exact photo aspect ratio with zero outer pillarbox borders */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        data-testid="comparison-viewport"
        className={`relative flex w-full items-center justify-center overflow-hidden transition-colors ${
          !source
            ? 'min-h-[320px] h-[48svh] max-h-[430px] lg:h-[580px] rounded-xl border border-amber-900/15 bg-white/10 p-4 sm:p-6 dark:border-amber-200/[0.14] dark:bg-[#0B0E14]/25'
            : ''
        }`}
      >
        {!source ? (
          <div className="m-auto flex max-w-sm flex-col items-center rounded-xl border border-amber-900/15 bg-white/85 px-6 py-7 text-center shadow-lg backdrop-blur-md dark:border-amber-200/[0.16] dark:bg-[#0B0E14]/76">
            <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-amber-300/70 bg-amber-50/80 text-amber-700 dark:border-amber-400/25 dark:bg-amber-500/[0.12] dark:text-amber-300">
              <ImageIcon className="h-5 w-5" />
            </div>
            <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-50">
              Upload a photo or .htf file
            </h1>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              PNG, JPG, WebP, AVIF, .htf · 2K to 8K
            </p>
            <button
              type="button"
              onClick={onTriggerUpload}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-b from-amber-600 to-amber-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:from-amber-700 hover:to-amber-800 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>Choose Image</span>
            </button>
          </div>
        ) : imgError ? (
          <div className="m-auto flex max-w-sm flex-col items-center rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-white/[0.08] dark:bg-[#13161C]">
            <ImageIcon className="mb-2 h-8 w-8 text-slate-400" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{source.name}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Preview unavailable for this image.</p>
          </div>
        ) : viewMode === 'side-by-side' ? (
          <div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2">
            <div
              ref={sidePaneRef}
              data-testid="side-pane-original"
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{
                aspectRatio: `${source.width} / ${source.height}`,
                width: `min(100%, calc(65svh * ${source.width} / ${source.height}))`,
              }}
              className={`relative mx-auto shrink-0 overflow-hidden rounded-xl border border-slate-200 shadow-xs select-none touch-none dark:border-white/[0.1] ${
                darkStage ? 'bg-[#0E1117]' : 'bg-white'
              } ${isZoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              <div style={transformStyle} className="absolute inset-0">
                <img
                  src={source.srcUrl}
                  alt={`Original ${source.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  draggable={false}
                  className="block h-full w-full object-fill"
                />
              </div>
              <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/75 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-white">
                Original · {source.width} × {source.height}
              </div>
            </div>

            <div
              data-testid="side-pane-enhanced"
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              style={{
                aspectRatio: `${source.width} / ${source.height}`,
                width: `min(100%, calc(65svh * ${source.width} / ${source.height}))`,
              }}
              className={`relative mx-auto shrink-0 overflow-hidden rounded-xl border border-slate-200 shadow-xs select-none touch-none dark:border-white/[0.1] ${
                darkStage ? 'bg-[#0E1117]' : 'bg-white'
              } ${isZoomed ? 'cursor-grab active:cursor-grabbing' : ''}`}
            >
              <div style={transformStyle} className="absolute inset-0">
                <img
                  src={afterSrc}
                  alt={`Enhanced ${source.name}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="block h-full w-full object-fill"
                />
              </div>
              <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/75 px-2.5 py-1 text-[11px] sm:text-xs font-medium text-white">
                {hasEnhanced && result
                  ? `${targetDimensions?.tierLabel ?? 'Enhanced'} · ${result.width} × ${result.height}`
                  : isStale
                    ? 'Updating...'
                    : 'Ready to upscale'}
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={stageRef}
            data-testid="aspect-ratio-stage"
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
            style={exactRatioStageStyle}
            className={`relative mx-auto shrink-0 select-none overflow-hidden rounded-xl border border-slate-200 shadow-xs touch-none dark:border-white/[0.1] ${
              darkStage ? 'bg-[#0E1117]' : 'bg-white'
            } ${
              loupeEnabled && hasEnhanced
                ? 'cursor-crosshair'
                : isZoomed
                  ? 'cursor-grab active:cursor-grabbing'
                  : viewMode === 'split' && hasEnhanced && !isPeekingOriginal
                    ? 'cursor-ew-resize'
                    : ''
            }`}
          >
            {/* Base layer: Transformed Enhanced (or Original when before-mode or Hold-Original peek) */}
            <div style={transformStyle} className="absolute inset-0">
              <img
                src={viewMode === 'before' || isPeekingOriginal ? source.srcUrl : afterSrc}
                alt={
                  viewMode === 'before' || isPeekingOriginal
                    ? `Original ${source.name}`
                    : `Enhanced ${source.name}`
                }
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                draggable={false}
                className="block h-full w-full object-fill"
              />
            </div>

            {/* Clipped Original Overlay for Split Slider (shares exact zoom/pan transform) */}
            {viewMode === 'split' && hasEnhanced && !isPeekingOriginal && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden"
                style={{
                  clipPath: `inset(0 ${100 - splitPercent}% 0 0)`,
                }}
              >
                <div style={transformStyle} className="absolute inset-0">
                  <img
                    src={source.srcUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="block h-full w-full object-fill"
                  />
                </div>
              </div>
            )}

            {/* Split Divider Handle (handle-isolated when zoomed so user can pan image OR slide split) */}
            {viewMode === 'split' && hasEnhanced && !loupeEnabled && !isPeekingOriginal && (
              <div
                role="slider"
                tabIndex={0}
                aria-label="Before and after split position"
                aria-valuemin={2}
                aria-valuemax={98}
                aria-valuenow={Math.round(splitPercent)}
                onKeyDown={handleSliderKeyDown}
                onPointerDown={handleSplitThumbPointerDown}
                onPointerMove={handleSplitThumbPointerMove}
                onPointerUp={handleSplitThumbPointerUp}
                onPointerCancel={handleSplitThumbPointerUp}
                style={{ left: `${splitPercent}%` }}
                className="touch-none absolute inset-y-0 z-10 w-6 -translate-x-1/2 cursor-ew-resize focus-visible:outline-2 focus-visible:outline-blue-500"
              >
                <div className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]" />
                <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-11 w-11 sm:h-9 sm:w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-md">
                  <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>
            )}

            {/* Interactive 2.5x Split-View Face Zoom Loupe (pan & zoom aware) */}
            {loupeEnabled && hasEnhanced && result && !isPeekingOriginal && stageSize.width > 0 && stageSize.height > 0 && (() => {
              const isCompactStage = stageSize.width < 420;
              const LOUPE_SIZE = isCompactStage ? 148 : 176;
              const LOUPE_RADIUS = LOUPE_SIZE / 2;
              const LOUPE_EXTRA_ZOOM = 2.5;
              const zoomedW = stageSize.width * zoomScale * LOUPE_EXTRA_ZOOM;
              const zoomedH = stageSize.height * zoomScale * LOUPE_EXTRA_ZOOM;
              const focusX = (loupePos.x / 100) * stageSize.width;
              const focusY = (loupePos.y / 100) * stageSize.height;
              const scaledFocusX = focusX - pan.x;
              const scaledFocusY = focusY - pan.y;
              const imgLeft = LOUPE_RADIUS - scaledFocusX * LOUPE_EXTRA_ZOOM;
              const imgTop = LOUPE_RADIUS - scaledFocusY * LOUPE_EXTRA_ZOOM;
              const zoomedLayerStyle: React.CSSProperties = {
                width: `${zoomedW}px`,
                height: `${zoomedH}px`,
                left: `${imgLeft}px`,
                top: `${imgTop}px`,
                maxWidth: 'none',
                maxHeight: 'none',
              };
              const touchShiftPx = isTouchInteraction
                ? Math.min(48, Math.max(0, focusY - LOUPE_RADIUS - 8))
                : 0;

              return (
                <>
                  {isTouchInteraction && (
                    <div
                      aria-hidden="true"
                      style={{ left: `${loupePos.x}%`, top: `${loupePos.y}%` }}
                      className="pointer-events-none absolute z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-amber-400/90 shadow-xs"
                    />
                  )}
                  <div
                    data-testid="face-zoom-loupe"
                    aria-label="2.5x Face comparison loupe"
                    style={{
                      width: `${LOUPE_SIZE}px`,
                      height: `${LOUPE_SIZE}px`,
                      left: `${loupePos.x}%`,
                      top: `${loupePos.y}%`,
                      transform: `translate(-50%, calc(-50% - ${touchShiftPx}px))`,
                    }}
                    className="pointer-events-none absolute z-20 overflow-hidden rounded-full border-2 border-amber-300 shadow-[0_10px_28px_rgba(0,0,0,0.65)] bg-slate-950"
                  >
                    {/* Left Half: Original @ 2.5x */}
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: 'inset(0 50% 0 0)' }}
                    >
                      <img
                        src={source.srcUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        style={zoomedLayerStyle}
                        className="absolute block select-none"
                      />
                    </div>
                    {/* Right Half: Enhanced @ 2.5x */}
                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: 'inset(0 0 0 50%)' }}
                    >
                      <img
                        src={result.blobUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        style={zoomedLayerStyle}
                        className="absolute block select-none"
                      />
                    </div>
                    {/* Center split line */}
                    <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/90" />
                    <div className="absolute inset-x-0 bottom-2.5 flex items-center justify-center gap-2.5 text-[10px] font-semibold text-white">
                      <span className="rounded-sm bg-black/75 px-1.5 py-0.5">Orig</span>
                      <span className="rounded-sm bg-amber-400 px-1.5 py-0.5 text-slate-950">Clear</span>
                    </div>
                  </div>
                </>
              );
            })()}

            {/* Subtle Corner Scrim Labels */}
            <div className="pointer-events-none absolute bottom-2.5 left-2.5 max-w-[46%] truncate rounded-md bg-black/70 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-medium text-white backdrop-blur-xs">
              {isPeekingOriginal
                ? `Original (Peek) · ${source.width} × ${source.height}`
                : viewMode === 'after'
                  ? `${targetDimensions?.tierLabel ?? 'Enhanced'} · ${result?.width ?? source.width} × ${result?.height ?? source.height}`
                  : `Original · ${source.width} × ${source.height}`}
            </div>

            {viewMode === 'split' && hasEnhanced && result && !isPeekingOriginal && (
              <div className="pointer-events-none absolute right-2.5 bottom-2.5 max-w-[46%] truncate rounded-md bg-black/70 px-2 py-0.5 sm:px-2.5 sm:py-1 text-[11px] sm:text-xs font-medium text-white backdrop-blur-xs">
                {targetDimensions?.tierLabel ?? 'Enhanced'} · {result.width} × {result.height}
              </div>
            )}
          </div>
        )}

        {/* Drag & Drop Active Overlay */}
        {isDragOverFile && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-amber-950/90 text-amber-50 backdrop-blur-md border border-amber-400/50">
            <Columns2 className="mb-2 h-8 w-8 text-amber-300" />
            <p className="font-display text-lg font-semibold">Release to load image</p>
            <p className="mt-1 text-sm text-amber-200">Ready for 2K to 8K enhancement</p>
          </div>
        )}

        {/* Processing Overlay */}
        {isProcessing && (
          <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-20 flex flex-col items-center justify-center rounded-xl bg-[#07090E]/82 px-6 text-center text-white backdrop-blur-md"
          >
            <div className="w-full max-w-xs">
              <div className="flex items-center justify-between text-xs font-medium text-slate-200">
                <span>{progress.stage}</span>
                <span className="font-mono tabular-nums text-amber-300">{progress.percent}%</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-200"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
