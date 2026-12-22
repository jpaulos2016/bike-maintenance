import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import {
  DEFAULT_MTB_COMPONENT_TEMPLATE,
  createDefaultImageForCategory,
  createLocalId,
} from '../constants/mtbTemplate.ts';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testFirestoreConnection,
} from '../lib/firebase.ts';
import {
  getTodayIsoDate,
  sanitizeText,
} from '../lib/formatters.ts';
import {
  loadActiveBikeId,
  loadLocalWorkshopState,
  saveActiveBikeId,
  saveLocalWorkshopState,
} from '../lib/storage.ts';
import { parseTelemetryFile } from '../lib/telemetryParser.ts';
import type {
  ActivityLog,
  Bike,
  BikeCategory,
  ComponentCategory,
  ComponentItem,
  ImportResult,
  MaintenanceHistoryEntry,
  ServiceType,
} from '../types.ts';

export interface CreateBikeInput {
  name: string;
  model: string;
  category: BikeCategory;
  odometerKm: number;
  imageUrl?: string;
  notes?: string;
  applyTemplate: boolean;
}

export interface SaveComponentInput {
  id?: string;
  bikeId: string;
  name: string;
  category: ComponentCategory;
  intervalKm: number;
  currentKm: number;
  active: boolean;
  notes?: string;
}

export interface ResetComponentInput {
  component: ComponentItem;
  serviceType: ServiceType;
  serviceDate: string;
  notes: string;
  costBrl?: number;
}

export interface ManualActivityInput {
  bikeId: string;
  title: string;
  activityDate: string;
  distanceKm: number;
  movingTimeMinutes: number;
  elevationGainM: number;
}

function makeFirestoreId(prefix: string): string {
  return doc(collection(db, prefix)).id;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      (result as Record<string, unknown>)[key] = value;
    }
  }
  return result;
}

