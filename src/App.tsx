import { useMemo, useState } from 'react';
import {
  Activity,
  Bike as BikeIcon,
  ChevronDown,
  ClipboardList,
  Cloud,
  Gauge,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Search,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { BikeHeroCard } from './components/BikeHeroCard.tsx';
import { ComponentCard } from './components/ComponentCard.tsx';
import { ActivitiesView } from './components/ActivitiesView.tsx';
import { HistoryView } from './components/HistoryView.tsx';
import { GarageView } from './components/GarageView.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import {
  BikeFormModal,
  ComponentFormModal,
  ImportModal,
  ManualActivityModal,
  ResetComponentModal,
} from './components/Modals.tsx';
import { COMPONENT_CATEGORIES } from './constants/mtbTemplate.ts';
import { useWorkshopData } from './hooks/useWorkshopData.ts';
import { formatKm, getComponentWearMetrics } from './lib/formatters.ts';
import type { AppView, Bike, ComponentCategory, ComponentItem, WearStatus } from './types.ts';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Gauge }[] = [
  { id: 'dashboard', label: 'Painel', icon: Gauge },
  { id: 'activities', label: 'Atividades', icon: Activity },
  { id: 'history', label: 'Histórico', icon: ClipboardList },
  { id: 'garage', label: 'Garagem', icon: BikeIcon },
];

