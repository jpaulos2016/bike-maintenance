import { useRef, useState, type DragEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  UploadCloud,
} from 'lucide-react';
import { formatDatePtBr, formatDuration, formatElevation, formatKm } from '../lib/formatters.ts';
import { generateSampleGpxContent } from '../lib/telemetryParser.ts';
import type { ImportResult } from '../types.ts';

interface TelemetryDropzoneProps {
  bikeName: string;
  onImportFiles: (files: File[]) => Promise<ImportResult[]>;
  onOpenManualKm?: () => void;
  compact?: boolean;
}

export function TelemetryDropzone({
  bikeName,
  onImportFiles,
  onOpenManualKm,
  compact = false,
}: TelemetryDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setProcessing(true);
    try {
      const importResults = await onImportFiles(files);
      setResults(importResults);
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const onDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    void handleFiles(e.dataTransfer.files);
  };

  const handleDownloadSample = () => {
    const gpx = generateSampleGpxContent('trail');
    const blob = new Blob([gpx], { type: 'application/gpx+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pedal_exemplo_mtb_${new Date().toISOString().slice(0, 10)}.gpx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`rounded-xl border border-dashed transition-colors ${
          compact ? 'p-5' : 'p-7 sm:p-9'
        } text-center ${
          isDragging
            ? 'border-[#e58f24] bg-[#e58f24]/10'
            : 'border-[#2e3a4b] bg-[#10151d] hover:border-[#42526a]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".fit,.gpx"
          multiple
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
          aria-label="Selecionar arquivos FIT ou GPX"
        />

        <div className="flex flex-col items-center">
          <div
            className={`w-11 h-11 rounded-lg flex items-center justify-center mb-3 border ${
              isDragging
                ? 'bg-[#e58f24]/20 border-[#e58f24]/50 text-[#e58f24]'
                : 'bg-[#171f2a] border-[#263242] text-[#e58f24]'
            }`}
          >
            {processing ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <UploadCloud className="w-5 h-5" />
            )}
          </div>

          <h3 className="font-display text-base font-semibold text-[#f1f5f9]">
            {processing
              ? 'Processando telemetria...'
              : 'Arraste arquivos .FIT ou .GPX aqui'}
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-[#8f9eb2] max-w-md">
            Upload único ou em lote para <strong className="text-[#dce4ee]">{bikeName}</strong>.
            Atividades já importadas são bloqueadas automaticamente contra duplicidade.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] disabled:opacity-60 text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Selecionar arquivos
            </button>

            {onOpenManualKm && (
              <button
                type="button"
                onClick={onOpenManualKm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#19212c] hover:bg-[#222d3c] border border-[#2a3647] text-[#dce4ee] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Inserir Km manual
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#9aa7b8] hover:text-[#eef2f6] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar .GPX de teste
            </button>
          </div>
        </div>
      </div>

      {/* Per-file import summary */}
      {results.length > 0 && (
        <div className="rounded-xl border border-[#232c3a] bg-[#12171f] divide-y divide-[#1e2632]">
          {results.map((res, idx) => {
            const isOk = res.status === 'added';
            const isDup = res.status === 'duplicate';
            return (
              <div
                key={`${res.fileName}_${idx}`}
                className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {isOk ? (
                    <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0 mt-0.5" />
                  ) : isDup ? (
                    <AlertCircle className="w-4 h-4 text-[#fbbf24] shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-[#f87171] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#f1f5f9] truncate">{res.fileName}</p>
                    <p
                      className={`text-xs mt-0.5 ${
                        isOk ? 'text-[#4ade80]' : isDup ? 'text-[#fbbf24]' : 'text-[#f87171]'
                      }`}
                    >
                      {res.message}
                    </p>
                  </div>
                </div>

                {res.activity && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#b8c4d4] pl-6 sm:pl-0 shrink-0">
                    <span>{formatDatePtBr(res.activity.activityDate)}</span>
                    <span aria-hidden="true" className="text-[#455469]">·</span>
                    <span className="text-[#f1f5f9] font-semibold">
                      {formatKm(res.activity.distanceKm, 2)} km
                    </span>
                    <span aria-hidden="true" className="text-[#455469]">·</span>
                    <span>{formatDuration(res.activity.movingTimeSec)}</span>
                    <span aria-hidden="true" className="text-[#455469]">·</span>
                    <span>{formatElevation(res.activity.elevationGainM)}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
