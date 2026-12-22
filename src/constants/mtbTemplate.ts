import type {
  ActivityLog,
  Bike,
  BikeCategory,
  ComponentCategory,
  ComponentItem,
  MaintenanceHistoryEntry,
  WorkshopStoreState,
} from '../types.ts';

export const BIKE_HERO_IMAGES: Record<string, string> = {
  trail: '/src/assets/images/hero_mtb_workshop_1797979983921.jpg',
  xc: '/src/assets/images/bike_xc_hardtail_1797979983944.jpg',
  drivetrain: '/src/assets/images/mtb_drivetrain_macro_1797979983449.jpg',
};

export const BIKE_CATEGORIES: BikeCategory[] = [
  'MTB Trail',
  'MTB XC',
  'Enduro',
  'Gravel',
  'Speed',
];

export const COMPONENT_CATEGORIES: ComponentCategory[] = [
  'Transmissão',
  'Suspensão',
  'Freios',
  'Rodas/Pneus',
  'Rolamentos',
  'Outro',
];

export interface MtbTemplateItem {
  name: string;
  category: ComponentCategory;
  intervalKm: number;
}

export const DEFAULT_MTB_COMPONENT_TEMPLATE: MtbTemplateItem[] = [
  { name: 'Lubrificação de Corrente', category: 'Transmissão', intervalKm: 150 },
  {
    name: 'Limpeza e Lubrificação de Retentores (Suspensão)',
    category: 'Suspensão',
    intervalKm: 500,
  },
  { name: 'Revisão Básica de Suspensão (50h)', category: 'Suspensão', intervalKm: 900 },
  { name: 'Pastilhas de Freio (Dianteira)', category: 'Freios', intervalKm: 1200 },
  { name: 'Pastilhas de Freio (Traseira)', category: 'Freios', intervalKm: 1000 },
  { name: 'Desgaste/Troca de Corrente', category: 'Transmissão', intervalKm: 1800 },
  { name: 'Pneu Traseiro', category: 'Rodas/Pneus', intervalKm: 2500 },
  { name: 'Pneu Dianteiro', category: 'Rodas/Pneus', intervalKm: 3500 },
  { name: 'Sangria de Freios Hidráulicos', category: 'Freios', intervalKm: 2500 },
  {
    name: 'Revisão de Cubos, Movimento Central e Caixa de Direção',
    category: 'Rolamentos',
    intervalKm: 2500,
  },
  { name: 'Cassete e Coroa', category: 'Transmissão', intervalKm: 4500 },
];

export function createDefaultImageForCategory(category: BikeCategory): string {
  if (category === 'MTB XC') return BIKE_HERO_IMAGES.xc;
  if (category === 'Gravel' || category === 'Speed') return BIKE_HERO_IMAGES.drivetrain;
  return BIKE_HERO_IMAGES.trail;
}

