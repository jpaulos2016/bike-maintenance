import type { ComponentItem, WearStatus } from '../types.ts';

export function formatKm(value: number, decimals = 1): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatKmInteger(value: number): string {
  return Math.round(value).toLocaleString('pt-BR');
}

export function formatElevation(meters: number): string {
  return `${Math.round(meters).toLocaleString('pt-BR')} m`;
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours === 0) return `${minutes}min`;
  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
}

export function formatCurrencyBrl(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDatePtBr(dateStr: string): string {
  if (!dateStr) return '—';
  const normalized = dateStr.length === 10 ? `${dateStr}T12:00:00` : dateStr;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface WearMetrics {
  percentage: number;
  barWidthPercent: number;
  status: WearStatus;
  remainingKm: number;
  overdueKm: number;
  statusLabel: string;
}

export function getComponentWearMetrics(component: Pick<ComponentItem, 'currentKm' | 'intervalKm'>): WearMetrics {
  const interval = Math.max(1, component.intervalKm);
  const percentage = (component.currentKm / interval) * 100;
  const barWidthPercent = Math.min(100, Math.max(0, percentage));

  if (percentage >= 100) {
    return {
      percentage,
      barWidthPercent,
      status: 'overdue',
      remainingKm: 0,
      overdueKm: Math.max(0, component.currentKm - interval),
      statusLabel: 'Vencida',
    };
  }

  if (percentage >= 75) {
    return {
      percentage,
      barWidthPercent,
      status: 'warning',
      remainingKm: Math.max(0, interval - component.currentKm),
      overdueKm: 0,
      statusLabel: 'Atenção',
    };
  }

  return {
    percentage,
    barWidthPercent,
    status: 'ok',
    remainingKm: Math.max(0, interval - component.currentKm),
    overdueKm: 0,
    statusLabel: 'Em dia',
  };
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
