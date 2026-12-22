import { useMemo, useState } from 'react';
import { FileText, Search, Trash2 } from 'lucide-react';
import {
  formatDatePtBr,
  formatDuration,
  formatElevation,
  formatKm,
} from '../lib/formatters.ts';
import type { ActivityLog, Bike, ImportResult } from '../types.ts';
import { TelemetryDropzone } from './TelemetryDropzone.tsx';

interface ActivitiesViewProps {
  bike: Bike;
  activities: ActivityLog[];
  onImportFiles: (files: File[]) => Promise<ImportResult[]>;
  onOpenManualKm: () => void;
  onDeleteActivity: (activity: ActivityLog) => Promise<void>;
}

export function ActivitiesView({
  bike,
  activities,
  onImportFiles,
  onOpenManualKm,
  onDeleteActivity,
}: ActivitiesViewProps) {
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'fit' | 'gpx' | 'manual'>('all');
  const [confirmDelete, setConfirmDelete] = useState<ActivityLog | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
      if (sourceFilter !== 'all' && a.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.fileName.toLowerCase().includes(q) ||
        a.activityDate.includes(q)
      );
    });
  }, [activities, search, sourceFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, a) => ({
        km: acc.km + a.distanceKm,
        sec: acc.sec + a.movingTimeSec,
        elev: acc.elev + a.elevationGainM,
      }),
      { km: 0, sec: 0, elev: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f4f7fa]">
            Atividades e Arquivos Importados
          </h2>
          <p className="text-sm text-[#8f9eb2] mt-1">
            Envie arquivos `.FIT` ou `.GPX` para {bike.name}. Excluir um registro subtrai seus km
            automaticamente da bike e dos componentes ativos.
          </p>
        </div>
      </div>

      <TelemetryDropzone
        bikeName={bike.name}
        onImportFiles={onImportFiles}
        onOpenManualKm={onOpenManualKm}
      />

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-4 border-y border-[#1e2632]">
        <div>
          <span className="text-xs text-[#8f9eb2] block">Pedais listados</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {filtered.length}
          </span>
        </div>
        <div>
          <span className="text-xs text-[#8f9eb2] block">Distância somada</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {formatKm(totals.km, 1)} km
          </span>
        </div>
        <div>
          <span className="text-xs text-[#8f9eb2] block">Tempo em movimento</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {formatDuration(totals.sec)}
          </span>
        </div>
        <div>
          <span className="text-xs text-[#8f9eb2] block">Elevação positiva</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {formatElevation(totals.elev)}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#12171f] border border-[#222b38] w-fit">
          {(
            [
              ['all', 'Todos'],
              ['fit', '.FIT'],
              ['gpx', '.GPX'],
              ['manual', 'Manual'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSourceFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                sourceFilter === key
                  ? 'bg-[#212b38] text-[#f4f7fa]'
                  : 'text-[#8f9eb2] hover:text-[#dce4ee]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#6d7c91] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar trilha ou arquivo..."
            className="w-full rounded-lg bg-[#12171f] border border-[#222b38] pl-9 pr-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#667589] focus:border-[#e58f24] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#222b38] bg-[#12171f] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <FileText className="w-8 h-8 text-[#46556a] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#d4dde8]">Nenhum pedal encontrado</p>
            <p className="text-xs text-[#8090a4] mt-1">
              Importe um arquivo `.fit` / `.gpx` ou registre um pedal manualmente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-[#1f2835] text-[12px] font-medium text-[#8f9eb2]">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Atividade / Arquivo</th>
                  <th className="py-3 px-4">Origem</th>
                  <th className="py-3 px-4 text-right">Distância</th>
                  <th className="py-3 px-4 text-right">Tempo</th>
                  <th className="py-3 px-4 text-right">Elevação</th>
                  <th className="py-3 px-4 text-right w-24">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a222e] text-sm">
                {filtered.map((act) => (
                  <tr key={act.id} className="hover:bg-[#161d27] transition-colors">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#b8c4d4] whitespace-nowrap">
                      {formatDatePtBr(act.activityDate)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#f1f5f9] leading-snug">{act.title}</p>
                      <p className="text-xs text-[#7e8fa3] font-mono truncate max-w-[260px]">
                        {act.fileName}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-[#9aa7b8] uppercase whitespace-nowrap">
                      {act.source === 'manual' ? 'Manual' : `.${act.source}`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#f4f7fa] whitespace-nowrap">
                      {formatKm(act.distanceKm, 2)} km
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#b8c4d4] whitespace-nowrap">
                      {formatDuration(act.movingTimeSec)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#b8c4d4] whitespace-nowrap">
                      {formatElevation(act.elevationGainM)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {confirmDelete?.id === act.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteActivity(act);
                              setConfirmDelete(null);
                            }}
                            className="px-2 py-1 rounded bg-[#ef4444] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(null)}
                            className="px-1.5 py-1 text-[11px] text-[#9aa7b8] hover:text-[#eef2f6] cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(act)}
                          aria-label={`Excluir ${act.title}`}
                          title="Excluir e subtrair km dos componentes"
                          className="p-1.5 rounded-md text-[#7e8fa3] hover:text-[#f87171] hover:bg-[#2a191c] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