function WorkshopApp() {
  const data = useWorkshopData();
  const [view, setView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Dashboard filters
  const [statusFilter, setStatusFilter] = useState<'all' | WearStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ComponentCategory>('all');
  const [compSearch, setCompSearch] = useState('');

  // Modal states
  const [resetTarget, setResetTarget] = useState<ComponentItem | null>(null);
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editCompTarget, setEditCompTarget] = useState<ComponentItem | null>(null);
  const [bikeModalOpen, setBikeModalOpen] = useState(false);
  const [editBikeTarget, setEditBikeTarget] = useState<Bike | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [manualModalOpen, setManualModalOpen] = useState(false);

  // Wear counts for active bike
  const wearCounts = useMemo(() => {
    let overdue = 0;
    let warning = 0;
    let ok = 0;
    for (const c of data.activeComponents) {
      if (!c.active) continue;
      const status = getComponentWearMetrics(c).status;
      if (status === 'overdue') overdue++;
      else if (status === 'warning') warning++;
      else ok++;
    }
    return { overdue, warning, ok };
  }, [data.activeComponents]);

  // Sorted and filtered component cards (overdue first!)
  const visibleComponents = useMemo(() => {
    const q = compSearch.trim().toLowerCase();
    return data.activeComponents
      .filter((c) => {
        if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
        if (statusFilter !== 'all' && getComponentWearMetrics(c).status !== statusFilter) {
          return false;
        }
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          (c.notes?.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const wa = getComponentWearMetrics(a).percentage;
        const wb = getComponentWearMetrics(b).percentage;
        if (a.active !== b.active) return a.active ? -1 : 1;
        return wb - wa;
      });
  }, [data.activeComponents, categoryFilter, statusFilter, compSearch]);

  const handleDeleteComponent = async (component: ComponentItem) => {
    await data.deleteComponent(component.id);
  };

  const navigate = (next: AppView) => {
    setView(next);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#0b0e13] text-[#eef2f6] flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-[#1c2430] bg-[#0e1218] sticky top-0 h-screen">
        {/* Brand */}
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-[#1c2430]">
          <Wrench className="w-5 h-5 text-[#e58f24] shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-[#f4f7fa] whitespace-nowrap">
            Oficina MTB
          </span>
        </div>

        {/* Bike Switcher */}
        {data.bikes.length > 0 && (
          <div className="p-4 border-b border-[#1c2430]">
            <label
              htmlFor="sidebar-bike-select"
              className="block text-[11px] font-medium text-[#7e8fa3] mb-1.5"
            >
              Bicicleta ativa
            </label>
            <div className="relative">
              <select
                id="sidebar-bike-select"
                value={data.activeBikeId}
                onChange={(e) => data.setActiveBikeId(e.target.value)}
                className="w-full appearance-none rounded-lg bg-[#141a23] border border-[#253040] pl-3 pr-8 py-2 text-sm font-medium text-[#eef2f6] focus:border-[#e58f24] focus:outline-none cursor-pointer truncate"
              >
                {data.bikes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#8f9eb2] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            {data.activeBike && (
              <div className="mt-2 flex items-center justify-between text-xs text-[#8f9eb2]">
                <span>Odômetro</span>
                <span className="font-mono font-semibold tabular-nums text-[#dce4ee]">
                  {formatKm(data.activeBike.odometerKm, 1)} km
                </span>
              </div>
            )}
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-1" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1a222d] text-[#f8fafc]'
                    : 'text-[#8f9eb2] hover:text-[#eef2f6] hover:bg-[#141a23]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 ${active ? 'text-[#e58f24]' : ''}`} />
                  {item.label}
                </span>
                {item.id === 'dashboard' && wearCounts.overdue > 0 && (
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[#f87171]">
                    {wearCounts.overdue}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Cloud Auth Control */}
        <div className="p-4 border-t border-[#1c2430] space-y-2.5">
          {data.user ? (
            <>
              <div className="text-xs">
                <p className="font-medium text-[#dce4ee] truncate">
                  {data.user.displayName || data.user.email}
                </p>
                <p className="text-[#7e8fa3] mt-0.5 inline-flex items-center gap-1">
                  <Cloud className="w-3 h-3 text-[#4ade80]" />
                  Sincronizado na nuvem
                </p>
              </div>
              <button
                type="button"
                onClick={() => void data.logout()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#141a23] hover:bg-[#1d2532] border border-[#242f3e] text-xs font-medium text-[#c9d3e0] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair
              </button>
            </>
          ) : (
            <>
              <p className="text-xs text-[#7e8fa3] leading-relaxed">
                Dados salvos localmente neste navegador.
              </p>
              <button
                type="button"
                onClick={() => void data.signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#161e28] hover:bg-[#1f2937] border border-[#2b3749] text-xs font-medium text-[#eef2f6] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#e58f24]" />
                Entrar com Google
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Top Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 border-b border-[#1c2430] bg-[#0b0e13]/92 backdrop-blur-sm flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#b3c0d1] hover:text-[#eef2f6] hover:bg-[#161e28] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-display font-bold text-[#f4f7fa] whitespace-nowrap">
                Oficina MTB
              </span>
              <span className="hidden lg:inline text-[#7e8fa3] whitespace-nowrap">
                {NAV_ITEMS.find((n) => n.id === view)?.label}
              </span>
              {data.activeBike && (
                <>
                  <span className="text-[#3e4b5f]" aria-hidden="true">/</span>
                  <span className="font-medium text-[#eef2f6] truncate">
                    {data.activeBike.name}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {data.activeBike && (
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] text-[#0b0e13] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Importar pedal</span>
                <span className="sm:hidden">Importar</span>
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {/* Error Banner */}
          {data.errorMsg && (
            <div className="mb-6 rounded-xl border border-[#6b262c] bg-[#1a1316] px-4 py-3 flex items-center justify-between gap-4 text-xs text-[#fca5a5]">
              <span>{data.errorMsg}</span>
              <button
                type="button"
                onClick={data.clearError}
                className="text-[#fca5a5] hover:text-white cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Optional one-click local -> cloud migration banner for newly signed-in empty cloud accounts */}
          {!data.loadingData && data.cloudMode && data.bikes.length === 0 && (
            <div className="mb-6 rounded-xl border border-[#2a3647] bg-[#12171f] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#f4f7fa]">
                  Bem-vindo à sua oficina na nuvem
                </h2>
                <p className="text-sm text-[#8f9eb2] mt-1">
                  Cadastre sua primeira bicicleta com os 11 componentes MTB padrão ou importe os
                  dados locais salvos neste navegador.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={data.syncing}
                  onClick={() => void data.syncLocalToCloud()}
                  className="px-4 py-2 rounded-lg bg-[#19212c] hover:bg-[#232e3e] border border-[#2f3c4e] text-xs font-medium text-[#eef2f6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {data.syncing ? 'Sincronizando...' : 'Importar dados locais'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditBikeTarget(null);
                    setBikeModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Cadastrar MTB
                </button>
              </div>
            </div>
          )}

          {/* Loading State */}
          {data.loadingData ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-56 rounded-xl bg-[#12171f] border border-[#1f2835]" />
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-48 rounded-xl bg-[#12171f] border border-[#1f2835]"
                  />
                ))}
              </div>
            </div>
          ) : !data.activeBike ? (
            <div className="rounded-xl border border-[#222b38] bg-[#12171f] p-12 text-center">
              <BikeIcon className="w-10 h-10 text-[#4a596d] mx-auto mb-3" />
              <h2 className="font-display text-xl font-semibold text-[#f4f7fa]">
                Nenhuma bicicleta cadastrada
              </h2>
              <p className="text-sm text-[#8f9eb2] mt-1.5 max-w-md mx-auto">
                Adicione sua primeira MTB para monitorar desgaste de corrente, suspensão, pastilhas,
                pneus e rolamentos via arquivos `.FIT` e `.GPX`.
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditBikeTarget(null);
                  setBikeModalOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] text-[#0b0e13] text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Cadastrar primeira bike
              </button>
            </div>
          ) : view === 'dashboard' ? (
            <div className="space-y-7">
              <BikeHeroCard
                bike={data.activeBike}
                overdueCount={wearCounts.overdue}
                warningCount={wearCounts.warning}
                okCount={wearCounts.ok}
                activitiesCount={data.activeActivities.length}
                onOpenImport={() => setImportModalOpen(true)}
                onOpenManualKm={() => setManualModalOpen(true)}
              />

              {/* Components section header & controls */}
              <section className="space-y-5">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#f4f7fa]">
                      Componentes Monitorados
                    </h2>
                    <p className="text-xs sm:text-sm text-[#8f9eb2] mt-0.5">
                      Ordenados por prioridade de desgaste · cada item possui reset independente.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {data.activeComponents.length < 11 && (
                      <button
                        type="button"
                        onClick={() => void data.applyTemplateToBike(data.activeBike!.id)}
                        className="px-3.5 py-2 rounded-lg bg-[#161e28] hover:bg-[#202b3a] border border-[#283344] text-xs font-medium text-[#dce4ee] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Completar template MTB
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditCompTarget(null);
                        setCompModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#19212c] hover:bg-[#222d3d] border border-[#2b3749] text-xs font-semibold text-[#eef2f6] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#e58f24]" />
                      Adicionar componente
                    </button>
                  </div>
                </div>

                {/* Filter Toolbar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status segmented filter */}
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-[#12171f] border border-[#222b38]">
                      {(
                        [
                          ['all', 'Todos'],
                          ['overdue', `Vencidos (${wearCounts.overdue})`],
                          ['warning', `Atenção (${wearCounts.warning})`],
                          ['ok', `Em dia (${wearCounts.ok})`],
                        ] as const
                      ).map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setStatusFilter(key)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                            statusFilter === key
                              ? 'bg-[#212b38] text-[#f4f7fa]'
                              : 'text-[#8f9eb2] hover:text-[#dce4ee]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Category select */}
                    <select
                      aria-label="Filtrar por categoria"
                      value={categoryFilter}
                      onChange={(e) =>
                        setCategoryFilter(e.target.value as 'all' | ComponentCategory)
                      }
                      className="rounded-lg bg-[#12171f] border border-[#222b38] px-3 py-2 text-xs text-[#dce4ee] focus:border-[#e58f24] focus:outline-none cursor-pointer"
                    >
                      <option value="all">Todas as categorias</option>
                      {COMPONENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="relative w-full lg:w-64">
                    <Search className="w-4 h-4 text-[#6d7c91] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={compSearch}
                      onChange={(e) => setCompSearch(e.target.value)}
                      placeholder="Buscar componente..."
                      className="w-full rounded-lg bg-[#12171f] border border-[#222b38] pl-9 pr-3 py-2 text-xs text-[#eef2f6] placeholder:text-[#667589] focus:border-[#e58f24] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Component Grid */}
                {visibleComponents.length === 0 ? (
                  <div className="rounded-xl border border-[#222b38] bg-[#12171f] py-12 px-6 text-center">
                    <p className="text-sm font-medium text-[#d4dde8]">
                      Nenhum componente encontrado com estes filtros.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all');
                        setCategoryFilter('all');
                        setCompSearch('');
                      }}
                      className="mt-3 text-xs font-medium text-[#e58f24] hover:underline cursor-pointer"
                    >
                      Limpar filtros
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {visibleComponents.map((comp) => (
                      <ComponentCard
                        key={comp.id}
                        component={comp}
                        onReset={setResetTarget}
                        onEdit={(c) => {
                          setEditCompTarget(c);
                          setCompModalOpen(true);
                        }}
                        onDelete={(c) => void handleDeleteComponent(c)}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : view === 'activities' ? (
            <ActivitiesView
              bike={data.activeBike}
              activities={data.activeActivities}
              onImportFiles={(files) => data.importTelemetryFiles(data.activeBike!.id, files)}
              onOpenManualKm={() => setManualModalOpen(true)}
              onDeleteActivity={data.deleteActivity}
            />
          ) : view === 'history' ? (
            <HistoryView
              bike={data.activeBike}
              history={data.activeHistory}
              onDeleteEntry={data.deleteHistoryEntry}
            />
          ) : (
            <GarageView
              bikes={data.bikes}
              components={data.components}
              activeBikeId={data.activeBikeId}
              onSelectBike={(id) => {
                data.setActiveBikeId(id);
                setView('dashboard');
              }}
              onOpenNewBike={() => {
                setEditBikeTarget(null);
                setBikeModalOpen(true);
              }}
              onEditBike={(bike) => {
                setEditBikeTarget(bike);
                setBikeModalOpen(true);
              }}
              onDeleteBike={data.deleteBike}
            />
          )}
        </main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-[#0e1218] border-r border-[#1f2835] h-full flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#1c2430]">
              <span className="flex items-center gap-2 font-display text-lg font-bold text-[#f4f7fa]">
                <Wrench className="w-5 h-5 text-[#e58f24]" />
                Oficina MTB
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-md text-[#8f9eb2] hover:text-[#eef2f6] cursor-pointer"
                aria-label="Fechar menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {data.bikes.length > 0 && (
              <div className="p-4 border-b border-[#1c2430]">
                <label className="block text-[11px] text-[#7e8fa3] mb-1.5">
                  Bicicleta ativa
                </label>
                <select
                  value={data.activeBikeId}
                  onChange={(e) => data.setActiveBikeId(e.target.value)}
                  className="w-full rounded-lg bg-[#141a23] border border-[#253040] px-3 py-2 text-sm text-[#eef2f6]"
                >
                  {data.bikes.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1a222d] text-[#f8fafc]'
                        : 'text-[#8f9eb2] hover:text-[#eef2f6]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className={`w-4 h-4 ${active ? 'text-[#e58f24]' : ''}`} />
                      {item.label}
                    </span>
                    {item.id === 'dashboard' && wearCounts.overdue > 0 && (
                      <span className="font-mono text-xs font-semibold text-[#f87171]">
                        {wearCounts.overdue}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[#1c2430]">
              {data.user ? (
                <button
                  type="button"
                  onClick={() => {
                    void data.logout();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#141a23] border border-[#242f3e] text-xs font-medium text-[#c9d3e0] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair ({data.user.displayName || 'Conta'})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    void data.signInWithGoogle();
                    setMobileMenuOpen(false);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-[#161e28] border border-[#2b3749] text-xs font-medium text-[#eef2f6] cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#e58f24]" />
                  Entrar com Google
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <ResetComponentModal
        component={resetTarget}
        bikeOdometerKm={data.activeBike?.odometerKm ?? 0}
        onClose={() => setResetTarget(null)}
        onConfirm={data.resetComponentMaintenance}
      />

      {data.activeBike && (
        <ComponentFormModal
          open={compModalOpen}
          bikeId={data.activeBike.id}
          initialComponent={editCompTarget}
          onClose={() => setCompModalOpen(false)}
          onSave={data.saveComponent}
        />
      )}

      <BikeFormModal
        open={bikeModalOpen}
        initialBike={editBikeTarget}
        onClose={() => setBikeModalOpen(false)}
        onCreate={data.createBike}
        onUpdate={data.updateBike}
      />

      <ImportModal
        open={importModalOpen}
        bike={data.activeBike}
        onClose={() => setImportModalOpen(false)}
        onImportFiles={(files) =>
          data.activeBike
            ? data.importTelemetryFiles(data.activeBike.id, files)
            : Promise.resolve([])
        }
        onOpenManualKm={() => setManualModalOpen(true)}
      />

      <ManualActivityModal
        open={manualModalOpen}
        bike={data.activeBike}
        onClose={() => setManualModalOpen(false)}
        onSubmit={data.addManualActivity}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkshopApp />
    </ErrorBoundary>
  );
}
