import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSupabaseBootstrap, sendSupabaseRequest } from '../services/supabaseApi';
import {
  SEED_ACCOUNTS,
  SEED_CATEGORIES,
  SEED_CUSTOMERS,
  SEED_DISPATCHES,
  SEED_EMPLOYEES,
  SEED_ESTIMATES,
  SEED_ITEMS,
  SEED_MOVEMENTS,
  SEED_PROJECTS,
  SEED_TECHNICIANS,
} from '../data/seedData';
import {
  AccountRole,
  AccountStatus,
  CategoryConfig,
  CustomerRecord,
  CustomerSiteStatus,
  DispatchLineItem,
  DispatchRecord,
  EmployeeDepartment,
  EmployeeRecord,
  EmploymentStatus,
  EstimateLineItem,
  EstimateStatus,
  ExecutionMilestoneStage,
  InventoryItem,
  MaterialEstimateRecord,
  ProjectRecord,
  ProjectStatus,
  StockMovement,
  Technician,
  TechnicianAvailabilityStatus,
  ToastMessage,
  UnitOfMeasure,
  UserAccountRecord,
  WarehouseSettingItem,
} from '../types/inventory';

const STORAGE_KEY = 'heliostock_warehouse_v2';

const DEFAULT_UNITS: WarehouseSettingItem[] = [];

const DEFAULT_LOCATIONS: WarehouseSettingItem[] = [];

interface StoredWarehouseState {
  categories: CategoryConfig[];
  items: InventoryItem[];
  technicians: Technician[];
  movements: StockMovement[];
  dispatches: DispatchRecord[];
  customers: CustomerRecord[];
  projects: ProjectRecord[];
  estimates: MaterialEstimateRecord[];
  accounts: UserAccountRecord[];
  employees: EmployeeRecord[];
  unitsOfMeasure: WarehouseSettingItem[];
  warehouseLocations: WarehouseSettingItem[];
}

