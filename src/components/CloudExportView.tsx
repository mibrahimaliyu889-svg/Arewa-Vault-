import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Copy, Download, FileCode2, HardDriveDownload } from 'lucide-react';
import { apiFetch, downloadWithAuth } from '../lib/api';

interface ExportFile {
  name: string;
  content: string;
  sizeBytes: number;
}

interface CloudExportViewProps {
  onBack: () => void;
  onNotify: (msg: string) => void;
}

export const CloudExportView: React.FC<CloudExportViewProps> = ({ onBack, onNotify }) => {
  const [files, setFiles] = useState<ExportFile[]>([]);
  const [selectedName, setSelectedName] = useState('');
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<{ files: ExportFile[] }>('/api/export/files')
      .then((res) => {
        if (!active) return;
        setFiles(res.files);
        if (res.files.length > 0) setSelectedName(res.files[0].name);
      })
      .catch((err) => onNotify(err.message))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [onNotify]);

  const currentFile = files.find((f) => f.name === selectedName);

  const handleCopy = async () => {
    if (!currentFile) return;
    try {
      await navigator.clipboard.writeText(currentFile.content);
      setCopied(true);
      onNotify(`Copied ${currentFile.name} / An kwafi fayil`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Copy failed — select text manually.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b app-divider">
        <div className="max-w-2xl">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:underline mb-2 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            Back / Koma Baya
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">
            Python Cloud Export Suite
          </h1>
          <p className="text-sm font-medium text-gold mt-0.5">
            Fayilolin Python na Hugging Face Spaces, Render da Koyeb
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
            Download the complete modular Python bundle (
            <span className="font-mono text-xs">app.py, database.py, ai_pool.py, browser_runner.py, engines.py, requirements.txt, Dockerfile</span>
            ) with persistent <span className="font-mono text-xs">./storage</span> SQLite + Fernet AES encryption.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              downloadWithAuth('/api/export/zip', 'arewavault_python_cloud.zip').catch((err) =>
                onNotify(err.message)
              )
            }
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download ZIP / Zazzage ZIP
          </button>
          <button
            type="button"
            onClick={() =>
              downloadWithAuth('/api/backup/export', 'arewavault_backup_encrypted.json').catch(
                (err) => onNotify(err.message)
              )
            }
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-sm font-medium cursor-pointer whitespace-nowrap"
          >
            <HardDriveDownload className="w-4 h-4 text-gold" />
            Backup Vault / Ajiyar Bayani
          </button>
        </div>
      </div>

      {loading ? (
        <div className="border app-surface rounded-xl p-10 text-center text-sm text-slate-500">
          Loading export files... / Ana loda fayilolin...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 border app-surface rounded-xl overflow-hidden min-h-[520px]">
          <div className="lg:col-span-3 border-b lg:border-b-0 lg:border-r app-divider divide-y divide-slate-200/60 dark:divide-emerald-900/30">
            {files.map((file) => {
              const active = file.name === selectedName;
              return (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => setSelectedName(file.name)}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600/10 text-emerald-700 dark:text-emerald-300 font-semibold'
                      : 'hover:bg-slate-50 dark:hover:bg-emerald-950/25'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0 text-xs font-mono">
                    <FileCode2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{file.name}</span>
                  </span>
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums shrink-0">
                    {(file.sizeBytes / 1024).toFixed(1)}k
                  </span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-9 flex flex-col min-w-0">
            <div className="px-4 py-3 border-b app-divider flex items-center justify-between gap-3">
              <span className="font-mono text-xs font-semibold truncate">{currentFile?.name}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-300 dark:border-emerald-900/60 hover:bg-slate-100 dark:hover:bg-emerald-900/30 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy File / Kwafi
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 sm:p-5 overflow-auto flex-1 text-xs font-mono leading-relaxed text-slate-800 dark:text-emerald-100/90 bg-slate-50 dark:bg-[#060E0B] max-h-[560px]">
              {currentFile?.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
