import { useState } from 'react';
import {
  Bike as BikeIcon,
  Check,
  Copy,
  Database,
  Mountain,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { formatElevation, formatKm, getComponentWearMetrics } from '../lib/formatters.ts';
import type { Bike, ComponentItem } from '../types.ts';

interface GarageViewProps {
  bikes: Bike[];
  components: ComponentItem[];
  activeBikeId: string;
  onSelectBike: (bikeId: string) => void;
  onOpenNewBike: () => void;
  onEditBike: (bike: Bike) => void;
  onDeleteBike: (bikeId: string) => Promise<void>;
}

const REFERENCE_SQL_SCHEMA = `CREATE TABLE bikes (
  id                TEXT PRIMARY KEY,
  owner_id          TEXT NOT NULL,
  name              VARCHAR(80) NOT NULL,
  model             VARCHAR(100) NOT NULL DEFAULT '',
  category          VARCHAR(40) NOT NULL,
  odometer_km       NUMERIC(10,2) NOT NULL DEFAULT 0,
  total_elevation_m NUMERIC(12,1) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE components (
  id                       TEXT PRIMARY KEY,
  owner_id                 TEXT NOT NULL,
  bike_id                  TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  name                     VARCHAR(100) NOT NULL,
  category                 VARCHAR(40) NOT NULL,
  current_km               NUMERIC(10,2) NOT NULL DEFAULT 0,
  interval_km              NUMERIC(10,2) NOT NULL CHECK (interval_km > 0),
  active                   BOOLEAN NOT NULL DEFAULT TRUE,
  last_service_date        VARCHAR(40),
  last_service_odometer_km NUMERIC(10,2)
);

CREATE TABLE activities_log (
  id               TEXT PRIMARY KEY,
  owner_id         TEXT NOT NULL,
  bike_id          TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  source           VARCHAR(16) NOT NULL CHECK (source IN ('fit','gpx','manual')),
  title            VARCHAR(120) NOT NULL,
  file_name        VARCHAR(180) NOT NULL DEFAULT '',
  fingerprint      VARCHAR(180) NOT NULL,
  activity_date    VARCHAR(40) NOT NULL,
  distance_km      NUMERIC(10,2) NOT NULL CHECK (distance_km > 0),
  moving_time_sec  INTEGER NOT NULL DEFAULT 0,
  elevation_gain_m NUMERIC(10,1) NOT NULL DEFAULT 0,
  UNIQUE (owner_id, bike_id, fingerprint)
);

CREATE TABLE maintenance_history (
  id                 TEXT PRIMARY KEY,
  owner_id           TEXT NOT NULL,
  bike_id            TEXT NOT NULL REFERENCES bikes(id) ON DELETE CASCADE,
  component_id       TEXT NOT NULL,
  component_name     VARCHAR(100) NOT NULL,
  component_category VARCHAR(40) NOT NULL,
  service_type       VARCHAR(30) NOT NULL CHECK (service_type IN ('Limpeza/Ajuste','Troca de Peça')),
  service_date       VARCHAR(40) NOT NULL,
  odometer_km        NUMERIC(10,2) NOT NULL,
  previous_km        NUMERIC(10,2) NOT NULL,
  notes              VARCHAR(400) NOT NULL DEFAULT '',
  cost_brl           NUMERIC(10,2)
);`;

export function GarageView({
  bikes,
  components,
  activeBikeId,
  onSelectBike,
  onOpenNewBike,
  onEditBike,
  onDeleteBike,
}: GarageViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showSchema, setShowSchema] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(REFERENCE_SQL_SCHEMA);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#f4f7fa]">Garagem</h2>
          <p className="text-sm text-[#8f9eb2] mt-1">
            Gerencie múltiplas bicicletas com odômetros e componentes totalmente independentes.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenNewBike}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap w-fit"
        >
          <Plus className="w-4 h-4" />
          Nova bicicleta
        </button>
      </div>

      {/* Bike Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {bikes.map((bike) => {
          const bikeComps = components.filter((c) => c.bikeId === bike.id);
          const overdue = bikeComps.filter(
            (c) => c.active && getComponentWearMetrics(c).status === 'overdue'
          ).length;
          const warning = bikeComps.filter(
            (c) => c.active && getComponentWearMetrics(c).status === 'warning'
          ).length;
          const isActive = bike.id === activeBikeId;

          return (
            <article
              key={bike.id}
              className={`rounded-xl border overflow-hidden bg-[#12171f] transition-colors flex flex-col ${
                isActive
                  ? 'border-[#e58f24]/70'
                  : 'border-[#222b38] hover:border-[#344256]'
              }`}
            >
              <div className="relative h-36 bg-[#0b0e13] overflow-hidden">
                {bike.imageUrl ? (
                  <img
                    src={bike.imageUrl}
                    alt={bike.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-75"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#334155]">
                    <BikeIcon className="w-12 h-12" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#12171f] via-[#12171f]/25 to-transparent" />
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#8f9eb2] mb-1">
                    <span>
                      {bike.category} · {bikeComps.length} componentes
                    </span>
                    {isActive && (
                      <span className="text-[#e58f24] font-semibold">Selecionada</span>
                    )}
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#f4f7fa]">{bike.name}</h3>
                  <p className="text-xs text-[#9aa7b8] mt-0.5">{bike.model || 'Mountain Bike'}</p>

                  <div className="mt-4 flex flex-wrap items-baseline justify-between gap-3 pt-3 border-t border-[#1e2632]">
                    <div>
                      <span className="text-[11px] text-[#7e8fa3] block">Odômetro total</span>
                      <span className="font-mono text-xl font-bold tabular-nums text-[#f4f7fa]">
                        {formatKm(bike.odometerKm, 1)} km
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-[#7e8fa3] block">Elevação</span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-medium tabular-nums text-[#c9d3e0]">
                        <Mountain className="w-3.5 h-3.5 text-[#e58f24]" />
                        {formatElevation(bike.totalElevationM)}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-[#9aa7b8]">
                    {overdue > 0 ? (
                      <span className="text-[#f87171] font-medium">
                        {overdue} {overdue === 1 ? 'manutenção vencida' : 'manutenções vencidas'}
                      </span>
                    ) : warning > 0 ? (
                      <span className="text-[#fbbf24] font-medium">
                        {warning} {warning === 1 ? 'item em atenção' : 'itens em atenção'}
                      </span>
                    ) : (
                      <span className="text-[#4ade80] font-medium">Todos os itens em dia</span>
                    )}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#1e2632]">
                  <button
                    type="button"
                    onClick={() => onSelectBike(bike.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#e58f24]/15 text-[#e58f24] border border-[#e58f24]/30'
                        : 'bg-[#19212c] hover:bg-[#222d3c] text-[#eef2f6] border border-[#2a3647]'
                    }`}
                  >
                    {isActive ? 'Ativa no painel' : 'Abrir painel'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditBike(bike)}
                      aria-label={`Editar ${bike.name}`}
                      className="p-2 rounded-md text-[#8f9eb2] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>

                    {bikes.length > 1 &&
                      (confirmDeleteId === bike.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteBike(bike.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded bg-[#ef4444] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 text-[11px] text-[#9aa7b8] cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(bike.id)}
                          aria-label={`Excluir ${bike.name}`}
                          className="p-2 rounded-md text-[#8f9eb2] hover:text-[#f87171] hover:bg-[#2a191c] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Collapsible SQL Schema Blueprint Reference */}
      <section className="rounded-xl border border-[#222b38] bg-[#12171f] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSchema((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#161d27] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Database className="w-4 h-4 text-[#e58f24] shrink-0" />
            <div>
              <h3 className="font-display text-sm font-semibold text-[#f1f5f9]">
                Schema SQL de Referência (bikes, components, activities_log, maintenance_history)
              </h3>
              <p className="text-xs text-[#8f9eb2] mt-0.5">
                Estrutura relacional compatível com PostgreSQL / Supabase / SQLite (`database/schema.sql`).
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-[#e58f24] whitespace-nowrap">
            {showSchema ? 'Ocultar' : 'Visualizar'}
          </span>
        </button>

        {showSchema && (
          <div className="border-t border-[#1e2632] p-5 bg-[#0b0e13]">
            <div className="flex items-center justify-end mb-2.5">
              <button
                type="button"
                onClick={() => void handleCopySql()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#161e28] hover:bg-[#202a38] border border-[#283344] text-xs font-medium text-[#dce4ee] cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#4ade80]" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado' : 'Copiar SQL'}
              </button>
            </div>
            <pre className="text-xs font-mono text-[#b8c4d4] overflow-x-auto leading-relaxed">
              {REFERENCE_SQL_SCHEMA}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
