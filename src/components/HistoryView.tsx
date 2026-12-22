import { useMemo, useState } from 'react';
import { ClipboardList, Search, Trash2 } from 'lucide-react';
import {
  formatCurrencyBrl,
  formatDatePtBr,
  formatKm,
} from '../lib/formatters.ts';
import type { Bike, MaintenanceHistoryEntry } from '../types.ts';

interface HistoryViewProps {
  bike: Bike;
  history: MaintenanceHistoryEntry[];
  onDeleteEntry: (entryId: string) => Promise<void>;
}

export function HistoryView({ bike, history, onDeleteEntry }: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'Limpeza/Ajuste' | 'Troca de Peça'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((entry) => {
      if (typeFilter !== 'all' && entry.serviceType !== typeFilter) return false;
      if (!q) return true;
      return (
        entry.componentName.toLowerCase().includes(q) ||
        entry.componentCategory.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q)
      );
    });
  }, [history, search, typeFilter]);

  const totalCost = useMemo(
    () => filtered.reduce((acc, entry) => acc + (entry.costBrl ?? 0), 0),
    [filtered]
  );

  const swapsCount = useMemo(
    () => filtered.filter((e) => e.serviceType === 'Troca de Peça').length,
    [filtered]
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#f4f7fa]">
          Histórico de Manutenções
        </h2>
        <p className="text-sm text-[#8f9eb2] mt-1">
          Registro cronológico de limpezas, ajustes e trocas de peças realizadas em {bike.name}.
        </p>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-[#1e2632]">
        <div>
          <span className="text-xs text-[#8f9eb2] block">Serviços registrados</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {filtered.length}
          </span>
        </div>
        <div>
          <span className="text-xs text-[#8f9eb2] block">Trocas de peça</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {swapsCount}
          </span>
        </div>
        <div>
          <span className="text-xs text-[#8f9eb2] block">Investimento acumulado</span>
          <span className="font-mono text-xl font-bold tabular-nums text-[#f1f5f9]">
            {formatCurrencyBrl(totalCost)}
          </span>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#12171f] border border-[#222b38] w-fit">
          {(['all', 'Limpeza/Ajuste', 'Troca de Peça'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                typeFilter === type
                  ? 'bg-[#212b38] text-[#f4f7fa]'
                  : 'text-[#8f9eb2] hover:text-[#dce4ee]'
              }`}
            >
              {type === 'all' ? 'Todos' : type}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[#6d7c91] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar componente ou nota..."
            className="w-full rounded-lg bg-[#12171f] border border-[#222b38] pl-9 pr-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#667589] focus:border-[#e58f24] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#222b38] bg-[#12171f] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 px-6 text-center">
            <ClipboardList className="w-8 h-8 text-[#46556a] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#d4dde8]">
              Nenhuma manutenção registrada ainda
            </p>
            <p className="text-xs text-[#8090a4] mt-1">
              Ao zerar um componente no painel principal, o histórico é salvo aqui automaticamente.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead>
                <tr className="border-b border-[#1f2835] text-[12px] font-medium text-[#8f9eb2]">
                  <th className="py-3 px-4">Data</th>
                  <th className="py-3 px-4">Componente</th>
                  <th className="py-3 px-4">Serviço</th>
                  <th className="py-3 px-4 text-right">Odômetro da bike</th>
                  <th className="py-3 px-4 text-right">Uso zerado</th>
                  <th className="py-3 px-4">Observações</th>
                  <th className="py-3 px-4 text-right">Custo</th>
                  <th className="py-3 px-4 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1a222e] text-sm">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#161d27] transition-colors">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#b8c4d4] whitespace-nowrap">
                      {formatDatePtBr(entry.serviceDate)}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#f1f5f9] leading-snug">
                        {entry.componentName}
                      </p>
                      <p className="text-xs text-[#7e8fa3]">{entry.componentCategory}</p>
                    </td>
                    <td
                      className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${
                        entry.serviceType === 'Troca de Peça'
                          ? 'text-[#fbbf24]'
                          : 'text-[#4ade80]'
                      }`}
                    >
                      {entry.serviceType}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#dce4ee] whitespace-nowrap">
                      {formatKm(entry.odometerKm, 1)} km
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#9aa7b8] whitespace-nowrap">
                      {formatKm(entry.previousKm, 1)} km
                    </td>
                    <td className="py-3 px-4 text-xs text-[#b3c0d1] max-w-[240px]">
                      {entry.notes || <span className="text-[#5c6b7f]">—</span>}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[#dce4ee] whitespace-nowrap">
                      {entry.costBrl && entry.costBrl > 0
                        ? formatCurrencyBrl(entry.costBrl)
                        : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => void onDeleteEntry(entry.id)}
                        aria-label={`Remover registro de ${entry.componentName}`}
                        className="p-1.5 rounded-md text-[#6d7c91] hover:text-[#f87171] hover:bg-[#2a191c] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