export function createLocalId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function createStarterLocalState(): WorkshopStoreState {
  const ownerId = 'local';
  const bike1Id = 'bike_mtb_principal';
  const bike2Id = 'bike_xc_secundaria';

  const bikes: Bike[] = [
    {
      id: bike1Id,
      ownerId,
      name: 'Minha MTB Principal',
      model: 'Full Suspension 29" Carbon',
      category: 'MTB Trail',
      odometerKm: 1245.5,
      totalElevationM: 28640,
      imageUrl: BIKE_HERO_IMAGES.trail,
      notes: 'Suspensão 140/130mm · Transmissão 1x12 · Pneus tubeless 2.4"',
      createdAt: '2026-06-12T09:00:00Z',
      updatedAt: '2026-12-20T18:30:00Z',
    },
    {
      id: bike2Id,
      ownerId,
      name: 'Bike Secundária XC',
      model: 'Hardtail 29" Alumínio',
      category: 'MTB XC',
      odometerKm: 482.0,
      totalElevationM: 8920,
      imageUrl: BIKE_HERO_IMAGES.xc,
      notes: 'Treinos rápidos e estradões de cascalho',
      createdAt: '2026-08-05T10:00:00Z',
      updatedAt: '2026-12-15T14:20:00Z',
    },
  ];

  // Realistic staggered mileage so green/amber/red states are immediately useful
  const bike1WearMap: number[] = [
    168.5, // Lubrificação de Corrente (150) -> Vencida
    412.0, // Retentores (500) -> Atenção
    785.0, // Revisão 50h (900) -> Atenção
    645.5, // Pastilhas Dianteira (1200) -> Em dia
    1025.0, // Pastilhas Traseira (1000) -> Vencida
    1245.5, // Corrente (1800) -> Em dia
    1245.5, // Pneu Traseiro (2500) -> Em dia
    1245.5, // Pneu Dianteiro (3500) -> Em dia
    1245.5, // Sangria (2500) -> Em dia
    1245.5, // Cubos/MC/Caixa (2500) -> Em dia
    1245.5, // Cassete e Coroa (4500) -> Em dia
  ];

  const bike2WearMap: number[] = [
    92.0, 210.0, 482.0, 482.0, 482.0, 482.0, 482.0, 482.0, 482.0, 482.0, 482.0,
  ];

  const components: ComponentItem[] = [
    ...DEFAULT_MTB_COMPONENT_TEMPLATE.map((tpl, idx) => ({
      id: `comp_b1_${idx + 1}`,
      ownerId,
      bikeId: bike1Id,
      name: tpl.name,
      category: tpl.category,
      currentKm: bike1WearMap[idx] ?? 0,
      intervalKm: tpl.intervalKm,
      active: true,
      lastServiceDate: idx === 0 ? '2026-12-08' : idx === 1 ? '2026-11-02' : '2026-06-12',
      lastServiceOdometerKm: Math.max(0, Number((1245.5 - (bike1WearMap[idx] ?? 0)).toFixed(1))),
      notes: idx === 4 ? 'Resina instalada no último verão' : '',
      createdAt: '2026-06-12T09:00:00Z',
      updatedAt: '2026-12-20T18:30:00Z',
    })),
    ...DEFAULT_MTB_COMPONENT_TEMPLATE.map((tpl, idx) => ({
      id: `comp_b2_${idx + 1}`,
      ownerId,
      bikeId: bike2Id,
      name: tpl.name,
      category: tpl.category,
      currentKm: bike2WearMap[idx] ?? 0,
      intervalKm: tpl.intervalKm,
      active: true,
      lastServiceDate: idx === 0 ? '2026-12-10' : '2026-08-05',
      lastServiceOdometerKm: Math.max(0, Number((482.0 - (bike2WearMap[idx] ?? 0)).toFixed(1))),
      notes: '',
      createdAt: '2026-08-05T10:00:00Z',
      updatedAt: '2026-12-15T14:20:00Z',
    })),
  ];

  const activities: ActivityLog[] = [
    {
      id: 'act_demo_1',
      ownerId,
      bikeId: bike1Id,
      source: 'fit',
      title: 'Trilha do Mirante e Singletracks',
      fileName: '2026-12-20_mirante_mtb.fit',
      fingerprint: 'demo_fit_20261220_42800_9480',
      activityDate: '2026-12-20',
      distanceKm: 42.8,
      movingTimeSec: 9480,
      elevationGainM: 1120,
      createdAt: '2026-12-20T18:30:00Z',
    },
    {
      id: 'act_demo_2',
      ownerId,
      bikeId: bike1Id,
      source: 'gpx',
      title: 'Subida da Serra Velha',
      fileName: 'serra_velha_trail.gpx',
      fingerprint: 'demo_gpx_20261214_58400_12900',
      activityDate: '2026-12-14',
      distanceKm: 58.4,
      movingTimeSec: 12900,
      elevationGainM: 1485,
      createdAt: '2026-12-14T16:15:00Z',
    },
    {
      id: 'act_demo_3',
      ownerId,
      bikeId: bike1Id,
      source: 'manual',
      title: 'Giro técnico sem GPS',
      fileName: 'Inserção manual',
      fingerprint: 'demo_manual_20261209_24500',
      activityDate: '2026-12-09',
      distanceKm: 24.5,
      movingTimeSec: 5400,
      elevationGainM: 490,
      createdAt: '2026-12-09T11:45:00Z',
    },
    {
      id: 'act_demo_4',
      ownerId,
      bikeId: bike2Id,
      source: 'gpx',
      title: 'Estradão do Vale Verde',
      fileName: 'vale_verde_xc.gpx',
      fingerprint: 'demo_gpx_20261215_36200_6120',
      activityDate: '2026-12-15',
      distanceKm: 36.2,
      movingTimeSec: 6120,
      elevationGainM: 580,
      createdAt: '2026-12-15T14:20:00Z',
    },
  ];

  const history: MaintenanceHistoryEntry[] = [
    {
      id: 'hist_demo_1',
      ownerId,
      bikeId: bike1Id,
      componentId: 'comp_b1_1',
      componentName: 'Lubrificação de Corrente',
      componentCategory: 'Transmissão',
      serviceType: 'Limpeza/Ajuste',
      serviceDate: '2026-12-08',
      odometerKm: 1077.0,
      previousKm: 156.4,
      notes: 'Limpeza com desengraxante biodegradável e cera seca.',
      costBrl: 0,
      createdAt: '2026-12-08T19:00:00Z',
    },
    {
      id: 'hist_demo_2',
      ownerId,
      bikeId: bike1Id,
      componentId: 'comp_b1_4',
      componentName: 'Pastilhas de Freio (Dianteira)',
      componentCategory: 'Freios',
      serviceType: 'Troca de Peça',
      serviceDate: '2026-10-18',
      odometerKm: 600.0,
      previousKm: 1185.0,
      notes: 'Troca por pastilha sinterizada com aleta de refrigeração.',
      costBrl: 145.0,
      createdAt: '2026-10-18T17:10:00Z',
    },
  ];

  return { bikes, components, activities, history };
}
