import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  formatDatePtBr,
  formatKm,
  formatKmInteger,
  getComponentWearMetrics,
} from '../lib/formatters.ts';
import type { ComponentItem } from '../types.ts';

interface ComponentCardProps {
  component: ComponentItem;
  onReset: (component: ComponentItem) => void;
  onEdit: (component: ComponentItem) => void;
  onDelete: (component: ComponentItem) => void;
}

export function ComponentCard({
  component,
  onReset,
  onEdit,
  onDelete,
}: ComponentCardProps) {
  const wear = getComponentWearMetrics(component);

  const cardSurfaceClass =
    wear.status === 'overdue'
      ? 'bg-[#1a1316] border-[#6b262c] hover:border-[#8f323a]'
      : wear.status === 'warning'
        ? 'bg-[#161511] border-[#59441a] hover:border-[#785c22]'
        : 'bg-[#12171f] border-[#222b38] hover:border-[#303c4e]';

  const progressBarColor =
    wear.status === 'overdue'
      ? 'bg-[#ef4444]'
      : wear.status === 'warning'
        ? 'bg-[#f59e0b]'
        : 'bg-[#22c55e]';

  const statusTextColor =
    wear.status === 'overdue'
      ? 'text-[#f87171]'
      : wear.status === 'warning'
        ? 'text-[#fbbf24]'
        : 'text-[#4ade80]';

  const StatusIcon =
    wear.status === 'overdue'
      ? AlertTriangle
      : wear.status === 'warning'
        ? Clock
        : CheckCircle2;

  return (
    <article
      className={`rounded-xl border p-5 flex flex-col justify-between transition-colors ${cardSurfaceClass} ${
        !component.active ? 'opacity-65' : ''
      }`}
    >
      <div>
        {/* Quiet unboxed metadata header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8f9eb2] mb-1">
              <span>{component.category}</span>
              {!component.active && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Pausado</span>
                </>
              )}
              {component.lastServiceDate && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Últ. {formatDatePtBr(component.lastServiceDate)}
                  </span>
                </>
              )}
            </div>
            <h3 className="font-display text-[15px] font-semibold text-[#f1f5f9] leading-snug">
              {component.name}
            </h3>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(component)}
              aria-label={`Editar ${component.name}`}
              className="p-1.5 rounded-md text-[#7e8fa3] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(component)}
              aria-label={`Excluir ${component.name}`}
              className="p-1.5 rounded-md text-[#7e8fa3] hover:text-[#f87171] hover:bg-[#2a191c] transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Numeric wear readout */}
        <div className="flex items-baseline justify-between gap-2 mb-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#f8fafc]">
              {formatKm(component.currentKm, component.currentKm % 1 === 0 ? 0 : 1)}
            </span>
            <span className="font-mono text-xs text-[#8f9eb2] tabular-nums">
              / {formatKmInteger(component.intervalKm)} km
            </span>
          </div>
          <span className={`font-mono text-xs font-semibold tabular-nums ${statusTextColor}`}>
            {Math.round(wear.percentage)}%
          </span>
        </div>

        {/* Progress track */}
        <div
          className="h-2 w-full rounded-full bg-[#0b0e13] overflow-hidden border border-[#1d2531]"
          role="progressbar"
          aria-valuenow={Math.round(wear.percentage)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Desgaste de ${component.name}`}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
            style={{ width: `${wear.barWidthPercent}%` }}
          />
        </div>

        {/* Explicit status line (color + icon + text for accessibility) */}
        <div className={`mt-2.5 flex items-center gap-1.5 text-xs font-medium ${statusTextColor}`}>
          <StatusIcon className="w-3.5 h-3.5 shrink-0" />
          {wear.status === 'overdue' ? (
            <span>
              Vencida · passou{' '}
              <strong className="font-mono tabular-nums font-semibold">
                {formatKm(wear.overdueKm, 1)} km
              </strong>{' '}
              do limite
            </span>
          ) : wear.status === 'warning' ? (
            <span>
              Atenção · faltam{' '}
              <strong className="font-mono tabular-nums font-semibold">
                {formatKm(wear.remainingKm, 1)} km
              </strong>
            </span>
          ) : (
            <span>
              Em dia · faltam{' '}
              <strong className="font-mono tabular-nums font-semibold">
                {formatKm(wear.remainingKm, 1)} km
              </strong>
            </span>
          )}
        </div>

        {component.notes && (
          <p className="mt-2 text-xs text-[#7e8fa3] line-clamp-2">{component.notes}</p>
        )}
      </div>

      {/* Individual Reset Button */}
      <div className="mt-4 pt-3.5 border-t border-[#1e2632]">
        <button
          type="button"
          onClick={() => onReset(component)}
          className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            wear.status === 'overdue'
              ? 'bg-[#ef4444] hover:bg-[#f15959] text-white'
              : wear.status === 'warning'
                ? 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 text-[#fbbf24] border border-[#f59e0b]/40'
                : 'bg-[#19212c] hover:bg-[#232d3d] text-[#dce4ee] border border-[#283344]'
          }`}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Concluir Manutenção / Zerar
        </button>
      </div>
    </article>
  );
}
