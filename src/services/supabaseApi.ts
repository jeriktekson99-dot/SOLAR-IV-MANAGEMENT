import type {
  CategoryConfig,
  CustomerRecord,
  DispatchRecord,
  InventoryItem,
  ProjectRecord,
  StockMovement,
  Technician,
  UserAccountRecord,
  WarehouseSettingItem,
} from '../types/inventory';

export interface SupabaseBootstrapData {
  categories: CategoryConfig[];
  unitsOfMeasure: WarehouseSettingItem[];
  warehouseLocations: WarehouseSettingItem[];
  items: InventoryItem[];
  movements: StockMovement[];
  technicians: Technician[];
  customers: CustomerRecord[];
  projects: ProjectRecord[];
  dispatches: DispatchRecord[];
  accounts: UserAccountRecord[];
}

export async function fetchSupabaseBootstrap(): Promise<
  { configured: false } | { configured: true; data: SupabaseBootstrapData }
> {
  const res = await fetch('/api/supabase/bootstrap');
  if (!res.ok) {
    let message = 'Failed to load data from Supabase.';
    try {
      const body = (await res.json()) as { error?: unknown };
      if (typeof body.error === 'string' && body.error.trim()) {
        message = body.error.trim();
      }
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }
  return res.json();
}

export async function sendSupabaseRequest(
  path: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: unknown,
): Promise<boolean> {
  const res = await fetch(`/api/supabase${path}`, {
    method,
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res.ok;
}