function loadInitialState(): StoredWarehouseState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredWarehouseState>;
      if (
        Array.isArray(parsed.categories) &&
        Array.isArray(parsed.items) &&
        Array.isArray(parsed.technicians) &&
        Array.isArray(parsed.movements) &&
        Array.isArray(parsed.dispatches)
      ) {
        return {
          categories: parsed.categories,
          items: parsed.items,
          technicians: parsed.technicians,
          movements: parsed.movements,
          dispatches: parsed.dispatches,
          customers: Array.isArray(parsed.customers) ? parsed.customers : SEED_CUSTOMERS,
          projects: Array.isArray(parsed.projects) ? parsed.projects : SEED_PROJECTS,
          estimates: Array.isArray(parsed.estimates) ? parsed.estimates : SEED_ESTIMATES,
          accounts: Array.isArray(parsed.accounts) ? parsed.accounts : SEED_ACCOUNTS,
          employees: Array.isArray(parsed.employees) ? parsed.employees : SEED_EMPLOYEES,
          unitsOfMeasure: Array.isArray(parsed.unitsOfMeasure) ? parsed.unitsOfMeasure : DEFAULT_UNITS,
          warehouseLocations: Array.isArray(parsed.warehouseLocations)
            ? parsed.warehouseLocations
            : DEFAULT_LOCATIONS,
        };
      }
    }
  } catch {
    // Fallback to seed data if storage is unavailable or corrupted
  }
  return {
    categories: SEED_CATEGORIES,
    items: SEED_ITEMS,
    technicians: SEED_TECHNICIANS,
    movements: SEED_MOVEMENTS,
    dispatches: SEED_DISPATCHES,
    customers: SEED_CUSTOMERS,
    projects: SEED_PROJECTS,
    estimates: SEED_ESTIMATES,
    accounts: SEED_ACCOUNTS,
    employees: SEED_EMPLOYEES,
    unitsOfMeasure: DEFAULT_UNITS,
    warehouseLocations: DEFAULT_LOCATIONS,
  };
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function useInventoryStore() {
  const [state, setState] = useState<StoredWarehouseState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const supabaseEnabledRef = useRef(false);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, title, description, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const syncSupabase = useCallback(
    (path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) => {
      if (!supabaseEnabledRef.current) return;
      void sendSupabaseRequest(path, method, body)
        .then((ok) => {
          if (!ok) {
            pushToast('Database sync failed', 'Changes were kept locally. Please retry.', 'error');
          }
        })
        .catch(() => {
          pushToast('Database sync failed', 'Could not reach the server.', 'error');
        });
    },
    [pushToast],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchSupabaseBootstrap()
      .then((res) => {
        if (cancelled || !res.configured) return;
        supabaseEnabledRef.current = true;
        setState((prev) => ({
          ...prev,
          categories: res.data.categories,
          unitsOfMeasure: res.data.unitsOfMeasure,
          warehouseLocations: res.data.warehouseLocations,
          items: res.data.items,
          movements: res.data.movements,
          technicians: res.data.technicians,
          customers: res.data.customers,
          projects: res.data.projects,
          dispatches: res.data.dispatches,
          accounts: res.data.accounts,
        }));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const detail =
            err instanceof Error && err.message
              ? err.message
              : 'Showing local warehouse data.';
          pushToast('Could not load Supabase data', detail, 'warning');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pushToast]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addItem = useCallback(
    (payload: {
      name: string;
      sku?: string;
      categoryId: string;
      brandSpecs: string;
      unit: UnitOfMeasure;
      locationId?: string;
      currentStock: number;
      reorderThreshold: number;
    }) => {
      const now = new Date().toISOString();
      const cat = state.categories.find((c) => c.id === payload.categoryId);
      const catLower = (cat?.name ?? '').toLowerCase();
      const prefix = catLower.includes('panel')
        ? 'SP'
        : catLower.includes('inverter')
          ? 'IN'
          : catLower.includes('batter')
            ? 'BA'
            : catLower.includes('mount') || catLower.includes('rack')
              ? 'MR'
              : catLower.includes('cable') || catLower.includes('breaker')
                ? 'CB'
                : (cat?.name ?? 'SL')
                    .replace(/[^A-Za-z]/g, '')
                    .toUpperCase()
                    .slice(0, 2) || 'SL';

      const existingSkus = new Set(state.items.map((i) => i.sku.toUpperCase()));
      let nextNum = 1;
      for (const item of state.items) {
        const match = item.sku.toUpperCase().match(new RegExp(`^${prefix}-(\\d+)$`));
        if (match) {
          nextNum = Math.max(nextNum, Number(match[1]) + 1);
        }
      }
      let autoSku = `${prefix}-${String(nextNum).padStart(3, '0')}`;
      while (existingSkus.has(autoSku)) {
        nextNum += 1;
        autoSku = `${prefix}-${String(nextNum).padStart(3, '0')}`;
      }

      const newItem: InventoryItem = {
        id: generateId('item'),
        name: payload.name.trim(),
        sku: autoSku,
        categoryId: payload.categoryId,
        brandSpecs: payload.brandSpecs.trim(),
        unit: payload.unit,
        locationId: payload.locationId || undefined,
        currentStock: Math.max(0, Math.floor(payload.currentStock)),
        reorderThreshold: Math.max(0, Math.floor(payload.reorderThreshold)),
        updatedAt: now,
      };

      const newMovement: StockMovement | null =
        newItem.currentStock > 0
          ? {
              id: generateId('mov'),
              type: 'Stock In',
              itemId: newItem.id,
              itemName: newItem.name,
              sku: newItem.sku,
              quantity: newItem.currentStock,
              unit: newItem.unit,
              timestamp: now,
              referenceNote: 'Initial warehouse catalog entry',
            }
          : null;

      setState((prev) => ({
        ...prev,
        items: [newItem, ...prev.items],
        movements: newMovement ? [newMovement, ...prev.movements] : prev.movements,
      }));

      syncSupabase('/items', 'POST', newItem);
      if (newMovement) {
        syncSupabase('/movements', 'POST', newMovement);
      }

      pushToast('Product added to catalog', `${newItem.name} (${newItem.sku})`);
      return newItem;
    },
    [state.categories, state.items, pushToast, syncSupabase],
  );

  const updateItem = useCallback(
    (
      id: string,
      payload: {
        name: string;
        sku?: string;
        categoryId: string;
        brandSpecs: string;
        unit: UnitOfMeasure;
        locationId?: string;
        currentStock: number;
        reorderThreshold: number;
      },
    ) => {
      const now = new Date().toISOString();
      const updatedName = payload.name.trim();
      const existing = state.items.find((i) => i.id === id);
      if (!existing) return;

      const nextQty = Math.max(0, Math.floor(payload.currentStock));
      const delta = nextQty - existing.currentStock;
      const updatedItem: InventoryItem = {
        ...existing,
        name: updatedName,
        sku: existing.sku,
        categoryId: payload.categoryId,
        brandSpecs: payload.brandSpecs.trim(),
        unit: payload.unit,
        locationId: payload.locationId || undefined,
        currentStock: nextQty,
        reorderThreshold: Math.max(0, Math.floor(payload.reorderThreshold)),
        updatedAt: now,
      };
      const deltaMovement: StockMovement | null =
        delta !== 0
          ? {
              id: generateId('mov'),
              type: delta > 0 ? 'Stock In' : 'Stock Out',
              itemId: updatedItem.id,
              itemName: updatedItem.name,
              sku: updatedItem.sku,
              quantity: Math.abs(delta),
              unit: updatedItem.unit,
              timestamp: now,
              referenceNote: 'Manual stock count adjustment via catalog edit',
            }
          : null;

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) => (item.id === id ? updatedItem : item)),
        movements: deltaMovement ? [deltaMovement, ...prev.movements] : prev.movements,
      }));

      syncSupabase(`/items/${encodeURIComponent(id)}`, 'PATCH', {
        name: updatedItem.name,
        categoryId: updatedItem.categoryId,
        brandSpecs: updatedItem.brandSpecs,
        unit: updatedItem.unit,
        locationId: updatedItem.locationId ?? null,
        currentStock: updatedItem.currentStock,
        reorderThreshold: updatedItem.reorderThreshold,
      });
      if (deltaMovement) {
        syncSupabase('/movements', 'POST', deltaMovement);
      }

      pushToast('Product updated', `${updatedName} specifications saved`);
    },
    [state.items, pushToast, syncSupabase],
  );

  const deleteItem = useCallback(
    (id: string) => {
      const target = state.items.find((i) => i.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== id),
      }));
      syncSupabase(`/items/${encodeURIComponent(id)}`, 'DELETE');
      pushToast('Item removed from catalog', `${target.name} (${target.sku})`, 'warning');
    },
    [state.items, pushToast, syncSupabase],
  );

  const quickAdjustStock = useCallback(
    (id: string, delta: number) => {
      const target = state.items.find((i) => i.id === id);
      if (!target) return;

      if (delta < 0 && target.currentStock <= 0) {
        pushToast('Cannot reduce below zero', `${target.name} is already out of stock`, 'error');
        return;
      }

      const appliedDelta = delta < 0 ? Math.max(delta, -target.currentStock) : delta;
      const nextStock = target.currentStock + appliedDelta;
      const now = new Date().toISOString();
      const movement: StockMovement = {
        id: generateId('mov'),
        type: appliedDelta > 0 ? 'Stock In' : 'Stock Out',
        itemId: target.id,
        itemName: target.name,
        sku: target.sku,
        quantity: Math.abs(appliedDelta),
        unit: target.unit,
        timestamp: now,
        referenceNote: appliedDelta > 0 ? 'Quick warehouse +1 adjustment' : 'Quick warehouse -1 adjustment',
      };

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, currentStock: nextStock, updatedAt: now } : item,
        ),
        movements: [movement, ...prev.movements],
      }));

      syncSupabase(`/items/${encodeURIComponent(id)}`, 'PATCH', { currentStock: nextStock });
      syncSupabase('/movements', 'POST', movement);

      pushToast(
        appliedDelta > 0 ? 'Stock increased' : 'Stock reduced',
        `${target.name}: ${nextStock} ${target.unit} on hand`,
      );
    },
    [state.items, pushToast, syncSupabase],
  );

  const restockItem = useCallback(
    (payload: { itemId: string; quantity: number; referenceNote: string }) => {
      const qty = Math.floor(payload.quantity);
      if (qty <= 0) return;

      const target = state.items.find((i) => i.id === payload.itemId);
      if (!target) return;

      const now = new Date().toISOString();
      const nextStock = target.currentStock + qty;

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === payload.itemId ? { ...item, currentStock: nextStock, updatedAt: now } : item,
        ),
        movements: [
          {
            id: generateId('mov'),
            type: 'Stock In',
            itemId: target.id,
            itemName: target.name,
            sku: target.sku,
            quantity: qty,
            unit: target.unit,
            timestamp: now,
            referenceNote: payload.referenceNote.trim() || 'Warehouse restock delivery',
          },
          ...prev.movements,
        ],
      }));

      pushToast('Restock logged', `Added ${qty} ${target.unit} of ${target.name}`);
    },
    [state.items, pushToast],
  );

  const createDispatch = useCallback(
    (payload: {
      technicianId: string;
      installationSite: string;
      notes?: string;
      lines: { itemId: string; quantity: number }[];
    }): DispatchRecord | null => {
      const tech = state.technicians.find((t) => t.id === payload.technicianId);
      if (!tech) {
        pushToast('Select a technician', 'Choose an active installer before dispatching.', 'error');
        return null;
      }

      if (payload.lines.length === 0) {
        pushToast('No materials selected', 'Add at least one item to the dispatch list.', 'error');
        return null;
      }

      // Validate all lines against available stock
      const dispatchItems: DispatchLineItem[] = [];
      for (const line of payload.lines) {
        const item = state.items.find((i) => i.id === line.itemId);
        const qty = Math.floor(line.quantity);
        if (!item || qty <= 0) {
          pushToast('Invalid quantity', 'All material quantities must be at least 1.', 'error');
          return null;
        }
        if (qty > item.currentStock) {
          pushToast(
            'Insufficient warehouse stock',
            `Requested ${qty} ${item.unit} of ${item.name}, only ${item.currentStock} available.`,
            'error',
          );
          return null;
        }
        dispatchItems.push({
          itemId: item.id,
          itemName: item.name,
          sku: item.sku,
          quantity: qty,
          unit: item.unit,
        });
      }

      const now = new Date().toISOString();
      const nextIndex = state.dispatches.length + 39;
      const dispatchCode = `DSP-2026-${String(nextIndex).padStart(3, '0')}`;
      const dispatchId = generateId('disp');

      const newDispatch: DispatchRecord = {
        id: dispatchId,
        dispatchCode,
        technicianId: tech.id,
        technicianName: tech.name,
        crewLabel: tech.crewLabel,
        installationSite: payload.installationSite.trim(),
        items: dispatchItems,
        createdAt: now,
        status: 'Active',
        notes: payload.notes?.trim() || undefined,
      };

      const deductionMap = new Map<string, number>();
      for (const line of dispatchItems) {
        deductionMap.set(line.itemId, (deductionMap.get(line.itemId) ?? 0) + line.quantity);
      }

      const newMovements: StockMovement[] = dispatchItems.map((line) => ({
        id: generateId('mov'),
        type: 'Stock Out',
        itemId: line.itemId,
        itemName: line.itemName,
        sku: line.sku,
        quantity: line.quantity,
        unit: line.unit,
        timestamp: now,
        referenceNote: `${dispatchCode} · ${newDispatch.installationSite}`,
        technicianId: tech.id,
        technicianName: `${tech.crewLabel} (${tech.name})`,
        installationSite: newDispatch.installationSite,
        dispatchId,
      }));

      setState((prev) => ({
        ...prev,
        items: prev.items.map((item) => {
          const deduct = deductionMap.get(item.id);
          if (!deduct) return item;
          return {
            ...item,
            currentStock: Math.max(0, item.currentStock - deduct),
            updatedAt: now,
          };
        }),
        movements: [...newMovements, ...prev.movements],
        dispatches: [newDispatch, ...prev.dispatches],
      }));

      pushToast(
        `Dispatch ${dispatchCode} issued`,
        `Materials deducted for ${tech.crewLabel} · ${newDispatch.installationSite}`,
      );
      return newDispatch;
    },
    [state.items, state.technicians, state.dispatches.length, pushToast],
  );

  const toggleDispatchStatus = useCallback(
    (dispatchId: string) => {
      setState((prev) => ({
        ...prev,
        dispatches: prev.dispatches.map((d) =>
          d.id === dispatchId ? { ...d, status: d.status === 'Active' ? 'Completed' : 'Active' } : d,
        ),
      }));
      pushToast('Dispatch status updated');
    },
    [pushToast],
  );

  const addCategory = useCallback(
    (name: string, defaultReorderThreshold: number) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const newCat: CategoryConfig = {
        id: generateId('cat'),
        name: trimmed,
        defaultReorderThreshold: Math.max(0, Math.floor(defaultReorderThreshold)),
      };
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, newCat],
      }));
      syncSupabase('/categories', 'POST', newCat);
      pushToast('Category added', `${trimmed} (default threshold: ${newCat.defaultReorderThreshold})`);
    },
    [pushToast, syncSupabase],
  );

  const updateCategoryThreshold = useCallback(
    (categoryId: string, defaultReorderThreshold: number) => {
      const next = Math.max(0, Math.floor(defaultReorderThreshold));
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === categoryId ? { ...c, defaultReorderThreshold: next } : c,
        ),
      }));
      syncSupabase(`/categories/${encodeURIComponent(categoryId)}`, 'PATCH', {
        defaultReorderThreshold: next,
      });
      pushToast('Reorder default updated', `Default threshold set to ${next}`);
    },
    [pushToast, syncSupabase],
  );

  const renameCategory = useCallback(
    (categoryId: string, nextName: string) => {
      const trimmed = nextName.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === categoryId ? { ...c, name: trimmed } : c)),
      }));
      syncSupabase(`/categories/${encodeURIComponent(categoryId)}`, 'PATCH', { name: trimmed });
      pushToast('Category updated', trimmed);
    },
    [pushToast, syncSupabase],
  );

  const removeCategory = useCallback(
    (categoryId: string) => {
      const inUse = state.items.some((i) => i.categoryId === categoryId);
      if (inUse) {
        pushToast(
          'Category in use',
          'Reassign or remove products in this category before deleting it.',
          'error',
        );
        return;
      }
      setState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== categoryId),
      }));
      syncSupabase(`/categories/${encodeURIComponent(categoryId)}`, 'DELETE');
      pushToast('Category removed', undefined, 'warning');
    },
    [state.items, pushToast, syncSupabase],
  );

  type SettingListKey = 'unitsOfMeasure' | 'warehouseLocations';

  const addSettingOption = useCallback(
    (listKey: SettingListKey, label: string, groupTitle: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      const item: WarehouseSettingItem = { id: generateId('set'), label: trimmed };
      setState((prev) => ({
        ...prev,
        [listKey]: [...prev[listKey], item],
      }));
      syncSupabase(`/settings/${listKey}`, 'POST', item);
      pushToast(`${groupTitle} added`, trimmed);
    },
    [pushToast, syncSupabase],
  );

  const updateSettingOption = useCallback(
    (listKey: SettingListKey, id: string, label: string, groupTitle: string) => {
      const trimmed = label.trim();
      if (!trimmed) return;
      setState((prev) => ({
        ...prev,
        [listKey]: prev[listKey].map((entry) =>
          entry.id === id ? { ...entry, label: trimmed } : entry,
        ),
      }));
      syncSupabase(`/settings/${listKey}/${encodeURIComponent(id)}`, 'PATCH', { label: trimmed });
      pushToast(`${groupTitle} updated`, trimmed);
    },
    [pushToast, syncSupabase],
  );

  const removeSettingOption = useCallback(
    (listKey: SettingListKey, id: string, groupTitle: string) => {
      setState((prev) => ({
        ...prev,
        [listKey]: prev[listKey].filter((entry) => entry.id !== id),
      }));
      syncSupabase(`/settings/${listKey}/${encodeURIComponent(id)}`, 'DELETE');
      pushToast(`${groupTitle} removed`, undefined, 'warning');
    },
    [pushToast, syncSupabase],
  );

  const addTechnician = useCallback(
    (payload: {
      name: string;
      crewLabel?: string;
      specialty: string;
      contact: string;
      availabilityStatus?: TechnicianAvailabilityStatus;
      assignedProjectId?: string;
      assignedProjectName?: string;
    }) => {
      const maxSuffix = state.technicians.reduce((max, t, idx) => {
        const match = /(\d+)$/.exec(t.technicianCode ?? '');
        const num = match ? Number.parseInt(match[1], 10) : idx + 1;
        return Math.max(max, num);
      }, 0);
      const nextNum = Math.max(maxSuffix + 1, state.technicians.length + 1);
      const availabilityStatus: TechnicianAvailabilityStatus =
        payload.availabilityStatus ?? 'Available';

      const newTech: Technician = {
        id: generateId('tech'),
        technicianCode: `TECH-${String(nextNum).padStart(2, '0')}`,
        name: payload.name.trim(),
        crewLabel: payload.crewLabel?.trim() || `Technician Team ${String.fromCharCode(64 + nextNum)}`,
        specialty: payload.specialty.trim() || 'Lead Solar Installer',
        contact: payload.contact.trim(),
        active: availabilityStatus !== 'Off Duty',
        availabilityStatus,
        assignedProjectId: payload.assignedProjectId || undefined,
        assignedProjectName: payload.assignedProjectName?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        technicians: [...prev.technicians, newTech],
      }));
      pushToast('Technician added', `${newTech.technicianCode} · ${newTech.name}`);
    },
    [state.technicians, pushToast],
  );

  const updateTechnician = useCallback(
    (
      id: string,
      payload: {
        name: string;
        specialty: string;
        contact: string;
        availabilityStatus: TechnicianAvailabilityStatus;
        assignedProjectId?: string;
        assignedProjectName?: string;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        technicians: prev.technicians.map((t) =>
          t.id === id
            ? {
                ...t,
                name: payload.name.trim(),
                specialty: payload.specialty.trim() || t.specialty,
                contact: payload.contact.trim(),
                availabilityStatus: payload.availabilityStatus,
                active: payload.availabilityStatus !== 'Off Duty',
                assignedProjectId: payload.assignedProjectId || undefined,
                assignedProjectName: payload.assignedProjectName?.trim() || undefined,
              }
            : t,
        ),
      }));
      pushToast('Technician updated', payload.name.trim());
    },
    [pushToast],
  );

  const toggleTechnicianActive = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        technicians: prev.technicians.map((t) => {
          if (t.id !== id) return t;
          const nextActive = !t.active;
          return {
            ...t,
            active: nextActive,
            availabilityStatus: nextActive ? 'Available' : 'Off Duty',
          };
        }),
      }));
      pushToast('Technician status updated');
    },
    [pushToast],
  );

  const removeTechnician = useCallback(
    (id: string) => {
      const target = state.technicians.find((t) => t.id === id);
      setState((prev) => ({
        ...prev,
        technicians: prev.technicians.filter((t) => t.id !== id),
      }));
      pushToast(
        'Technician removed',
        target ? `${target.name}` : undefined,
        'warning',
      );
    },
    [state.technicians, pushToast],
  );

  const addCustomer = useCallback(
    (payload: {
      name: string;
      siteAddress: string;
      phone: string;
      email: string;
      systemSize: string;
      notes?: string;
      status: CustomerSiteStatus;
    }) => {
      const maxNum = state.customers.reduce((max, c) => {
        const match = c.customerCode.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 0);
      const nextNum = Math.max(maxNum + 1, state.customers.length + 1);
      const newCustomer: CustomerRecord = {
        id: generateId('cust'),
        customerCode: `CUST-${String(nextNum).padStart(3, '0')}`,
        name: payload.name.trim(),
        siteAddress: payload.siteAddress.trim(),
        phone: payload.phone.trim(),
        email: payload.email.trim(),
        systemSize: payload.systemSize.trim() || '5.5 kW Hybrid',
        notes: payload.notes?.trim() || undefined,
        status: payload.status,
      };
      setState((prev) => ({
        ...prev,
        customers: [newCustomer, ...prev.customers],
      }));
      syncSupabase('/customers', 'POST', newCustomer);
      pushToast('Customer added', `${newCustomer.name} (${newCustomer.customerCode})`);
    },
    [state.customers, pushToast, syncSupabase],
  );

  const updateCustomer = useCallback(
    (
      id: string,
      payload: {
        name: string;
        siteAddress: string;
        phone: string;
        email: string;
        systemSize: string;
        notes?: string;
        status: CustomerSiteStatus;
      },
    ) => {
      const existing = state.customers.find((c) => c.id === id);
      if (!existing) return;
      const updatedCustomer: CustomerRecord = {
        ...existing,
        name: payload.name.trim(),
        siteAddress: payload.siteAddress.trim(),
        phone: payload.phone.trim(),
        email: payload.email.trim(),
        systemSize: payload.systemSize.trim() || existing.systemSize,
        notes: payload.notes?.trim() || undefined,
        status: payload.status,
      };
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? updatedCustomer : c)),
      }));
      syncSupabase(`/customers/${encodeURIComponent(id)}`, 'PATCH', updatedCustomer);
      pushToast('Customer updated', payload.name.trim());
    },
    [state.customers, pushToast, syncSupabase],
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      const target = state.customers.find((c) => c.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
      }));
      syncSupabase(`/customers/${encodeURIComponent(id)}`, 'DELETE');
      pushToast('Customer removed', `${target.name} (${target.customerCode})`, 'warning');
    },
    [state.customers, pushToast, syncSupabase],
  );

  const addProject = useCallback(
    (payload: {
      name: string;
      customerId: string;
      systemCapacity: string;
      technicianId: string;
      startDate: string;
      targetCompletionDate: string;
      status: ProjectStatus;
      milestoneStage: ExecutionMilestoneStage;
    }) => {
      const customer = state.customers.find((c) => c.id === payload.customerId);
      const tech = state.technicians.find((t) => t.id === payload.technicianId);
      const maxNum = state.projects.reduce((max, p) => {
        const match = p.projectCode.match(/(\d+)$/);
        return match ? Math.max(max, Number(match[1])) : max;
      }, 100);
      const nextNum = maxNum + 1;

      const newProject: ProjectRecord = {
        id: generateId('prj'),
        projectCode: `PRJ-${nextNum}`,
        name: payload.name.trim(),
        customerId: customer?.id ?? payload.customerId,
        customerName: customer?.name ?? 'Assigned Client',
        systemCapacity: payload.systemCapacity.trim() || '5.5 kW Hybrid',
        technicianId: tech?.id ?? payload.technicianId,
        technicianName: tech?.name ?? 'Unassigned',
        startDate: payload.startDate,
        targetCompletionDate: payload.targetCompletionDate,
        status: payload.status,
        milestoneStage: payload.milestoneStage,
        siteReference: customer?.siteAddress.split('·')[0]?.trim(),
      };

      setState((prev) => ({
        ...prev,
        projects: [newProject, ...prev.projects],
      }));
      syncSupabase('/projects', 'POST', newProject);
      pushToast('Project created', `${newProject.projectCode} · ${newProject.name}`);
    },
    [state.customers, state.technicians, state.projects, pushToast, syncSupabase],
  );

  const updateProject = useCallback(
    (
      id: string,
      payload: {
        name: string;
        customerId: string;
        systemCapacity: string;
        technicianId: string;
        startDate: string;
        targetCompletionDate: string;
        status: ProjectStatus;
        milestoneStage: ExecutionMilestoneStage;
      },
    ) => {
      const existing = state.projects.find((p) => p.id === id);
      if (!existing) return;
      const customer = state.customers.find((c) => c.id === payload.customerId);
      const tech = state.technicians.find((t) => t.id === payload.technicianId);
      const updatedProject: ProjectRecord = {
        ...existing,
        name: payload.name.trim(),
        customerId: customer?.id ?? existing.customerId,
        customerName: customer?.name ?? existing.customerName,
        systemCapacity: payload.systemCapacity.trim() || existing.systemCapacity,
        technicianId: tech?.id ?? existing.technicianId,
        technicianName: tech?.name ?? existing.technicianName,
        startDate: payload.startDate,
        targetCompletionDate: payload.targetCompletionDate,
        status: payload.status,
        milestoneStage: payload.milestoneStage,
        siteReference: customer?.siteAddress.split('·')[0]?.trim() ?? existing.siteReference,
      };

      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? updatedProject : p)),
      }));
      syncSupabase(`/projects/${encodeURIComponent(id)}`, 'PATCH', updatedProject);
      pushToast('Project updated', payload.name.trim());
    },
    [state.projects, state.customers, state.technicians, pushToast, syncSupabase],
  );

  const deleteProject = useCallback(
    (id: string) => {
      const target = state.projects.find((p) => p.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
      syncSupabase(`/projects/${encodeURIComponent(id)}`, 'DELETE');
      pushToast('Project removed', `${target.projectCode} · ${target.name}`, 'warning');
    },
    [state.projects, pushToast, syncSupabase],
  );

  const addEstimate = useCallback(
    (payload: {
      projectOrCustomerName: string;
      systemCapacity: string;
      status: EstimateStatus;
      notes?: string;
      items: EstimateLineItem[];
    }) => {
      const maxSuffix = state.estimates.reduce((max, est) => {
        const match = /(\d+)$/.exec(est.estimateCode);
        const num = match ? Number.parseInt(match[1], 10) : 0;
        return Math.max(max, num);
      }, 0);
      const nextNum = Math.max(maxSuffix + 1, state.estimates.length + 1);
      const newEstimate: MaterialEstimateRecord = {
        id: generateId('est'),
        estimateCode: `EST-2026-${String(nextNum).padStart(2, '0')}`,
        projectOrCustomerName: payload.projectOrCustomerName.trim(),
        systemCapacity: payload.systemCapacity.trim() || '5.5 kW Hybrid',
        items: payload.items,
        createdAt: new Date().toISOString().slice(0, 10),
        status: payload.status,
        notes: payload.notes?.trim() || undefined,
      };

      setState((prev) => ({
        ...prev,
        estimates: [newEstimate, ...prev.estimates],
      }));
      pushToast(
        'Material estimate created',
        `${newEstimate.estimateCode} · ${newEstimate.projectOrCustomerName}`,
      );
    },
    [state.estimates, pushToast],
  );

  const updateEstimate = useCallback(
    (
      id: string,
      payload: {
        projectOrCustomerName: string;
        systemCapacity: string;
        status: EstimateStatus;
        notes?: string;
        items: EstimateLineItem[];
      },
    ) => {
      setState((prev) => ({
        ...prev,
        estimates: prev.estimates.map((est) =>
          est.id === id
            ? {
                ...est,
                projectOrCustomerName: payload.projectOrCustomerName.trim(),
                systemCapacity: payload.systemCapacity.trim() || est.systemCapacity,
                status: payload.status,
                notes: payload.notes?.trim() || undefined,
                items: payload.items,
              }
            : est,
        ),
      }));
      pushToast('Material estimate updated', payload.projectOrCustomerName.trim());
    },
    [pushToast],
  );

  const deleteEstimate = useCallback(
    (id: string) => {
      const target = state.estimates.find((e) => e.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        estimates: prev.estimates.filter((e) => e.id !== id),
      }));
      pushToast(
        'Material estimate removed',
        `${target.estimateCode} · ${target.projectOrCustomerName}`,
        'warning',
      );
    },
    [state.estimates, pushToast],
  );

  const addAccount = useCallback(
    (payload: {
      fullName: string;
      emailOrUsername: string;
      role: AccountRole;
      status: AccountStatus;
      hasPasswordUpdate?: boolean;
    }) => {
      const maxSuffix = state.accounts.reduce((max, acc) => {
        const match = /(\d+)$/.exec(acc.accountCode);
        const num = match ? Number.parseInt(match[1], 10) : 0;
        return Math.max(max, num);
      }, 0);
      const nextNum = Math.max(maxSuffix + 1, state.accounts.length + 1);
      const newAccount: UserAccountRecord = {
        id: generateId('acc'),
        accountCode: `ACC-${String(nextNum).padStart(3, '0')}`,
        fullName: payload.fullName.trim(),
        emailOrUsername: payload.emailOrUsername.trim(),
        role: payload.role,
        lastActive: 'Just provisioned',
        status: payload.status,
        passwordUpdatedAt: payload.hasPasswordUpdate ? new Date().toISOString() : undefined,
      };
      setState((prev) => ({
        ...prev,
        accounts: [newAccount, ...prev.accounts],
      }));
      pushToast(
        'User account created',
        `${newAccount.accountCode} · ${newAccount.fullName} (${newAccount.role})`,
      );
    },
    [state.accounts, pushToast],
  );

  const updateAccount = useCallback(
    (
      id: string,
      payload: {
        fullName: string;
        emailOrUsername: string;
        role: AccountRole;
        status: AccountStatus;
        hasPasswordUpdate?: boolean;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((acc) =>
          acc.id === id
            ? {
                ...acc,
                fullName: payload.fullName.trim(),
                emailOrUsername: payload.emailOrUsername.trim(),
                role: payload.role,
                status: payload.status,
                passwordUpdatedAt: payload.hasPasswordUpdate
                  ? new Date().toISOString()
                  : acc.passwordUpdatedAt,
              }
            : acc,
        ),
      }));
      pushToast(
        'User account updated',
        payload.hasPasswordUpdate
          ? `${payload.fullName.trim()} · Password reset`
          : payload.fullName.trim(),
      );
    },
    [pushToast],
  );

  const deleteAccount = useCallback(
    (id: string) => {
      const target = state.accounts.find((a) => a.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.filter((a) => a.id !== id),
      }));
      pushToast(
        'User account removed',
        `${target.accountCode} · ${target.fullName}`,
        'warning',
      );
    },
    [state.accounts, pushToast],
  );

  const addEmployee = useCallback(
    (payload: {
      employeeCode: string;
      fullName: string;
      department: EmployeeDepartment;
      jobTitle: string;
      workEmail: string;
      phone: string;
      dateJoined: string;
      status: EmploymentStatus;
    }) => {
      const nextNum = state.employees.length + 1;
      const newEmployee: EmployeeRecord = {
        id: generateId('emp'),
        employeeCode:
          payload.employeeCode.trim() || `EMP-${String(nextNum).padStart(3, '0')}`,
        fullName: payload.fullName.trim(),
        department: payload.department,
        jobTitle: payload.jobTitle.trim(),
        workEmail: payload.workEmail.trim(),
        phone: payload.phone.trim(),
        dateJoined: payload.dateJoined,
        status: payload.status,
      };
      setState((prev) => ({
        ...prev,
        employees: [newEmployee, ...prev.employees],
      }));
      pushToast(
        'Employee added',
        `${newEmployee.employeeCode} · ${newEmployee.fullName}`,
      );
    },
    [state.employees.length, pushToast],
  );

  const updateEmployee = useCallback(
    (
      id: string,
      payload: {
        employeeCode: string;
        fullName: string;
        department: EmployeeDepartment;
        jobTitle: string;
        workEmail: string;
        phone: string;
        dateJoined: string;
        status: EmploymentStatus;
      },
    ) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((emp) =>
          emp.id === id
            ? {
                ...emp,
                employeeCode: payload.employeeCode.trim() || emp.employeeCode,
                fullName: payload.fullName.trim(),
                department: payload.department,
                jobTitle: payload.jobTitle.trim(),
                workEmail: payload.workEmail.trim(),
                phone: payload.phone.trim(),
                dateJoined: payload.dateJoined,
                status: payload.status,
              }
            : emp,
        ),
      }));
      pushToast('Employee updated', payload.fullName.trim());
    },
    [pushToast],
  );

  const deleteEmployee = useCallback(
    (id: string) => {
      const target = state.employees.find((e) => e.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== id),
      }));
      pushToast(
        'Employee removed',
        `${target.employeeCode} · ${target.fullName}`,
        'warning',
      );
    },
    [state.employees, pushToast],
  );

  const resetDemoData = useCallback(() => {
    const fresh: StoredWarehouseState = {
      categories: SEED_CATEGORIES,
      items: SEED_ITEMS,
      technicians: SEED_TECHNICIANS,
      movements: SEED_MOVEMENTS,
      dispatches: SEED_DISPATCHES,
      customers: SEED_CUSTOMERS,
      projects: SEED_PROJECTS,
      estimates: SEED_ESTIMATES,
      accounts: SEED_ACCOUNTS,
      employees: SEED_EMPLOYEES,
      unitsOfMeasure: DEFAULT_UNITS,
      warehouseLocations: DEFAULT_LOCATIONS,
    };
    setState(fresh);
    pushToast('Warehouse data reset', 'Restored initial solar equipment inventory');
  }, [pushToast]);

  return {
    categories: state.categories,
    items: state.items,
    technicians: state.technicians,
    movements: state.movements,
    dispatches: state.dispatches,
    customers: state.customers,
    projects: state.projects,
    estimates: state.estimates,
    accounts: state.accounts,
    employees: state.employees,
    unitsOfMeasure: state.unitsOfMeasure,
    warehouseLocations: state.warehouseLocations,
    toasts,
    dismissToast,
    addItem,
    updateItem,
    deleteItem,
    quickAdjustStock,
    restockItem,
    createDispatch,
    toggleDispatchStatus,
    addCategory,
    renameCategory,
    updateCategoryThreshold,
    removeCategory,
    addSettingOption,
    updateSettingOption,
    removeSettingOption,
    addTechnician,
    updateTechnician,
    toggleTechnicianActive,
    removeTechnician,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    addProject,
    updateProject,
    deleteProject,
    addEstimate,
    updateEstimate,
    deleteEstimate,
    addAccount,
    updateAccount,
    deleteAccount,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    resetDemoData,
  };
}
