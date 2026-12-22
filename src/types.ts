export type BikeCategory = 'MTB Trail' | 'MTB XC' | 'Enduro' | 'Gravel' | 'Speed';

export type ComponentCategory =
  | 'Transmissão'
  | 'Suspensão'
  | 'Freios'
  | 'Rodas/Pneus'
  | 'Rolamentos'
  | 'Outro';

export type ServiceType = 'Limpeza/Ajuste' | 'Troca de Peça';

export type ActivitySource = 'fit' | 'gpx' | 'manual';

export type WearStatus = 'ok' | 'warning' | 'overdue';

export type AppView = 'dashboard' | 'activities' | 'history' | 'garage';

export interface Bike {
  id: string;
  ownerId: string;
  name: string;
  model: string;
  category: BikeCategory;
  odometerKm: number;
  totalElevationM: number;
  imageUrl?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ComponentItem {
  id: string;
  ownerId: string;
  bikeId: string;
  name: string;
  category: ComponentCategory;
  currentKm: number;
  intervalKm: number;
  active: boolean;
  lastServiceDate?: string;
  lastServiceOdometerKm?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivityLog {
  id: string;
  ownerId: string;
  bikeId: string;
  source: ActivitySource;
  title: string;
  fileName: string;
  fingerprint: string;
  activityDate: string; // ISO YYYY-MM-DD or full ISO
  distanceKm: number;
  movingTimeSec: number;
  elevationGainM: number;
  createdAt?: string;
}

export interface MaintenanceHistoryEntry {
  id: string;
  ownerId: string;
  bikeId: string;
  componentId: string;
  componentName: string;
  componentCategory: ComponentCategory;
  serviceType: ServiceType;
  serviceDate: string;
  odometerKm: number;
  previousKm: number;
  notes: string;
  costBrl?: number;
  createdAt?: string;
}

export interface ParsedTelemetryActivity {
  source: 'fit' | 'gpx';
  title: string;
  fileName: string;
  fingerprint: string;
  activityDate: string;
  distanceKm: number;
  movingTimeSec: number;
  elevationGainM: number;
}

export interface ImportResult {
  status: 'added' | 'duplicate' | 'error';
  fileName: string;
  message: string;
  activity?: ActivityLog;
}

export interface WorkshopStoreState {
  bikes: Bike[];
  components: ComponentItem[];
  activities: ActivityLog[];
  history: MaintenanceHistoryEntry[];
}