export function useWorkshopData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cloudMode, setCloudMode] = useState(false);

  const [bikes, setBikes] = useState<Bike[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [history, setHistory] = useState<MaintenanceHistoryEntry[]>([]);
  const [activeBikeId, setActiveBikeIdState] = useState<string>('');
  const localLoadedRef = useRef(false);

  const setActiveBikeId = useCallback((id: string) => {
    setActiveBikeIdState(id);
    saveActiveBikeId(id);
  }, []);

  // Keep local state mirrored whenever in local mode
  const persistLocal = useCallback(
    (
      nextBikes: Bike[],
      nextComponents: ComponentItem[],
      nextActivities: ActivityLog[],
      nextHistory: MaintenanceHistoryEntry[]
    ) => {
      saveLocalWorkshopState({
        bikes: nextBikes,
        components: nextComponents,
        activities: nextActivities,
        history: nextHistory,
      });
    },
    []
  );

  // Initial Firestore connectivity probe + Auth subscription
  useEffect(() => {
    void testFirestoreConnection();

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setErrorMsg(null);
      if (!currentUser) {
        setCloudMode(false);
        const local = loadLocalWorkshopState();
        setBikes(local.bikes);
        setComponents(local.components);
        setActivities(local.activities);
        setHistory(local.history);
        const savedId = loadActiveBikeId();
        const validId =
          local.bikes.find((b) => b.id === savedId)?.id ?? local.bikes[0]?.id ?? '';
        setActiveBikeIdState(validId);
        localLoadedRef.current = true;
        setLoadingData(false);
        setAuthReady(true);
      } else {
        setCloudMode(true);
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const ensureUserProfile = useCallback(async (currentUser: User) => {
    const userRef = doc(db, 'users', currentUser.uid);
    try {
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(
          userRef,
          stripUndefined({
            uid: currentUser.uid,
            displayName: sanitizeText(currentUser.displayName || 'Ciclista', 100),
            email: currentUser.email ? sanitizeText(currentUser.email, 200) : undefined,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
    }
  }, []);

  const loadCloudData = useCallback(async (uid: string) => {
    setLoadingData(true);
    setErrorMsg(null);
    try {
      const [bikesSnap, compSnap, actSnap, histSnap] = await Promise.all([
        getDocs(query(collection(db, 'bikes'), where('ownerId', '==', uid), limit(50))),
        getDocs(query(collection(db, 'components'), where('ownerId', '==', uid), limit(250))),
        getDocs(query(collection(db, 'activities_log'), where('ownerId', '==', uid), limit(250))),
        getDocs(
          query(collection(db, 'maintenance_history'), where('ownerId', '==', uid), limit(250))
        ),
      ]);

      const nextBikes: Bike[] = bikesSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          name: String(data.name ?? ''),
          model: String(data.model ?? ''),
          category: (data.category ?? 'MTB Trail') as BikeCategory,
          odometerKm: Number(data.odometerKm ?? 0),
          totalElevationM: Number(data.totalElevationM ?? 0),
          imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
        };
      });

      const nextComponents: ComponentItem[] = compSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          bikeId: String(data.bikeId ?? ''),
          name: String(data.name ?? ''),
          category: (data.category ?? 'Transmissão') as ComponentCategory,
          currentKm: Number(data.currentKm ?? 0),
          intervalKm: Number(data.intervalKm ?? 1000),
          active: Boolean(data.active ?? true),
          lastServiceDate:
            typeof data.lastServiceDate === 'string' ? data.lastServiceDate : undefined,
          lastServiceOdometerKm:
            typeof data.lastServiceOdometerKm === 'number'
              ? data.lastServiceOdometerKm
              : undefined,
          notes: typeof data.notes === 'string' ? data.notes : undefined,
        };
      });

      const nextActivities: ActivityLog[] = actSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            bikeId: String(data.bikeId ?? ''),
            source: (data.source ?? 'manual') as 'fit' | 'gpx' | 'manual',
            title: String(data.title ?? ''),
            fileName: String(data.fileName ?? ''),
            fingerprint: String(data.fingerprint ?? ''),
            activityDate: String(data.activityDate ?? ''),
            distanceKm: Number(data.distanceKm ?? 0),
            movingTimeSec: Number(data.movingTimeSec ?? 0),
            elevationGainM: Number(data.elevationGainM ?? 0),
          };
        })
        .sort((a, b) => b.activityDate.localeCompare(a.activityDate));

      const nextHistory: MaintenanceHistoryEntry[] = histSnap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            bikeId: String(data.bikeId ?? ''),
            componentId: String(data.componentId ?? ''),
            componentName: String(data.componentName ?? ''),
            componentCategory: (data.componentCategory ?? 'Outro') as ComponentCategory,
            serviceType: (data.serviceType ?? 'Limpeza/Ajuste') as ServiceType,
            serviceDate: String(data.serviceDate ?? ''),
            odometerKm: Number(data.odometerKm ?? 0),
            previousKm: Number(data.previousKm ?? 0),
            notes: String(data.notes ?? ''),
            costBrl: typeof data.costBrl === 'number' ? data.costBrl : undefined,
          };
        })
        .sort((a, b) => b.serviceDate.localeCompare(a.serviceDate));

      setBikes(nextBikes);
      setComponents(nextComponents);
      setActivities(nextActivities);
      setHistory(nextHistory);

      const savedId = loadActiveBikeId();
      const validId =
        nextBikes.find((b) => b.id === savedId)?.id ?? nextBikes[0]?.id ?? '';
      setActiveBikeIdState(validId);
    } catch (err) {
      setErrorMsg('Não foi possível sincronizar seus dados na nuvem. Tente novamente.');
      handleFirestoreError(err, OperationType.LIST, 'bikes');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    (async () => {
      try {
        await ensureUserProfile(user);
        if (active) await loadCloudData(user.uid);
      } catch {
        if (active) setLoadingData(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [authReady, user, ensureUserProfile, loadCloudData]);

  const signInWithGoogle = useCallback(async () => {
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') return;
      setErrorMsg('Não foi possível iniciar sessão com Google.');
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await signOut(auth);
    } catch {
      setErrorMsg('Erro ao encerrar a sessão.');
    }
  }, []);

  const syncLocalToCloud = useCallback(async () => {
    if (!user) return;
    const local = loadLocalWorkshopState();
    if (local.bikes.length === 0) return;

    setSyncing(true);
    setErrorMsg(null);
    try {
      for (const localBike of local.bikes) {
        const newBikeId = makeFirestoreId('bikes');
        const bikeRef = doc(db, 'bikes', newBikeId);
        await setDoc(
          bikeRef,
          stripUndefined({
            ownerId: user.uid,
            name: sanitizeText(localBike.name, 80),
            model: sanitizeText(localBike.model, 100),
            category: localBike.category,
            odometerKm: Math.max(0, Number(localBike.odometerKm.toFixed(2))),
            totalElevationM: Math.max(0, Math.round(localBike.totalElevationM)),
            imageUrl: localBike.imageUrl ? sanitizeText(localBike.imageUrl, 300) : undefined,
            notes: localBike.notes ? sanitizeText(localBike.notes, 400) : undefined,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );

        const batch = writeBatch(db);
        const compIdMap = new Map<string, string>();
        const relatedComps = local.components.filter((c) => c.bikeId === localBike.id);
        for (const comp of relatedComps) {
          const newCompId = makeFirestoreId('components');
          compIdMap.set(comp.id, newCompId);
          batch.set(
            doc(db, 'components', newCompId),
            stripUndefined({
              ownerId: user.uid,
              bikeId: newBikeId,
              name: sanitizeText(comp.name, 100),
              category: comp.category,
              currentKm: Math.max(0, Number(comp.currentKm.toFixed(2))),
              intervalKm: Math.max(1, Number(comp.intervalKm)),
              active: Boolean(comp.active),
              lastServiceDate: comp.lastServiceDate
                ? sanitizeText(comp.lastServiceDate, 40)
                : undefined,
              lastServiceOdometerKm:
                typeof comp.lastServiceOdometerKm === 'number'
                  ? Math.max(0, Number(comp.lastServiceOdometerKm.toFixed(2)))
                  : undefined,
              notes: comp.notes ? sanitizeText(comp.notes, 300) : undefined,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );
        }

        const relatedActs = local.activities.filter((a) => a.bikeId === localBike.id);
        for (const act of relatedActs) {
          const newActId = makeFirestoreId('activities_log');
          batch.set(doc(db, 'activities_log', newActId), {
            ownerId: user.uid,
            bikeId: newBikeId,
            source: act.source,
            title: sanitizeText(act.title, 120),
            fileName: sanitizeText(act.fileName, 180),
            fingerprint: sanitizeText(act.fingerprint, 180),
            activityDate: sanitizeText(act.activityDate, 40),
            distanceKm: Math.max(0.01, Number(act.distanceKm.toFixed(2))),
            movingTimeSec: Math.max(0, Math.round(act.movingTimeSec)),
            elevationGainM: Math.max(0, Math.round(act.elevationGainM)),
            createdAt: serverTimestamp(),
          });
        }

        const relatedHist = local.history.filter((h) => h.bikeId === localBike.id);
        for (const entry of relatedHist) {
          const newHistId = makeFirestoreId('maintenance_history');
          const mappedCompId = compIdMap.get(entry.componentId) || makeFirestoreId('components');
          batch.set(
            doc(db, 'maintenance_history', newHistId),
            stripUndefined({
              ownerId: user.uid,
              bikeId: newBikeId,
              componentId: mappedCompId,
              componentName: sanitizeText(entry.componentName, 100),
              componentCategory: entry.componentCategory,
              serviceType: entry.serviceType,
              serviceDate: sanitizeText(entry.serviceDate, 40),
              odometerKm: Math.max(0, Number(entry.odometerKm.toFixed(2))),
              previousKm: Math.max(0, Number(entry.previousKm.toFixed(2))),
              notes: sanitizeText(entry.notes || '', 400),
              costBrl:
                typeof entry.costBrl === 'number' && entry.costBrl >= 0
                  ? Number(entry.costBrl.toFixed(2))
                  : undefined,
              createdAt: serverTimestamp(),
            })
          );
        }

        await batch.commit();
      }
      await loadCloudData(user.uid);
    } catch (err) {
      setErrorMsg('Falha ao enviar dados locais para a nuvem.');
      handleFirestoreError(err, OperationType.WRITE, 'bikes');
    } finally {
      setSyncing(false);
    }
  }, [user, loadCloudData]);

  const createBike = useCallback(
    async (input: CreateBikeInput): Promise<Bike> => {
      const name = sanitizeText(input.name, 80);
      const model = sanitizeText(input.model, 100);
      const odometerKm = Math.max(0, Number(input.odometerKm.toFixed(2)));
      const imageUrl = input.imageUrl || createDefaultImageForCategory(input.category);
      const notes = input.notes ? sanitizeText(input.notes, 400) : '';
      const today = getTodayIsoDate();

      if (cloudMode && user) {
        try {
          const bikeId = makeFirestoreId('bikes');
          const bikeRef = doc(db, 'bikes', bikeId);
          await setDoc(
            bikeRef,
            stripUndefined({
              ownerId: user.uid,
              name,
              model,
              category: input.category,
              odometerKm,
              totalElevationM: 0,
              imageUrl: sanitizeText(imageUrl, 300),
              notes: notes || undefined,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            })
          );

          const newBike: Bike = {
            id: bikeId,
            ownerId: user.uid,
            name,
            model,
            category: input.category,
            odometerKm,
            totalElevationM: 0,
            imageUrl,
            notes,
          };

          const createdComps: ComponentItem[] = [];
          if (input.applyTemplate) {
            const batch = writeBatch(db);
            for (const tpl of DEFAULT_MTB_COMPONENT_TEMPLATE) {
              const compId = makeFirestoreId('components');
              batch.set(
                doc(db, 'components', compId),
                stripUndefined({
                  ownerId: user.uid,
                  bikeId,
                  name: tpl.name,
                  category: tpl.category,
                  currentKm: 0,
                  intervalKm: tpl.intervalKm,
                  active: true,
                  lastServiceDate: today,
                  lastServiceOdometerKm: odometerKm,
                  notes: '',
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                })
              );
              createdComps.push({
                id: compId,
                ownerId: user.uid,
                bikeId,
                name: tpl.name,
                category: tpl.category,
                currentKm: 0,
                intervalKm: tpl.intervalKm,
                active: true,
                lastServiceDate: today,
                lastServiceOdometerKm: odometerKm,
                notes: '',
              });
            }
            await batch.commit();
          }

          setBikes((prev) => [...prev, newBike]);
          if (createdComps.length > 0) {
            setComponents((prev) => [...prev, ...createdComps]);
          }
          setActiveBikeId(bikeId);
          return newBike;
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, 'bikes');
        }
      }

      // Local mode
      const bikeId = createLocalId('bike');
      const newBike: Bike = {
        id: bikeId,
        ownerId: 'local',
        name,
        model,
        category: input.category,
        odometerKm,
        totalElevationM: 0,
        imageUrl,
        notes,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const createdComps: ComponentItem[] = input.applyTemplate
        ? DEFAULT_MTB_COMPONENT_TEMPLATE.map((tpl) => ({
            id: createLocalId('comp'),
            ownerId: 'local',
            bikeId,
            name: tpl.name,
            category: tpl.category,
            currentKm: 0,
            intervalKm: tpl.intervalKm,
            active: true,
            lastServiceDate: today,
            lastServiceOdometerKm: odometerKm,
            notes: '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }))
        : [];

      const nextBikes = [...bikes, newBike];
      const nextComps = [...components, ...createdComps];
      setBikes(nextBikes);
      setComponents(nextComps);
      setActiveBikeId(bikeId);
      persistLocal(nextBikes, nextComps, activities, history);
      return newBike;
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal, setActiveBikeId]
  );

  const updateBike = useCallback(
    async (
      bikeId: string,
      patch: { name: string; model: string; category: BikeCategory; imageUrl?: string; notes?: string }
    ) => {
      const cleanName = sanitizeText(patch.name, 80);
      const cleanModel = sanitizeText(patch.model, 100);
      const cleanNotes = sanitizeText(patch.notes || '', 400);
      const cleanImage = patch.imageUrl ? sanitizeText(patch.imageUrl, 300) : undefined;

      if (cloudMode && user) {
        try {
          await updateDoc(
            doc(db, 'bikes', bikeId),
            stripUndefined({
              name: cleanName,
              model: cleanModel,
              category: patch.category,
              imageUrl: cleanImage,
              notes: cleanNotes,
              updatedAt: serverTimestamp(),
            })
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `bikes/${bikeId}`);
        }
      }

      const nextBikes = bikes.map((b) =>
        b.id === bikeId
          ? {
              ...b,
              name: cleanName,
              model: cleanModel,
              category: patch.category,
              imageUrl: cleanImage ?? b.imageUrl,
              notes: cleanNotes,
            }
          : b
      );
      setBikes(nextBikes);
      if (!cloudMode) persistLocal(nextBikes, components, activities, history);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const deleteBike = useCallback(
    async (bikeId: string) => {
      if (cloudMode && user) {
        try {
          const batch = writeBatch(db);
          components.filter((c) => c.bikeId === bikeId).forEach((c) => {
            batch.delete(doc(db, 'components', c.id));
          });
          activities.filter((a) => a.bikeId === bikeId).forEach((a) => {
            batch.delete(doc(db, 'activities_log', a.id));
          });
          history.filter((h) => h.bikeId === bikeId).forEach((h) => {
            batch.delete(doc(db, 'maintenance_history', h.id));
          });
          batch.delete(doc(db, 'bikes', bikeId));
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `bikes/${bikeId}`);
        }
      }

      const nextBikes = bikes.filter((b) => b.id !== bikeId);
      const nextComps = components.filter((c) => c.bikeId !== bikeId);
      const nextActs = activities.filter((a) => a.bikeId !== bikeId);
      const nextHist = history.filter((h) => h.bikeId !== bikeId);
      setBikes(nextBikes);
      setComponents(nextComps);
      setActivities(nextActs);
      setHistory(nextHist);
      if (activeBikeId === bikeId) {
        setActiveBikeId(nextBikes[0]?.id ?? '');
      }
      if (!cloudMode) persistLocal(nextBikes, nextComps, nextActs, nextHist);
    },
    [cloudMode, user, bikes, components, activities, history, activeBikeId, persistLocal, setActiveBikeId]
  );

  const saveComponent = useCallback(
    async (input: SaveComponentInput) => {
      const cleanName = sanitizeText(input.name, 100);
      const cleanNotes = sanitizeText(input.notes || '', 300);
      const intervalKm = Math.max(1, Math.min(100000, Number(input.intervalKm)));
      const currentKm = Math.max(0, Math.min(1000000, Number(input.currentKm)));
      const targetBike = bikes.find((b) => b.id === input.bikeId);

      if (input.id) {
        if (cloudMode && user) {
          try {
            await updateDoc(doc(db, 'components', input.id), {
              name: cleanName,
              category: input.category,
              currentKm: Number(currentKm.toFixed(2)),
              intervalKm: Number(intervalKm.toFixed(2)),
              active: input.active,
              notes: cleanNotes,
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `components/${input.id}`);
          }
        }
        const nextComps = components.map((c) =>
          c.id === input.id
            ? {
                ...c,
                name: cleanName,
                category: input.category,
                currentKm: Number(currentKm.toFixed(2)),
                intervalKm: Number(intervalKm.toFixed(2)),
                active: input.active,
                notes: cleanNotes,
              }
            : c
        );
        setComponents(nextComps);
        if (!cloudMode) persistLocal(bikes, nextComps, activities, history);
      } else {
        const compId = cloudMode && user ? makeFirestoreId('components') : createLocalId('comp');
        const today = getTodayIsoDate();
        if (cloudMode && user) {
          try {
            await setDoc(doc(db, 'components', compId), {
              ownerId: user.uid,
              bikeId: input.bikeId,
              name: cleanName,
              category: input.category,
              currentKm: Number(currentKm.toFixed(2)),
              intervalKm: Number(intervalKm.toFixed(2)),
              active: input.active,
              lastServiceDate: today,
              lastServiceOdometerKm: targetBike?.odometerKm ?? 0,
              notes: cleanNotes,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `components/${compId}`);
          }
        }
        const newComp: ComponentItem = {
          id: compId,
          ownerId: cloudMode && user ? user.uid : 'local',
          bikeId: input.bikeId,
          name: cleanName,
          category: input.category,
          currentKm: Number(currentKm.toFixed(2)),
          intervalKm: Number(intervalKm.toFixed(2)),
          active: input.active,
          lastServiceDate: today,
          lastServiceOdometerKm: targetBike?.odometerKm ?? 0,
          notes: cleanNotes,
        };
        const nextComps = [...components, newComp];
        setComponents(nextComps);
        if (!cloudMode) persistLocal(bikes, nextComps, activities, history);
      }
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const deleteComponent = useCallback(
    async (componentId: string) => {
      if (cloudMode && user) {
        try {
          await deleteDoc(doc(db, 'components', componentId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `components/${componentId}`);
        }
      }
      const nextComps = components.filter((c) => c.id !== componentId);
      setComponents(nextComps);
      if (!cloudMode) persistLocal(bikes, nextComps, activities, history);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const applyTemplateToBike = useCallback(
    async (bikeId: string) => {
      const targetBike = bikes.find((b) => b.id === bikeId);
      if (!targetBike) return;
      const existingNames = new Set(
        components.filter((c) => c.bikeId === bikeId).map((c) => c.name.toLowerCase())
      );
      const missing = DEFAULT_MTB_COMPONENT_TEMPLATE.filter(
        (tpl) => !existingNames.has(tpl.name.toLowerCase())
      );
      if (missing.length === 0) return;

      const today = getTodayIsoDate();
      const added: ComponentItem[] = [];

      if (cloudMode && user) {
        try {
          const batch = writeBatch(db);
          for (const tpl of missing) {
            const compId = makeFirestoreId('components');
            batch.set(doc(db, 'components', compId), {
              ownerId: user.uid,
              bikeId,
              name: tpl.name,
              category: tpl.category,
              currentKm: 0,
              intervalKm: tpl.intervalKm,
              active: true,
              lastServiceDate: today,
              lastServiceOdometerKm: targetBike.odometerKm,
              notes: '',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            added.push({
              id: compId,
              ownerId: user.uid,
              bikeId,
              name: tpl.name,
              category: tpl.category,
              currentKm: 0,
              intervalKm: tpl.intervalKm,
              active: true,
              lastServiceDate: today,
              lastServiceOdometerKm: targetBike.odometerKm,
              notes: '',
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'components');
        }
      } else {
        for (const tpl of missing) {
          added.push({
            id: createLocalId('comp'),
            ownerId: 'local',
            bikeId,
            name: tpl.name,
            category: tpl.category,
            currentKm: 0,
            intervalKm: tpl.intervalKm,
            active: true,
            lastServiceDate: today,
            lastServiceOdometerKm: targetBike.odometerKm,
            notes: '',
          });
        }
      }

      const nextComps = [...components, ...added];
      setComponents(nextComps);
      if (!cloudMode) persistLocal(bikes, nextComps, activities, history);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const resetComponentMaintenance = useCallback(
    async (input: ResetComponentInput) => {
      const { component, serviceType, serviceDate, notes, costBrl } = input;
      const bike = bikes.find((b) => b.id === component.bikeId);
      const bikeOdometer = bike?.odometerKm ?? 0;
      const previousKm = component.currentKm;
      const cleanNotes = sanitizeText(notes || '', 400);
      const cleanDate = sanitizeText(serviceDate || getTodayIsoDate(), 40);
      const cleanCost =
        typeof costBrl === 'number' && Number.isFinite(costBrl) && costBrl >= 0
          ? Number(costBrl.toFixed(2))
          : undefined;

      const entryId =
        cloudMode && user ? makeFirestoreId('maintenance_history') : createLocalId('hist');

      if (cloudMode && user) {
        try {
          const batch = writeBatch(db);
          batch.update(doc(db, 'components', component.id), {
            currentKm: 0,
            lastServiceDate: cleanDate,
            lastServiceOdometerKm: Number(bikeOdometer.toFixed(2)),
            updatedAt: serverTimestamp(),
          });
          batch.set(
            doc(db, 'maintenance_history', entryId),
            stripUndefined({
              ownerId: user.uid,
              bikeId: component.bikeId,
              componentId: component.id,
              componentName: sanitizeText(component.name, 100),
              componentCategory: component.category,
              serviceType,
              serviceDate: cleanDate,
              odometerKm: Number(bikeOdometer.toFixed(2)),
              previousKm: Number(previousKm.toFixed(2)),
              notes: cleanNotes,
              costBrl: cleanCost,
              createdAt: serverTimestamp(),
            })
          );
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'maintenance_history');
        }
      }

      const newEntry: MaintenanceHistoryEntry = {
        id: entryId,
        ownerId: cloudMode && user ? user.uid : 'local',
        bikeId: component.bikeId,
        componentId: component.id,
        componentName: component.name,
        componentCategory: component.category,
        serviceType,
        serviceDate: cleanDate,
        odometerKm: Number(bikeOdometer.toFixed(2)),
        previousKm: Number(previousKm.toFixed(2)),
        notes: cleanNotes,
        costBrl: cleanCost,
      };

      const nextComps = components.map((c) =>
        c.id === component.id
          ? {
              ...c,
              currentKm: 0,
              lastServiceDate: cleanDate,
              lastServiceOdometerKm: Number(bikeOdometer.toFixed(2)),
            }
          : c
      );
      const nextHist = [newEntry, ...history].sort((a, b) =>
        b.serviceDate.localeCompare(a.serviceDate)
      );

      setComponents(nextComps);
      setHistory(nextHist);
      if (!cloudMode) persistLocal(bikes, nextComps, activities, nextHist);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const deleteHistoryEntry = useCallback(
    async (entryId: string) => {
      if (cloudMode && user) {
        try {
          await deleteDoc(doc(db, 'maintenance_history', entryId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `maintenance_history/${entryId}`);
        }
      }
      const nextHist = history.filter((h) => h.id !== entryId);
      setHistory(nextHist);
      if (!cloudMode) persistLocal(bikes, components, activities, nextHist);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const registerActivityInternal = useCallback(
    async (
      bikeId: string,
      payload: Omit<ActivityLog, 'id' | 'ownerId' | 'bikeId'>,
      currentBikes: Bike[],
      currentComps: ComponentItem[],
      currentActs: ActivityLog[]
    ): Promise<{ activity: ActivityLog; bikes: Bike[]; components: ComponentItem[]; activities: ActivityLog[] }> => {
      const targetBike = currentBikes.find((b) => b.id === bikeId);
      if (!targetBike) throw new Error('Bicicleta não encontrada.');

      const dist = Number(payload.distanceKm.toFixed(2));
      const elev = Math.max(0, Math.round(payload.elevationGainM));
      const movingSec = Math.max(0, Math.round(payload.movingTimeSec));
      const newOdo = Number((targetBike.odometerKm + dist).toFixed(2));
      const newElev = Math.round(targetBike.totalElevationM + elev);

      const actId =
        cloudMode && user ? makeFirestoreId('activities_log') : createLocalId('act');

      const activeBikeComps = currentComps.filter((c) => c.bikeId === bikeId && c.active);

      if (cloudMode && user) {
        try {
          const batch = writeBatch(db);
          batch.set(doc(db, 'activities_log', actId), {
            ownerId: user.uid,
            bikeId,
            source: payload.source,
            title: sanitizeText(payload.title, 120),
            fileName: sanitizeText(payload.fileName, 180),
            fingerprint: sanitizeText(payload.fingerprint, 180),
            activityDate: sanitizeText(payload.activityDate, 40),
            distanceKm: dist,
            movingTimeSec: movingSec,
            elevationGainM: elev,
            createdAt: serverTimestamp(),
          });
          batch.update(doc(db, 'bikes', bikeId), {
            odometerKm: newOdo,
            totalElevationM: newElev,
            updatedAt: serverTimestamp(),
          });
          for (const comp of activeBikeComps) {
            batch.update(doc(db, 'components', comp.id), {
              currentKm: Number((comp.currentKm + dist).toFixed(2)),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'activities_log');
        }
      }

      const createdAct: ActivityLog = {
        id: actId,
        ownerId: cloudMode && user ? user.uid : 'local',
        bikeId,
        ...payload,
        distanceKm: dist,
        elevationGainM: elev,
        movingTimeSec: movingSec,
      };

      const nextBikes = currentBikes.map((b) =>
        b.id === bikeId ? { ...b, odometerKm: newOdo, totalElevationM: newElev } : b
      );
      const nextComps = currentComps.map((c) =>
        c.bikeId === bikeId && c.active
          ? { ...c, currentKm: Number((c.currentKm + dist).toFixed(2)) }
          : c
      );
      const nextActs = [createdAct, ...currentActs].sort((a, b) =>
        b.activityDate.localeCompare(a.activityDate)
      );

      return { activity: createdAct, bikes: nextBikes, components: nextComps, activities: nextActs };
    },
    [cloudMode, user]
  );

  const importTelemetryFiles = useCallback(
    async (bikeId: string, files: File[]): Promise<ImportResult[]> => {
      const results: ImportResult[] = [];
      let workBikes = bikes;
      let workComps = components;
      let workActs = activities;

      const existingFingerprints = new Set(
        activities.filter((a) => a.bikeId === bikeId).map((a) => a.fingerprint)
      );

      for (const file of files) {
        try {
          const parsed = await parseTelemetryFile(file);
          if (existingFingerprints.has(parsed.fingerprint)) {
            const existingMatch = workActs.find(
              (a) => a.bikeId === bikeId && a.fingerprint === parsed.fingerprint
            );
            results.push({
              status: 'duplicate',
              fileName: file.name,
              message: `Atividade duplicada ignorada (já registrada em ${existingMatch?.activityDate ?? 'data anterior'}).`,
            });
            continue;
          }

          const updated = await registerActivityInternal(
            bikeId,
            {
              source: parsed.source,
              title: parsed.title,
              fileName: parsed.fileName,
              fingerprint: parsed.fingerprint,
              activityDate: parsed.activityDate,
              distanceKm: parsed.distanceKm,
              movingTimeSec: parsed.movingTimeSec,
              elevationGainM: parsed.elevationGainM,
            },
            workBikes,
            workComps,
            workActs
          );

          workBikes = updated.bikes;
          workComps = updated.components;
          workActs = updated.activities;
          existingFingerprints.add(parsed.fingerprint);

          results.push({
            status: 'added',
            fileName: file.name,
            message: `+${parsed.distanceKm.toLocaleString('pt-BR')} km somados aos componentes ativos.`,
            activity: updated.activity,
          });
        } catch (err) {
          results.push({
            status: 'error',
            fileName: file.name,
            message: err instanceof Error ? err.message : 'Erro ao processar arquivo.',
          });
        }
      }

      setBikes(workBikes);
      setComponents(workComps);
      setActivities(workActs);
      if (!cloudMode) persistLocal(workBikes, workComps, workActs, history);

      return results;
    },
    [bikes, components, activities, history, cloudMode, persistLocal, registerActivityInternal]
  );

  const addManualActivity = useCallback(
    async (input: ManualActivityInput): Promise<ActivityLog> => {
      const dist = Number(Math.max(0.1, input.distanceKm).toFixed(2));
      const fingerprint = `manual_${Date.now()}_${Math.round(dist * 100)}`;
      const updated = await registerActivityInternal(
        input.bikeId,
        {
          source: 'manual',
          title: sanitizeText(input.title || 'Pedal sem GPS', 120),
          fileName: 'Inserção manual',
          fingerprint,
          activityDate: sanitizeText(input.activityDate || getTodayIsoDate(), 40),
          distanceKm: dist,
          movingTimeSec: Math.max(0, Math.round(input.movingTimeMinutes * 60)),
          elevationGainM: Math.max(0, Math.round(input.elevationGainM)),
        },
        bikes,
        components,
        activities
      );
      setBikes(updated.bikes);
      setComponents(updated.components);
      setActivities(updated.activities);
      if (!cloudMode) persistLocal(updated.bikes, updated.components, updated.activities, history);
      return updated.activity;
    },
    [bikes, components, activities, history, cloudMode, persistLocal, registerActivityInternal]
  );

  const deleteActivity = useCallback(
    async (activity: ActivityLog) => {
      const targetBike = bikes.find((b) => b.id === activity.bikeId);
      const nextOdo = targetBike
        ? Math.max(0, Number((targetBike.odometerKm - activity.distanceKm).toFixed(2)))
        : 0;
      const nextElev = targetBike
        ? Math.max(0, Math.round(targetBike.totalElevationM - activity.elevationGainM))
        : 0;

      const affectedComps = components.filter(
        (c) => c.bikeId === activity.bikeId && c.active
      );

      if (cloudMode && user) {
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'activities_log', activity.id));
          if (targetBike) {
            batch.update(doc(db, 'bikes', targetBike.id), {
              odometerKm: nextOdo,
              totalElevationM: nextElev,
              updatedAt: serverTimestamp(),
            });
          }
          for (const comp of affectedComps) {
            batch.update(doc(db, 'components', comp.id), {
              currentKm: Math.max(0, Number((comp.currentKm - activity.distanceKm).toFixed(2))),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `activities_log/${activity.id}`);
        }
      }

      const nextBikes = bikes.map((b) =>
        b.id === activity.bikeId ? { ...b, odometerKm: nextOdo, totalElevationM: nextElev } : b
      );
      const nextComps = components.map((c) =>
        c.bikeId === activity.bikeId && c.active
          ? { ...c, currentKm: Math.max(0, Number((c.currentKm - activity.distanceKm).toFixed(2))) }
          : c
      );
      const nextActs = activities.filter((a) => a.id !== activity.id);

      setBikes(nextBikes);
      setComponents(nextComps);
      setActivities(nextActs);
      if (!cloudMode) persistLocal(nextBikes, nextComps, nextActs, history);
    },
    [cloudMode, user, bikes, components, activities, history, persistLocal]
  );

  const activeBike = useMemo(
    () => bikes.find((b) => b.id === activeBikeId) ?? bikes[0] ?? null,
    [bikes, activeBikeId]
  );

  const activeComponents = useMemo(
    () => (activeBike ? components.filter((c) => c.bikeId === activeBike.id) : []),
    [components, activeBike]
  );

  const activeActivities = useMemo(
    () => (activeBike ? activities.filter((a) => a.bikeId === activeBike.id) : []),
    [activities, activeBike]
  );

  const activeHistory = useMemo(
    () => (activeBike ? history.filter((h) => h.bikeId === activeBike.id) : []),
    [history, activeBike]
  );

  return {
    user,
    authReady,
    cloudMode,
    loadingData,
    syncing,
    errorMsg,
    clearError: () => setErrorMsg(null),
    signInWithGoogle,
    logout,
    syncLocalToCloud,
    bikes,
    components,
    activities,
    history,
    activeBike,
    activeBikeId: activeBike?.id ?? '',
    setActiveBikeId,
    activeComponents,
    activeActivities,
    activeHistory,
    createBike,
    updateBike,
    deleteBike,
    saveComponent,
    deleteComponent,
    applyTemplateToBike,
    resetComponentMaintenance,
    deleteHistoryEntry,
    importTelemetryFiles,
    addManualActivity,
    deleteActivity,
  };
}
