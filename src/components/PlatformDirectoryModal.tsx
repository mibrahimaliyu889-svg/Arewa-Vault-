import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, ExternalLink } from 'lucide-react';
import type { ModuleDefinition } from '../../shared/catalog';

interface PlatformDirectoryModalProps {
  moduleDef: ModuleDefinition;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const PlatformDirectoryModal: React.FC<PlatformDirectoryModalProps> = ({
  moduleDef,
  onClose,
  onNotify,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, name: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      onNotify(`Copied ${name} URL / An kwafi adireshin ${name}`);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      onNotify(`URL: ${url}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="platform-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col border app-surface rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-5 sm:p-6 border-b app-divider flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline mb-2 cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              Back / Koma Baya
            </button>
            <h2 id="platform-modal-title" className="font-display text-lg sm:text-xl font-semibold truncate">
              {moduleDef.number}. Supported Platforms ({moduleDef.platforms.length}) / Shafukan Wannan Sashi
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Strictly isolated to {moduleDef.titleEn} / {moduleDef.titleHa}
            </p>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 divide-y divide-slate-200/70 dark:divide-emerald-900/30">
          {moduleDef.platforms.map((platform, idx) => (
            <div
              key={platform.id}
              className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-emerald-950/30 transition-colors"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <span className="font-mono text-xs text-slate-500 tabular-nums w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="truncate">{platform.name}</span>
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400 hidden md:inline">
                    · {platform.focusEn} / {platform.focusHa}
                  </span>
                </div>
                <div className="pl-8 text-xs font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {platform.url}
                </div>
              </div>

              <div className="pl-8 sm:pl-0 flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(platform.id, platform.name, platform.url)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedId === platform.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      Copied / An Kwafi
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy URL
                    </>
                  )}
                </button>
                <a
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  Open
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 sm:px-6 py-4 border-t app-divider flex justify-between items-center text-xs text-slate-500 dark:text-slate-400">
          <span>{moduleDef.platforms.length} category-verified platforms / Shafuka masu inganci</span>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-slate-300 dark:border-emerald-900/60 text-slate-800 dark:text-slate-100 font-medium hover:bg-slate-100 dark:hover:bg-emerald-900/30 cursor-pointer whitespace-nowrap"
          >
            Close / Rufe
          </button>
        </div>
      </div>
    </div>
  );
};
