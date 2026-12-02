import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, Sparkles, Upload, X } from 'lucide-react';
import { ComparisonStage, ViewMode } from './components/ComparisonStage';
import { ControlPanel } from './components/ControlPanel';
import { Header } from './components/Header';
import {
  buildHtfDownloadFilename,
  calculateTargetDimensions,
  ENHANCEMENT_PROFILES,
  EnhanceOptions,
  ExportFormat,
  formatBytes,
  ResolutionPresetId,
} from './utils/imageMath';
import {
  LoadedImageSource,
  loadImageFromFile,
  upscaleAndEnhanceImage,
  UpscaleProgress,
  UpscaleResult,
} from './utils/upscaleCanvas';

const DEFAULT_PROFILE = ENHANCEMENT_PROFILES[0];

export default function App() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previousResultUrlRef = useRef<string | null>(null);
  const previousSourceUrlRef = useRef<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<number | null>(null);

  const [source, setSource] = useState<LoadedImageSource | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<ResolutionPresetId>('4k-uhd');
  const [selectedProfileId, setSelectedProfileId] = useState<string>(DEFAULT_PROFILE.id);
  const [options, setOptions] = useState<EnhanceOptions>({ ...DEFAULT_PROFILE.options });
  const [exportFormat, setExportFormat] = useState<ExportFormat>('image/jpeg');
  const [jpegQuality, setJpegQuality] = useState<number>(95);

  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window === 'undefined') return 'dark';
    try {
      return window.localStorage.getItem('htf-ai-theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('htf-ai-theme', theme);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }, [theme]);

  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [darkStage, setDarkStage] = useState<boolean>(true);

  const [result, setResult] = useState<UpscaleResult | null>(null);
  const [lastRenderedSignature, setLastRenderedSignature] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<UpscaleProgress>({ percent: 0, stage: '' });

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const targetDimensions = useMemo(() => {
    if (!source) return null;
    return calculateTargetDimensions(source.width, source.height, selectedPreset);
  }, [source, selectedPreset]);

  const currentSignature = useMemo(() => {
    if (!source) return '';
    return JSON.stringify({
      id: source.id,
      selectedPreset,
      options,
      exportFormat,
      jpegQuality,
    });
  }, [source, selectedPreset, options, exportFormat, jpegQuality]);

  const isStale = Boolean(result) && currentSignature !== lastRenderedSignature;

  const setManagedResult = useCallback((next: UpscaleResult | null) => {
    if (previousResultUrlRef.current && previousResultUrlRef.current !== next?.blobUrl) {
      URL.revokeObjectURL(previousResultUrlRef.current);
    }
    previousResultUrlRef.current = next?.blobUrl ?? null;
    setResult(next);
  }, []);

  const runEnhancement = useCallback(
    async (
      targetSource: LoadedImageSource,
      preset: ResolutionPresetId,
      opts: EnhanceOptions,
      format: ExportFormat,
      quality: number,
      clearOldPreview = false
    ) => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      const controller = new AbortController();
      activeAbortRef.current = controller;

      setErrorMessage(null);
      setStatusNotice(null);
      if (clearOldPreview) {
        setManagedResult(null);
      }
      setIsProcessing(true);
      setProgress({ percent: 5, stage: 'Preparing canvas' });

      try {
        const res = await upscaleAndEnhanceImage(
          targetSource.srcUrl,
          preset,
          opts,
          format,
          quality,
          (p) => {
            if (!controller.signal.aborted) {
              setProgress(p);
            }
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setManagedResult(res);
        setLastRenderedSignature(
          JSON.stringify({
            id: targetSource.id,
            selectedPreset: preset,
            options: opts,
            exportFormat: format,
            jpegQuality: quality,
          })
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const msg =
          err instanceof Error ? err.message : 'Unable to process image. Please try another file.';
        setErrorMessage(msg);
      } finally {
        if (activeAbortRef.current === controller) {
          setIsProcessing(false);
        }
      }
    },
    [setManagedResult]
  );

  // Auto-render whenever parameters change while an image is loaded
  useEffect(() => {
    if (!source || !currentSignature) return;
    if (currentSignature === lastRenderedSignature) return;

    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      void runEnhancement(source, selectedPreset, options, exportFormat, jpegQuality, false);
    }, 180);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    source,
    selectedPreset,
    options,
    exportFormat,
    jpegQuality,
    currentSignature,
    lastRenderedSignature,
    runEnhancement,
  ]);

  // Cleanup object URLs & active workers on unmount
  useEffect(() => {
    return () => {
      if (activeAbortRef.current) {
        activeAbortRef.current.abort();
      }
      if (previousResultUrlRef.current) {
        URL.revokeObjectURL(previousResultUrlRef.current);
      }
      if (previousSourceUrlRef.current) {
        URL.revokeObjectURL(previousSourceUrlRef.current);
      }
    };
  }, []);

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (file: File) => {
    setErrorMessage(null);
    setStatusNotice(null);
    try {
      const loaded = await loadImageFromFile(file);
      if (previousSourceUrlRef.current && previousSourceUrlRef.current !== loaded.srcUrl) {
        URL.revokeObjectURL(previousSourceUrlRef.current);
      }
      previousSourceUrlRef.current = loaded.isObjectUrl ? loaded.srcUrl : null;
      setSource(loaded);
      await runEnhancement(loaded, selectedPreset, options, exportFormat, jpegQuality, true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not open image file.';
      setErrorMessage(msg);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleSelectProfile = (profileId: string) => {
    const found = ENHANCEMENT_PROFILES.find((p) => p.id === profileId);
    if (!found) return;
    setSelectedProfileId(found.id);
    setOptions({ ...found.options });
  };

  const handleChangeOptions = (next: EnhanceOptions) => {
    setSelectedProfileId('custom');
    setOptions(next);
  };

  const handleResetOptions = () => {
    const natural = ENHANCEMENT_PROFILES[0];
    setSelectedProfileId(natural.id);
    setOptions({ ...natural.options });
  };

  const handleRunUpscale = () => {
    if (!source) return;
    void runEnhancement(source, selectedPreset, options, exportFormat, jpegQuality, false);
  };

  const handleDownload = () => {
    if (!result || !source) return;
    const filename = buildHtfDownloadFilename(source.name, result.format);

    const anchor = document.createElement('a');
    anchor.href = result.blobUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setStatusNotice(`Downloaded ${filename} (${result.width} × ${result.height} px)`);
  };

  return (
    <div className="relative min-h-screen bg-transparent text-slate-900 dark:text-slate-100">
      {/* Permanent Full-Viewport Background Artwork */}
      <div
        data-testid="permanent-background"
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#07090E]"
      >
        <img
          src="/assets/aistudio/retouch_2026031005314925_84afc19d.jpg"
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center"
        />
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.htf"
          onChange={handleInputChange}
          className="sr-only"
          aria-label="Upload an image or .htf file"
        />

        <Header
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onTriggerUpload={handleTriggerUpload}
        />

        <main className="flex-1 pb-4 lg:pb-6">
          <section id="studio" className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-4 sm:pt-5 pb-6">
            {errorMessage && (
              <div
                role="alert"
                className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-red-300/80 bg-red-50/90 px-4 py-2.5 text-sm text-red-900 backdrop-blur-md dark:border-red-500/35 dark:bg-red-950/75 dark:text-red-200"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  aria-label="Dismiss error"
                  className="rounded p-1 hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {statusNotice && !errorMessage && (
              <div
                role="status"
                className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-amber-300/80 bg-amber-50/90 px-4 py-2.5 text-sm text-amber-950 backdrop-blur-md dark:border-amber-400/35 dark:bg-[#0B0E14]/82 dark:text-amber-200"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <span>{statusNotice}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStatusNotice(null)}
                  aria-label="Dismiss notice"
                  className="rounded p-1 hover:bg-amber-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Clean 2-Column Desktop Studio / Preview-then-Controls Mobile Stack */}
            <div className="grid grid-cols-1 items-start gap-4 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
              <ComparisonStage
                source={source}
                result={result}
                targetDimensions={targetDimensions}
                isProcessing={isProcessing}
                progress={progress}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                darkStage={darkStage}
                onToggleDarkStage={() => setDarkStage((v) => !v)}
                onDropFile={(f) => void handleFileSelected(f)}
                onTriggerUpload={handleTriggerUpload}
                isStale={isStale}
              />

              <ControlPanel
                source={source}
                selectedPreset={selectedPreset}
                onSelectPreset={setSelectedPreset}
                selectedProfileId={selectedProfileId}
                onSelectProfile={handleSelectProfile}
                options={options}
                onChangeOptions={handleChangeOptions}
                onResetOptions={handleResetOptions}
                exportFormat={exportFormat}
                onChangeFormat={setExportFormat}
                jpegQuality={jpegQuality}
                onChangeQuality={setJpegQuality}
                targetDimensions={targetDimensions}
                result={result}
                isProcessing={isProcessing}
                isStale={isStale}
                onRunUpscale={handleRunUpscale}
                onDownload={handleDownload}
              />
            </div>
          </section>
        </main>

        <footer className="mt-auto border-t border-amber-900/15 bg-white/78 pb-16 lg:pb-0 backdrop-blur-md dark:border-amber-200/[0.12] dark:bg-[#0B0E14]/65">
          <div className="mx-auto flex max-w-[1400px] items-center justify-center px-4 py-3 sm:px-6">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 text-center">
              Powered by{' '}
              <span className="font-display font-bold tracking-wide text-amber-700 dark:bg-gradient-to-r dark:from-amber-200 dark:via-amber-400 dark:to-amber-200 dark:bg-clip-text dark:text-transparent">
                HUNTER FLASH
              </span>
            </p>
          </div>
        </footer>

        {/* Fixed Mobile Bottom Thumb Action Bar (<1024px) */}
        <div
          data-testid="mobile-sticky-bar"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-amber-900/15 bg-white/86 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-amber-200/[0.12] dark:bg-[#0B0E14]/82"
        >
          <div className="mx-auto flex max-w-lg items-center gap-2">
            <button
              type="button"
              onClick={handleTriggerUpload}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-300/80 bg-white/85 px-3 text-xs font-semibold text-slate-800 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.12] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Upload</span>
            </button>

            {isProcessing ? (
              <button
                type="button"
                disabled
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-600/85 to-amber-700/85 px-4 text-xs font-semibold text-white dark:from-amber-300/85 dark:to-amber-500/85 dark:text-slate-950 tabular-nums"
              >
                <span>
                  Enhancing {targetDimensions?.tierLabel ?? ''} · {progress.percent}%
                </span>
              </button>
            ) : isStale && source ? (
              <button
                type="button"
                onClick={handleRunUpscale}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-600 to-amber-700 px-4 text-xs font-semibold text-white shadow-xs hover:from-amber-700 hover:to-amber-800 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Enhance {targetDimensions?.tierLabel ?? 'Photo'}</span>
              </button>
            ) : result ? (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-600 to-amber-700 px-4 text-xs font-semibold text-white shadow-xs hover:from-amber-700 hover:to-amber-800 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate tabular-nums">
                  Download {result.format === 'image/png' ? 'PNG' : result.format === 'image/webp' ? 'WebP' : 'JPG'} ·{' '}
                  {targetDimensions?.tierLabel ?? 'Ready'} ({formatBytes(result.fileSizeBytes)})
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTriggerUpload}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-gradient-to-b from-amber-600 to-amber-700 px-4 text-xs font-semibold text-white shadow-xs hover:from-amber-700 hover:to-amber-800 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 whitespace-nowrap cursor-pointer"
              >
                <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Choose Photo</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
