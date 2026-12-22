import { useState } from 'react';
import {
  AlertTriangle,
  Bike as BikeIcon,
  CheckCircle2,
  Clock,
  Mountain,
  Plus,
  Upload,
} from 'lucide-react';
import { formatElevation, formatKm } from '../lib/formatters.ts';
import type { Bike } from '../types.ts';

interface BikeHeroCardProps {
  bike: Bike;
  overdueCount: number;
  warningCount: number;
  okCount: number;
  activitiesCount: number;
  onOpenImport: () => void;
  onOpenManualKm: () => void;
}

export function BikeHeroCard({
  bike,
  overdueCount,
  warningCount,
  okCount,
  activitiesCount,
  onOpenImport,
  onOpenManualKm,
}: BikeHeroCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="relative overflow-hidden rounded-xl border border-[#232c3a] bg-[#11161e] min-h-[220px] flex flex-col justify-between">
      {/* Background workshop photography with measured contrast scrim */}
      {bike.imageUrl && !imgError ? (
        <img
          src={bike.imageUrl}
          alt={bike.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#1b2430] via-[#11161e] to-[#0b0e13] flex items-center justify-end pr-12 opacity-40">
          <BikeIcon className="w-40 h-40 text-[#334155]" />
        </div>
      )}

      <div
        className="absolute inset-0 bg-gradient-to-r from-[#0b0e13]/95 via-[#0b0e13]/82 to-[#0b0e13]/45"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#0b0e13]/95 via-transparent to-[#0b0e13]/35"
        aria-hidden="true"
      />

      {/* Content */}
      <div className="relative z-10 p-6 md:p-7 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#b8c4d4] mb-2">
            <span>{bike.category}</span>
            <span aria-hidden="true" className="text-[#4a596d]">·</span>
            <span className="truncate">{bike.model || 'Mountain Bike'}</span>
            <span aria-hidden="true" className="text-[#4a596d]">·</span>
            <span className="font-mono tabular-nums">{activitiesCount} pedais</span>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#f4f7fa] text-balance">
            {bike.name}
          </h1>

          {bike.notes && (
            <p className="mt-1.5 text-sm text-[#9aa7b8] leading-relaxed max-w-xl">
              {bike.notes}
            </p>
          )}

          {/* Actions */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onOpenImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] text-[#0b0e13] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Importar .FIT / .GPX
            </button>
            <button
              type="button"
              onClick={onOpenManualKm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#19212d]/90 hover:bg-[#232d3d] border border-[#2f3b4d] text-[#eef2f6] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Inserir Km manual
            </button>
          </div>
        </div>

        {/* Right telemetry summary */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-end lg:items-end gap-4 shrink-0">
          <div className="text-left sm:text-right">
            <p className="text-xs font-medium text-[#9aa7b8] mb-0.5">Odômetro total</p>
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl sm:text-4xl font-bold tabular-nums text-[#f8fafc] tracking-tight">
                {formatKm(bike.odometerKm, 1)}
              </span>
              <span className="font-mono text-sm font-medium text-[#9aa7b8]">km</span>
            </div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#9aa7b8] font-mono tabular-nums">
              <Mountain className="w-3.5 h-3.5 text-[#e58f24]" />
              <span>{formatElevation(bike.totalElevationM)} acumulados</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-3 border-t border-[#263140] text-xs font-medium">
            <span className="inline-flex items-center gap-1.5 text-[#f87171]">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{overdueCount}</span>
              <span className="text-[#c9d3e0]">{overdueCount === 1 ? 'vencida' : 'vencidas'}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#fbbf24]">
              <Clock className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{warningCount}</span>
              <span className="text-[#c9d3e0]">atenção</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#4ade80]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{okCount}</span>
              <span className="text-[#c9d3e0]">em dia</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
