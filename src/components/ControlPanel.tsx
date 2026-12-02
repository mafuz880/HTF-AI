import React, { useState } from 'react';
import { Download, RotateCcw, SlidersHorizontal, Sparkles, Maximize2, FileOutput } from 'lucide-react';
import {
  BLUR_FIX_LEVELS,
  BlurFixStrength,
  buildHtfDownloadFilename,
  ENHANCEMENT_PROFILES,
  EnhanceOptions,
  estimateExportSizeLabel,
  ExportFormat,
  formatBytes,
  RESOLUTION_PRESETS,
  ResolutionPresetId,
  TargetDimensions,
} from '../utils/imageMath';
import { LoadedImageSource, UpscaleResult } from '../utils/upscaleCanvas';

export type InspectorTab = 'size' | 'enhance' | 'export';

interface ControlPanelProps {
  source: LoadedImageSource | null;
  selectedPreset: ResolutionPresetId;
  onSelectPreset: (id: ResolutionPresetId) => void;
  selectedProfileId: string;
  onSelectProfile: (profileId: string) => void;
  options: EnhanceOptions;
  onChangeOptions: (next: EnhanceOptions) => void;
  onResetOptions: () => void;
  exportFormat: ExportFormat;
  onChangeFormat: (format: ExportFormat) => void;
  jpegQuality: number;
  onChangeQuality: (quality: number) => void;
  targetDimensions: TargetDimensions | null;
  result: UpscaleResult | null;
  isProcessing: boolean;
  isStale: boolean;
  onRunUpscale: () => void;
  onDownload: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  source,
  selectedPreset,
  onSelectPreset,
  selectedProfileId,
  onSelectProfile,
  options,
  onChangeOptions,
  onResetOptions,
  exportFormat,
  onChangeFormat,
  jpegQuality,
  onChangeQuality,
  targetDimensions,
  result,
  isProcessing,
  isStale,
  onRunUpscale,
  onDownload,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('size');

  const sliderConfigs: {
    key: 'deblur' | 'sharpness' | 'denoise' | 'clarity' | 'vibrance';
    label: string;
  }[] = [
    { key: 'deblur', label: 'De-Blur Focus Fix' },
    { key: 'sharpness', label: 'Detail Sharpness' },
    { key: 'denoise', label: 'Skin & Grain Smooth' },
    { key: 'clarity', label: 'Local Face Clarity' },
    { key: 'vibrance', label: 'Color Vibrance' },
  ];

  const handleSelectBlurStrength = (level: BlurFixStrength) => {
    const found = BLUR_FIX_LEVELS.find((l) => l.id === level);
    if (!found) return;
    onChangeOptions({
      ...options,
      blurFixStrength: found.id,
      deblur: found.deblur,
    });
  };

  const formatLabel =
    exportFormat === 'image/png' ? 'PNG' : exportFormat === 'image/webp' ? 'WebP' : 'JPG';

  const downloadFilename = source
    ? buildHtfDownloadFilename(source.name, exportFormat)
    : buildHtfDownloadFilename('image', exportFormat);

  const sizeLabel =
    result && !isStale
      ? formatBytes(result.fileSizeBytes)
      : targetDimensions
        ? estimateExportSizeLabel(
            targetDimensions.width,
            targetDimensions.height,
            exportFormat,
            jpegQuality
          )
        : '—';

  const readyToDownload = Boolean(result) && !isStale && !isProcessing;

  const activePresetMeta = RESOLUTION_PRESETS.find((p) => p.id === selectedPreset);

