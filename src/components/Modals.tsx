import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  BIKE_CATEGORIES,
  BIKE_HERO_IMAGES,
  COMPONENT_CATEGORIES,
  DEFAULT_MTB_COMPONENT_TEMPLATE,
} from '../constants/mtbTemplate.ts';
import { formatKm, getTodayIsoDate } from '../lib/formatters.ts';
import type {
  Bike,
  BikeCategory,
  ComponentCategory,
  ComponentItem,
  ImportResult,
  ServiceType,
} from '../types.ts';
import { TelemetryDropzone } from './TelemetryDropzone.tsx';

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}

function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: ModalShellProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} bg-[#12171f] border border-[#283344] rounded-xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#1f2835]">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold text-[#f4f7fa]">{title}</h2>
            {subtitle && <p className="text-xs text-[#8f9eb2] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="p-1.5 rounded-md text-[#8f9eb2] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full rounded-lg bg-[#0b0e13] border border-[#273242] px-3.5 py-2 text-sm text-[#eef2f6] placeholder:text-[#5c6b7f] focus:border-[#e58f24] focus:outline-none transition-colors';
const labelCls = 'block text-xs font-medium text-[#b3c0d1] mb-1.5';

/* ────────────────────── 1. Reset Component Modal ────────────────────── */

interface ResetComponentModalProps {
  component: ComponentItem | null;
  bikeOdometerKm: number;
  onClose: () => void;
  onConfirm: (data: {
    component: ComponentItem;
    serviceType: ServiceType;
    serviceDate: string;
    notes: string;
    costBrl?: number;
  }) => Promise<void>;
}

export function ResetComponentModal({
  component,
  bikeOdometerKm,
  onClose,
  onConfirm,
}: ResetComponentModalProps) {
  const [serviceType, setServiceType] = useState<ServiceType>('Limpeza/Ajuste');
  const [serviceDate, setServiceDate] = useState(getTodayIsoDate());
  const [notes, setNotes] = useState('');
  const [costText, setCostText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (component) {
      setServiceType(
        component.name.toLowerCase().includes('lubrificação') ||
          component.name.toLowerCase().includes('revisão') ||
          component.name.toLowerCase().includes('limpeza') ||
          component.name.toLowerCase().includes('sangria')
          ? 'Limpeza/Ajuste'
          : 'Troca de Peça'
      );
      setServiceDate(getTodayIsoDate());
      setNotes('');
      setCostText('');
    }
  }, [component]);

  if (!component) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const parsedCost = costText.trim()
        ? Number.parseFloat(costText.replace(',', '.'))
        : undefined;
      await onConfirm({
        component,
        serviceType,
        serviceDate,
        notes: notes.trim(),
        costBrl: parsedCost !== undefined && Number.isFinite(parsedCost) ? parsedCost : undefined,
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={Boolean(component)}
      onClose={onClose}
      title="Concluir Manutenção"
      subtitle={`${component.name} · Apenas este contador será zerado para 0 km`}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-lg bg-[#0b0e13] border border-[#222c3a] p-3.5 flex items-center justify-between text-xs">
          <div>
            <span className="text-[#8f9eb2] block">Km acumulado na peça</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#f1f5f9]">
              {formatKm(component.currentKm, 1)} km
            </span>
          </div>
          <div className="text-right">
            <span className="text-[#8f9eb2] block">Odômetro atual da bike</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#f1f5f9]">
              {formatKm(bikeOdometerKm, 1)} km
            </span>
          </div>
        </div>

        <div>
          <span className={labelCls}>Tipo de serviço</span>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#0b0e13] border border-[#222c3a]">
            {(['Limpeza/Ajuste', 'Troca de Peça'] as ServiceType[]).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setServiceType(type)}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  serviceType === type
                    ? 'bg-[#e58f24] text-[#0b0e13]'
                    : 'text-[#9aa7b8] hover:text-[#eef2f6]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="reset-date" className={labelCls}>
              Data do serviço
            </label>
            <input
              id="reset-date"
              type="date"
              required
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="reset-cost" className={labelCls}>
              Custo opcional (R$)
            </label>
            <input
              id="reset-cost"
              type="number"
              min="0"
              step="0.01"
              placeholder="0,00"
              value={costText}
              onChange={(e) => setCostText(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="reset-notes" className={labelCls}>
            Observações
          </label>
          <textarea
            id="reset-notes"
            rows={3}
            maxLength={400}
            placeholder="Ex: Troca por corrente Shimano Deore M6100, ajuste fino no câmbio..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#b3c0d1] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] disabled:opacity-60 text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Salvando...' : 'Confirmar e zerar componente'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ────────────────────── 2. Component Add / Edit Modal ────────────────────── */

interface ComponentFormModalProps {
  open: boolean;
  bikeId: string;
  initialComponent: ComponentItem | null;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    bikeId: string;
    name: string;
    category: ComponentCategory;
    intervalKm: number;
    currentKm: number;
    active: boolean;
    notes?: string;
  }) => Promise<void>;
}

export function ComponentFormModal({
  open,
  bikeId,
  initialComponent,
  onClose,
  onSave,
}: ComponentFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ComponentCategory>('Transmissão');
  const [intervalKm, setIntervalKm] = useState('1000');
  const [currentKm, setCurrentKm] = useState('0');
  const [active, setActive] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialComponent) {
      setName(initialComponent.name);
      setCategory(initialComponent.category);
      setIntervalKm(String(initialComponent.intervalKm));
      setCurrentKm(String(initialComponent.currentKm));
      setActive(initialComponent.active);
      setNotes(initialComponent.notes || '');
    } else {
      setName('');
      setCategory('Transmissão');
      setIntervalKm('1000');
      setCurrentKm('0');
      setActive(true);
      setNotes('');
    }
  }, [open, initialComponent]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onSave({
        id: initialComponent?.id,
        bikeId,
        name: name.trim(),
        category,
        intervalKm: Math.max(1, Number(intervalKm) || 1000),
        currentKm: Math.max(0, Number(currentKm) || 0),
        active,
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={initialComponent ? 'Editar Componente' : 'Novo Componente'}
      subtitle="Configure o intervalo preventivo e a quilometragem atual desta peça"
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="comp-name" className={labelCls}>
            Nome do componente
          </label>
          <input
            id="comp-name"
            type="text"
            required
            maxLength={100}
            placeholder="Ex: Corrente Shimano Deore M6100"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="comp-category" className={labelCls}>
            Categoria
          </label>
          <select
            id="comp-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ComponentCategory)}
            className={inputCls}
          >
            {COMPONENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="comp-interval" className={labelCls}>
              Intervalo de revisão (km)
            </label>
            <input
              id="comp-interval"
              type="number"
              min="1"
              max="100000"
              required
              value={intervalKm}
              onChange={(e) => setIntervalKm(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="comp-current" className={labelCls}>
              Km atual acumulado
            </label>
            <input
              id="comp-current"
              type="number"
              min="0"
              step="0.1"
              max="1000000"
              required
              value={currentKm}
              onChange={(e) => setCurrentKm(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="comp-notes" className={labelCls}>
            Observações (opcional)
          </label>
          <input
            id="comp-notes"
            type="text"
            maxLength={300}
            placeholder="Ex: Modelo, especificação ou marca preferida"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputCls}
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#c9d3e0] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="rounded border-[#334155] accent-[#e58f24] w-4 h-4"
          />
          Somar automaticamente os km de novos pedais neste componente
        </label>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#b3c0d1] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] disabled:opacity-60 text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Salvando...' : initialComponent ? 'Salvar alterações' : 'Adicionar componente'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ────────────────────── 3. Bike Add / Edit Modal ────────────────────── */

interface BikeFormModalProps {
  open: boolean;
  initialBike: Bike | null;
  onClose: () => void;
  onCreate: (data: {
    name: string;
    model: string;
    category: BikeCategory;
    odometerKm: number;
    imageUrl?: string;
    notes?: string;
    applyTemplate: boolean;
  }) => Promise<unknown>;
  onUpdate: (
    bikeId: string,
    patch: { name: string; model: string; category: BikeCategory; imageUrl?: string; notes?: string }
  ) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Full Suspension', url: BIKE_HERO_IMAGES.trail },
  { label: 'XC Hardtail', url: BIKE_HERO_IMAGES.xc },
  { label: 'Transmissão', url: BIKE_HERO_IMAGES.drivetrain },
];

export function BikeFormModal({
  open,
  initialBike,
  onClose,
  onCreate,
  onUpdate,
}: BikeFormModalProps) {
  const [name, setName] = useState('');
  const [model, setModel] = useState('');
  const [category, setCategory] = useState<BikeCategory>('MTB Trail');
  const [odometerKm, setOdometerKm] = useState('0');
  const [imageUrl, setImageUrl] = useState(BIKE_HERO_IMAGES.trail);
  const [notes, setNotes] = useState('');
  const [applyTemplate, setApplyTemplate] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialBike) {
      setName(initialBike.name);
      setModel(initialBike.model);
      setCategory(initialBike.category);
      setOdometerKm(String(initialBike.odometerKm));
      setImageUrl(initialBike.imageUrl || BIKE_HERO_IMAGES.trail);
      setNotes(initialBike.notes || '');
      setApplyTemplate(false);
    } else {
      setName('');
      setModel('');
      setCategory('MTB Trail');
      setOdometerKm('0');
      setImageUrl(BIKE_HERO_IMAGES.trail);
      setNotes('');
      setApplyTemplate(true);
    }
  }, [open, initialBike]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      if (initialBike) {
        await onUpdate(initialBike.id, {
          name: name.trim(),
          model: model.trim(),
          category,
          imageUrl,
          notes: notes.trim(),
        });
      } else {
        await onCreate({
          name: name.trim(),
          model: model.trim(),
          category,
          odometerKm: Math.max(0, Number(odometerKm) || 0),
          imageUrl,
          notes: notes.trim(),
          applyTemplate,
        });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={initialBike ? 'Editar Bicicleta' : 'Cadastrar Nova Bicicleta'}
      subtitle={
        initialBike
          ? 'Atualize os detalhes da bike na sua garagem'
          : `Inclui opção de preencher automaticamente os ${DEFAULT_MTB_COMPONENT_TEMPLATE.length} componentes padrão MTB`
      }
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="bike-name" className={labelCls}>
            Apelido da bicicleta
          </label>
          <input
            id="bike-name"
            type="text"
            required
            maxLength={80}
            placeholder="Ex: Minha MTB, Bike Secundária..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bike-model" className={labelCls}>
              Marca / Modelo
            </label>
            <input
              id="bike-model"
              type="text"
              maxLength={100}
              placeholder="Ex: Specialized Epic Evo"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="bike-category" className={labelCls}>
              Modalidade
            </label>
            <select
              id="bike-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as BikeCategory)}
              className={inputCls}
            >
              {BIKE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!initialBike && (
          <div>
            <label htmlFor="bike-odo" className={labelCls}>
              Odômetro inicial (km)
            </label>
            <input
              id="bike-odo"
              type="number"
              min="0"
              step="0.1"
              value={odometerKm}
              onChange={(e) => setOdometerKm(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        )}

        <div>
          <span className={labelCls}>Foto de destaque</span>
          <div className="grid grid-cols-3 gap-2.5">
            {IMAGE_PRESETS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => setImageUrl(preset.url)}
                className={`relative rounded-lg overflow-hidden border h-16 cursor-pointer transition-colors ${
                  imageUrl === preset.url
                    ? 'border-[#e58f24] ring-1 ring-[#e58f24]'
                    : 'border-[#273242] opacity-75 hover:opacity-100'
                }`}
              >
                <img
                  src={preset.url}
                  alt={preset.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/70 text-[10px] font-medium text-[#eef2f6] py-0.5 truncate px-1">
                  {preset.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="bike-notes" className={labelCls}>
            Setup / Notas (opcional)
          </label>
          <input
            id="bike-notes"
            type="text"
            maxLength={400}
            placeholder="Ex: Suspensão 120mm · Transmissão 1x12 · Tubeless"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputCls}
          />
        </div>

        {!initialBike && (
          <label className="flex items-start gap-2.5 text-xs text-[#c9d3e0] cursor-pointer select-none rounded-lg bg-[#0b0e13] border border-[#222c3a] p-3">
            <input
              type="checkbox"
              checked={applyTemplate}
              onChange={(e) => setApplyTemplate(e.target.checked)}
              className="rounded border-[#334155] accent-[#e58f24] w-4 h-4 mt-0.5 shrink-0"
            />
            <span>
              <strong className="text-[#f1f5f9] block">
                Pré-configurar Template Padrão MTB ({DEFAULT_MTB_COMPONENT_TEMPLATE.length} itens)
              </strong>
              Lubrificação (150 km), retentores (500 km), revisão 50h (900 km), pastilhas, corrente,
              pneus, sangria, rolamentos e cassete/coroa.
            </span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#b3c0d1] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] disabled:opacity-60 text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Salvando...' : initialBike ? 'Salvar bike' : 'Cadastrar bicicleta'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ────────────────────── 4. Manual Activity Modal ────────────────────── */

interface ManualActivityModalProps {
  open: boolean;
  bike: Bike | null;
  onClose: () => void;
  onSubmit: (data: {
    bikeId: string;
    title: string;
    activityDate: string;
    distanceKm: number;
    movingTimeMinutes: number;
    elevationGainM: number;
  }) => Promise<unknown>;
}

export function ManualActivityModal({
  open,
  bike,
  onClose,
  onSubmit,
}: ManualActivityModalProps) {
  const [title, setTitle] = useState('Pedal sem GPS');
  const [activityDate, setActivityDate] = useState(getTodayIsoDate());
  const [distanceKm, setDistanceKm] = useState('');
  const [minutes, setMinutes] = useState('90');
  const [elevation, setElevation] = useState('450');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle('Pedal sem GPS');
      setActivityDate(getTodayIsoDate());
      setDistanceKm('');
      setMinutes('90');
      setElevation('0');
    }
  }, [open]);

  if (!bike) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const dist = Number.parseFloat(distanceKm.replace(',', '.'));
    if (!Number.isFinite(dist) || dist <= 0) return;
    setSubmitting(true);
    try {
      await onSubmit({
        bikeId: bike.id,
        title: title.trim() || 'Pedal sem GPS',
        activityDate,
        distanceKm: dist,
        movingTimeMinutes: Math.max(0, Number(minutes) || 0),
        elevationGainM: Math.max(0, Number(elevation) || 0),
      });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Inserção Manual de Km"
      subtitle={`A distância será somada automaticamente aos componentes ativos de ${bike.name}`}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <label htmlFor="manual-title" className={labelCls}>
            Título / Percurso
          </label>
          <input
            id="manual-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="manual-date" className={labelCls}>
              Data do pedal
            </label>
            <input
              id="manual-date"
              type="date"
              required
              value={activityDate}
              onChange={(e) => setActivityDate(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="manual-dist" className={labelCls}>
              Distância (km)
            </label>
            <input
              id="manual-dist"
              type="number"
              min="0.1"
              step="0.1"
              required
              placeholder="Ex: 32.5"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="manual-time" className={labelCls}>
              Tempo em movimento (min)
            </label>
            <input
              id="manual-time"
              type="number"
              min="0"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="manual-elev" className={labelCls}>
              Ganho de elevação (m)
            </label>
            <input
              id="manual-elev"
              type="number"
              min="0"
              value={elevation}
              onChange={(e) => setElevation(e.target.value)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-[#b3c0d1] hover:text-[#eef2f6] hover:bg-[#1e2633] transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-[#e58f24] hover:bg-[#f09e38] disabled:opacity-60 text-[#0b0e13] text-xs font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Somando km...' : 'Registrar pedal'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ────────────────────── 5. Quick Import Modal ────────────────────── */

interface ImportModalProps {
  open: boolean;
  bike: Bike | null;
  onClose: () => void;
  onImportFiles: (files: File[]) => Promise<ImportResult[]>;
  onOpenManualKm: () => void;
}

export function ImportModal({
  open,
  bike,
  onClose,
  onImportFiles,
  onOpenManualKm,
}: ImportModalProps) {
  if (!bike) return null;
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="Importar Atividades (.FIT / .GPX)"
      subtitle={`Processamento local no navegador com bloqueio de duplicidade · ${bike.name}`}
      maxWidth="max-w-xl"
    >
      <TelemetryDropzone
        bikeName={bike.name}
        onImportFiles={onImportFiles}
        onOpenManualKm={() => {
          onClose();
          onOpenManualKm();
        }}
        compact
      />
    </ModalShell>
  );
}