  return (
    <aside
      aria-label="Enhancement settings"
      className="flex flex-col rounded-xl border border-amber-900/15 bg-white/84 backdrop-blur-md overflow-hidden shadow-lg dark:border-amber-200/[0.12] dark:bg-[#0B0E14]/72"
    >
      {/* Compact Inspector Tabs: Size · Enhance · Export */}
      <div className="border-b border-amber-900/10 p-2.5 sm:p-3 dark:border-white/[0.08]">
        <div
          role="tablist"
          aria-label="Studio settings sections"
          className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#07090E]/75"
        >
          {(
            [
              { id: 'size', label: 'Size', Icon: Maximize2 },
              { id: 'enhance', label: 'Enhance', Icon: SlidersHorizontal },
              { id: 'export', label: 'Export', Icon: FileOutput },
            ] as { id: InspectorTab; label: string; Icon: React.ComponentType<{ className?: string }> }[]
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex min-h-[40px] sm:min-h-[36px] items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-amber-800 shadow-xs dark:bg-white/[0.12] dark:text-amber-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Area */}
      <div className="p-4 sm:p-5">
        {activeTab === 'size' && (
          <div role="tabpanel" aria-label="Output resolution settings">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Output Resolution
              </h2>
              {targetDimensions && (
                <span className="text-xs font-mono text-amber-700 tabular-nums dark:text-amber-300">
                  {targetDimensions.scaleFactor}× scale
                </span>
              )}
            </div>

            <div
              className="mt-3 grid grid-cols-3 gap-1.5"
              role="radiogroup"
              aria-label="Target resolution"
            >
              {RESOLUTION_PRESETS.map((preset) => {
                const active = selectedPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onSelectPreset(preset.id)}
                    className={`flex min-h-[52px] flex-col items-start justify-center rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-600 bg-amber-50/90 text-slate-950 dark:border-amber-400/75 dark:bg-amber-500/[0.16] dark:text-white'
                        : 'border-slate-200/80 bg-white/60 text-slate-700 hover:border-slate-300 hover:bg-white/90 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300 dark:hover:border-white/[0.16] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <span className="text-xs font-semibold whitespace-nowrap">{preset.label}</span>
                    <span
                      className={`mt-0.5 text-[11px] font-mono tabular-nums whitespace-nowrap ${
                        active
                          ? 'text-amber-800 dark:text-amber-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {preset.shortTag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-200/70 pt-3 text-xs dark:border-white/[0.08]">
              <span className="text-slate-500 dark:text-slate-400">Target Size</span>
              <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                {source && targetDimensions
                  ? `${targetDimensions.width} × ${targetDimensions.height} (${targetDimensions.targetMegapixels} MP)`
                  : `${activePresetMeta?.label ?? '4K UHD'} · ${activePresetMeta?.shortTag ?? '3840 px'}`}
              </span>
            </div>
          </div>
        )}

        {activeTab === 'enhance' && (
          <div role="tabpanel" aria-label="Enhancement presets and clarity controls" className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Photo Preset
                </h2>
                <button
                  type="button"
                  onClick={onResetOptions}
                  className="inline-flex min-h-[34px] items-center gap-1 px-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-amber-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {ENHANCEMENT_PROFILES.map((profile) => {
                  const active = selectedProfileId === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => onSelectProfile(profile.id)}
                      className={`min-h-[38px] sm:min-h-0 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-amber-700 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                          : 'border-slate-200/80 bg-white/60 text-slate-700 hover:bg-white/90 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.08]'
                      }`}
                    >
                      {profile.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  Blur-Fix Strength
                </span>
              </div>
              <div
                role="group"
                aria-label="Blur fix strength"
                className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#07090E]/75"
              >
                {BLUR_FIX_LEVELS.map((level) => {
                  const active = options.blurFixStrength === level.id;
                  return (
                    <button
                      key={level.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectBlurStrength(level.id)}
                      className={`min-h-[40px] sm:min-h-[34px] rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white text-amber-800 shadow-xs dark:bg-white/[0.12] dark:text-amber-300'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {level.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-200/70 pt-3 dark:border-white/[0.08]">
              {sliderConfigs.map((cfg) => {
                const inputId = `slider-${cfg.key}`;
                const value = options[cfg.key];
                return (
                  <div key={cfg.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={inputId}
                        className="font-medium text-slate-700 dark:text-slate-200"
                      >
                        {cfg.label}
                      </label>
                      <span className="font-mono text-amber-800 tabular-nums dark:text-amber-300">
                        {value}%
                      </span>
                    </div>
                    <input
                      id={inputId}
                      type="range"
                      min={0}
                      max={100}
                      value={value}
                      onChange={(e) =>
                        onChangeOptions({
                          ...options,
                          [cfg.key]: Number(e.target.value),
                        })
                      }
                      className="studio-slider w-full cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'export' && (
          <div role="tabpanel" aria-label="Export format and file settings" className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Export Format
              </h2>
              <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-[#07090E]/75">
                {(
                  [
                    { id: 'image/png', label: 'PNG' },
                    { id: 'image/jpeg', label: 'JPG' },
                    { id: 'image/webp', label: 'WebP' },
                  ] as { id: ExportFormat; label: string }[]
                ).map((fmt) => {
                  const active = exportFormat === fmt.id;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onChangeFormat(fmt.id)}
                      className={`min-h-[38px] sm:min-h-[32px] rounded-md px-3 sm:px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-amber-800 shadow-xs dark:bg-white/[0.12] dark:text-amber-300'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {exportFormat !== 'image/png' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="slider-jpeg-quality"
                    className="font-medium text-slate-700 dark:text-slate-200"
                  >
                    Compression Quality
                  </label>
                  <span className="font-mono text-amber-800 tabular-nums dark:text-amber-300">
                    {jpegQuality}%
                  </span>
                </div>
                <input
                  id="slider-jpeg-quality"
                  type="range"
                  min={70}
                  max={100}
                  value={jpegQuality}
                  onChange={(e) => onChangeQuality(Number(e.target.value))}
                  className="studio-slider w-full cursor-pointer"
                />
              </div>
            )}

            <div className="space-y-2 border-t border-slate-200/70 pt-3 text-xs dark:border-white/[0.08]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">Save as</span>
                <span
                  data-testid="export-filename-preview"
                  title={downloadFilename}
                  className="truncate font-mono font-medium text-slate-900 dark:text-slate-100 max-w-[215px]"
                >
                  {downloadFilename}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 shrink-0">Estimated Size</span>
                <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {sizeLabel}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pinned Bottom Action Dock — always reachable regardless of active tab */}
      <div className="border-t border-amber-900/10 bg-slate-50/75 p-4 sm:px-5 dark:border-white/[0.08] dark:bg-[#07090E]/55">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
          <span className="truncate">
            {activePresetMeta?.label ?? '4K UHD'} · {exportFormat === 'image/png' ? 'PNG' : exportFormat === 'image/webp' ? 'WebP' : 'JPG'}
          </span>
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {result && !isStale
              ? `${result.width} × ${result.height} · ${(result.elapsedMs / 1000).toFixed(2)}s`
              : targetDimensions
                ? `${targetDimensions.width} × ${targetDimensions.height}`
                : 'Ready'}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!result || isProcessing || isStale}
            onClick={onDownload}
            className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
              readyToDownload
                ? 'bg-gradient-to-b from-amber-600 to-amber-700 text-white shadow-xs hover:from-amber-700 hover:to-amber-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400 dark:focus-visible:outline-amber-400'
                : 'border border-slate-300/80 bg-white/80 text-slate-900 hover:bg-white dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-slate-100 dark:hover:bg-white/[0.1]'
            }`}
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {result ? `Download ${formatLabel} (${sizeLabel})` : `Download ${formatLabel}`}
            </span>
          </button>

          <button
            type="button"
            disabled={!source || isProcessing}
            onClick={onRunUpscale}
            className={`inline-flex min-h-[44px] sm:min-h-[38px] w-full items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
              readyToDownload
                ? 'border border-slate-200/80 bg-white/80 text-slate-700 hover:bg-white dark:border-white/[0.1] dark:bg-white/[0.05] dark:text-slate-200 dark:hover:bg-white/[0.1]'
                : 'bg-gradient-to-b from-amber-600 to-amber-700 text-white shadow-xs hover:from-amber-700 hover:to-amber-800 dark:from-amber-300 dark:via-amber-400 dark:to-amber-500 dark:text-slate-950 dark:hover:from-amber-200 dark:hover:to-amber-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isProcessing
                ? 'Restoring Details...'
                : result && !isStale
                  ? `Re-Enhance ${targetDimensions?.tierLabel ?? '4K'}`
                  : `Enhance to ${targetDimensions?.tierLabel ?? '4K'}`}
            </span>
          </button>
        </div>
      </div>
    </aside>
  );
};
