import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const CUSTOMER_STATUSES = new Set(['Active Site', 'Scheduled', 'Completed']);
const PROJECT_STATUSES = new Set(['Scheduled', 'In Progress', 'Commissioning', 'Completed']);
const MILESTONE_STAGES = new Set([
  'Site Survey',
  'Design',
  'Permitting',
  'Procurement',
  'Installation',
  'Commissioning',
  'Closure',
]);
const SETTING_TABLES: Record<string, string> = {
  unitsOfMeasure: 'units_of_measure',
  warehouseLocations: 'warehouse_locations',
};

function getValidatedSupabaseClient(): SupabaseClient | null {
  const rawUrl = process.env.SUPABASE_URL?.trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY)?.trim();
  if (!rawUrl || !key) return null;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '169.254.169.254') {
      return null;
    }
    return createClient(parsed.origin, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } catch {
    return null;
  }
}

function asNonEmptyString(value: unknown, maxLen = 300): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function asOptionalString(value: unknown, maxLen = 1000): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen) return null;
  return trimmed;
}

function asNonNegativeInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const n = Math.floor(value);
  return n >= 0 ? n : null;
}

function sendDbError(res: Response, label: string, err: unknown): void {
  console.error(`[supabase] ${label}:`, err);
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const message =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message ?? '').toLowerCase()
      : '';

  if (code === '42P01' || code === 'PGRST205' || message.includes('could not find the table')) {
    res.status(503).json({
      error: 'Database tables are missing. Run /supabase/schema.sql in your Supabase SQL Editor.',
      code: 'TABLES_MISSING',
    });
    return;
  }
  if (
    code === '42501' ||
    code === 'PGRST301' ||
    message.includes('invalid api key') ||
    message.includes('jwt') ||
    message.includes('permission denied')
  ) {
    res.status(503).json({
      error: 'Supabase authentication failed. Check SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Secrets.',
      code: 'AUTH_FAILED',
    });
    return;
  }
  if (message.includes('fetch failed') || message.includes('enotfound') || message.includes('timeout')) {
    res.status(503).json({
      error: 'Could not reach Supabase. Check SUPABASE_URL in Settings -> Secrets.',
      code: 'NETWORK_FAILED',
    });
    return;
  }

  res.status(500).json({ error: 'Database operation failed.', code: 'DB_ERROR' });
}

function requireSupabase(res: Response): SupabaseClient | null {
  const client = getValidatedSupabaseClient();
  if (!client) {
    res.status(503).json({ error: 'Supabase is not configured on the server.' });
    return null;
  }
  return client;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Bootstrap all tables when Supabase credentials are configured
app.get('/api/supabase/bootstrap', async (_req: Request, res: Response) => {
  const supabase = getValidatedSupabaseClient();
  if (!supabase) {
    res.json({ configured: false });
    return;
  }

  try {
    const [
      categoriesRes,
      unitsRes,
      locationsRes,
      itemsRes,
      movementsRes,
      techniciansRes,
      customersRes,
      projectsRes,
      dispatchesRes,
      dispatchItemsRes,
      accountsRes,
    ] = await Promise.all([
      supabase.from('categories').select('*').order('created_at', { ascending: true }),
      supabase.from('units_of_measure').select('*').order('created_at', { ascending: true }),
      supabase.from('warehouse_locations').select('*').order('created_at', { ascending: true }),
      supabase.from('inventory_items').select('*').order('updated_at', { ascending: false }),
      supabase.from('stock_movements').select('*').order('timestamp', { ascending: false }),
      supabase.from('technicians').select('*').order('technician_code', { ascending: true }),
      supabase.from('customers').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('*').order('created_at', { ascending: false }),
      supabase.from('dispatches').select('*').order('created_at', { ascending: false }),
      supabase.from('dispatch_items').select('*'),
      supabase.from('user_accounts').select('*').order('account_code', { ascending: true }),
    ]);

    const firstError =
      categoriesRes.error ||
      unitsRes.error ||
      locationsRes.error ||
      itemsRes.error ||
      movementsRes.error ||
      techniciansRes.error ||
      customersRes.error ||
      projectsRes.error ||
      dispatchesRes.error ||
      dispatchItemsRes.error ||
      accountsRes.error;

    if (firstError) {
      sendDbError(res, 'bootstrap', firstError);
      return;
    }

    const linesByDispatch = new Map<string, Array<{
      itemId: string;
      itemName: string;
      sku: string;
      quantity: number;
      unit: string;
    }>>();

    for (const row of dispatchItemsRes.data ?? []) {
      const dispatchId = String(row.dispatch_id);
      const list = linesByDispatch.get(dispatchId) ?? [];
      list.push({
        itemId: row.item_id ?? '',
        itemName: row.item_name,
        sku: row.sku,
        quantity: row.quantity,
        unit: row.unit,
      });
      linesByDispatch.set(dispatchId, list);
    }

    res.json({
      configured: true,
      data: {
        categories: (categoriesRes.data ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          defaultReorderThreshold: c.default_reorder_threshold,
        })),
        unitsOfMeasure: (unitsRes.data ?? []).map((u) => ({
          id: u.id,
          label: u.label,
        })),
        warehouseLocations: (locationsRes.data ?? []).map((l) => ({
          id: l.id,
          label: l.label,
        })),
        items: (itemsRes.data ?? []).map((i) => ({
          id: i.id,
          sku: i.sku,
          name: i.name,
          categoryId: i.category_id,
          brandSpecs: i.brand_specs,
          unit: i.unit,
          locationId: i.location_id ?? undefined,
          currentStock: i.current_stock,
          reorderThreshold: i.reorder_threshold,
          updatedAt: i.updated_at,
        })),
        movements: (movementsRes.data ?? []).map((m) => ({
          id: m.id,
          type: m.type,
          itemId: m.item_id ?? '',
          itemName: m.item_name,
          sku: m.sku,
          quantity: m.quantity,
          unit: m.unit,
          timestamp: m.timestamp,
          referenceNote: m.reference_note,
          technicianId: m.technician_id ?? undefined,
          technicianName: m.technician_name ?? undefined,
          installationSite: m.installation_site ?? undefined,
          dispatchId: m.dispatch_id ?? undefined,
        })),
        technicians: (techniciansRes.data ?? []).map((t) => ({
          id: t.id,
          technicianCode: t.technician_code ?? undefined,
          name: t.name,
          crewLabel: t.crew_label,
          specialty: t.specialty,
          contact: t.contact,
          active: Boolean(t.active),
          availabilityStatus: t.availability_status,
          assignedProjectId: t.assigned_project_id ?? undefined,
          assignedProjectName: t.assigned_project_name ?? undefined,
        })),
        customers: (customersRes.data ?? []).map((c) => ({
          id: c.id,
          customerCode: c.customer_code,
          name: c.name,
          siteAddress: c.site_address,
          phone: c.phone,
          email: c.email,
          systemSize: c.system_size,
          notes: c.notes ?? undefined,
          status: c.status,
        })),
        projects: (projectsRes.data ?? []).map((p) => ({
          id: p.id,
          projectCode: p.project_code,
          name: p.name,
          customerId: p.customer_id ?? '',
          customerName: p.customer_name,
          systemCapacity: p.system_capacity,
          technicianId: p.technician_id ?? '',
          technicianName: p.technician_name,
          startDate: p.start_date,
          targetCompletionDate: p.target_completion_date,
          status: p.status,
          milestoneStage: p.milestone_stage,
          siteReference: p.site_reference ?? undefined,
        })),
        dispatches: (dispatchesRes.data ?? []).map((d) => ({
          id: d.id,
          dispatchCode: d.dispatch_code,
          technicianId: d.technician_id ?? '',
          technicianName: d.technician_name,
          crewLabel: d.crew_label,
          installationSite: d.installation_site,
          items: linesByDispatch.get(String(d.id)) ?? [],
          createdAt: d.created_at,
          status: d.status,
          notes: d.notes ?? undefined,
        })),
        accounts: (accountsRes.data ?? []).map((a) => ({
          id: a.id,
          accountCode: a.account_code,
          fullName: a.full_name,
          emailOrUsername: a.email_or_username,
          role: a.role,
          lastActive: a.last_active,
          status: a.status,
          passwordUpdatedAt: a.password_updated_at ?? undefined,
        })),
      },
    });
  } catch (err) {
    sendDbError(res, 'bootstrap exception', err);
  }
});

// Inventory items
app.post('/api/supabase/items', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.body?.id, 100);
  const sku = asNonEmptyString(req.body?.sku, 60);
  const name = asNonEmptyString(req.body?.name, 200);
  const categoryId = asNonEmptyString(req.body?.categoryId, 100);
  const brandSpecs = asOptionalString(req.body?.brandSpecs, 300) ?? 'Standard specification';
  const unit = asNonEmptyString(req.body?.unit, 60);
  const locationId = asOptionalString(req.body?.locationId, 100);
  const currentStock = asNonNegativeInt(req.body?.currentStock);
  const reorderThreshold = asNonNegativeInt(req.body?.reorderThreshold);
  const updatedAt = asOptionalString(req.body?.updatedAt, 60) ?? new Date().toISOString();

  if (!id || !sku || !name || !categoryId || !unit || currentStock === null || reorderThreshold === null) {
    res.status(400).json({ error: 'Invalid inventory item payload.' });
    return;
  }

  const { error } = await supabase.from('inventory_items').insert({
    id,
    sku,
    name,
    category_id: categoryId,
    brand_specs: brandSpecs,
    unit,
    location_id: locationId,
    current_stock: currentStock,
    reorder_threshold: reorderThreshold,
    updated_at: updatedAt,
  });

  if (error) {
    sendDbError(res, 'insert item', error);
    return;
  }
  res.status(201).json({ ok: true });
});

app.patch('/api/supabase/items/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) {
    res.status(400).json({ error: 'Invalid item ID.' });
    return;
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (req.body?.name !== undefined) {
    const v = asNonEmptyString(req.body.name, 200);
    if (!v) return void res.status(400).json({ error: 'Invalid name.' });
    updates.name = v;
  }
  if (req.body?.categoryId !== undefined) {
    const v = asNonEmptyString(req.body.categoryId, 100);
    if (!v) return void res.status(400).json({ error: 'Invalid categoryId.' });
    updates.category_id = v;
  }
  if (req.body?.brandSpecs !== undefined) {
    updates.brand_specs = asOptionalString(req.body.brandSpecs, 300) ?? 'Standard specification';
  }
  if (req.body?.unit !== undefined) {
    const v = asNonEmptyString(req.body.unit, 60);
    if (!v) return void res.status(400).json({ error: 'Invalid unit.' });
    updates.unit = v;
  }
  if (req.body?.locationId !== undefined) {
    updates.location_id = asOptionalString(req.body.locationId, 100);
  }
  if (req.body?.currentStock !== undefined) {
    const v = asNonNegativeInt(req.body.currentStock);
    if (v === null) return void res.status(400).json({ error: 'Invalid currentStock.' });
    updates.current_stock = v;
  }
  if (req.body?.reorderThreshold !== undefined) {
    const v = asNonNegativeInt(req.body.reorderThreshold);
    if (v === null) return void res.status(400).json({ error: 'Invalid reorderThreshold.' });
    updates.reorder_threshold = v;
  }

  const { error } = await supabase.from('inventory_items').update(updates).eq('id', id);
  if (error) {
    sendDbError(res, 'update item', error);
    return;
  }
  res.json({ ok: true });
});

app.delete('/api/supabase/items/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid item ID.' });

  const { error } = await supabase.from('inventory_items').delete().eq('id', id);
  if (error) {
    sendDbError(res, 'delete item', error);
    return;
  }
  res.json({ ok: true });
});

// Stock movements
app.post('/api/supabase/movements', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.body?.id, 100);
  const type = req.body?.type;
  const itemName = asNonEmptyString(req.body?.itemName, 200);
  const sku = asNonEmptyString(req.body?.sku, 60);
  const quantity = asNonNegativeInt(req.body?.quantity);
  const unit = asNonEmptyString(req.body?.unit, 60);

  if (
    !id ||
    (type !== 'Stock In' && type !== 'Stock Out') ||
    !itemName ||
    !sku ||
    quantity === null ||
    quantity <= 0 ||
    !unit
  ) {
    res.status(400).json({ error: 'Invalid stock movement payload.' });
    return;
  }

  const { error } = await supabase.from('stock_movements').insert({
    id,
    type,
    item_id: asOptionalString(req.body?.itemId, 100),
    item_name: itemName,
    sku,
    quantity,
    unit,
    timestamp: asOptionalString(req.body?.timestamp, 60) ?? new Date().toISOString(),
    reference_note: asOptionalString(req.body?.referenceNote, 400) ?? '',
    technician_id: asOptionalString(req.body?.technicianId, 100),
    technician_name: asOptionalString(req.body?.technicianName, 200),
    installation_site: asOptionalString(req.body?.installationSite, 300),
    dispatch_id: asOptionalString(req.body?.dispatchId, 100),
  });

  if (error) {
    sendDbError(res, 'insert movement', error);
    return;
  }
  res.status(201).json({ ok: true });
});

// Categories
app.post('/api/supabase/categories', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.body?.id, 100);
  const name = asNonEmptyString(req.body?.name, 120);
  const defaultReorderThreshold = asNonNegativeInt(req.body?.defaultReorderThreshold);
  if (!id || !name || defaultReorderThreshold === null) {
    res.status(400).json({ error: 'Invalid category payload.' });
    return;
  }

  const { error } = await supabase.from('categories').insert({
    id,
    name,
    default_reorder_threshold: defaultReorderThreshold,
  });
  if (error) return void sendDbError(res, 'insert category', error);
  res.status(201).json({ ok: true });
});

app.patch('/api/supabase/categories/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid category ID.' });

  const updates: Record<string, unknown> = {};
  if (req.body?.name !== undefined) {
    const v = asNonEmptyString(req.body.name, 120);
    if (!v) return void res.status(400).json({ error: 'Invalid name.' });
    updates.name = v;
  }
  if (req.body?.defaultReorderThreshold !== undefined) {
    const v = asNonNegativeInt(req.body.defaultReorderThreshold);
    if (v === null) return void res.status(400).json({ error: 'Invalid threshold.' });
    updates.default_reorder_threshold = v;
  }

  const { error } = await supabase.from('categories').update(updates).eq('id', id);
  if (error) return void sendDbError(res, 'update category', error);
  res.json({ ok: true });
});

app.delete('/api/supabase/categories/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid category ID.' });

  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) return void sendDbError(res, 'delete category', error);
  res.json({ ok: true });
});

// Settings lists (strictly allowlisted)
app.post('/api/supabase/settings/:listKey', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const table = SETTING_TABLES[req.params.listKey];
  const id = asNonEmptyString(req.body?.id, 100);
  const label = asNonEmptyString(req.body?.label, 160);
  if (!table || !id || !label) {
    res.status(400).json({ error: 'Invalid settings option payload.' });
    return;
  }

  const { error } = await supabase.from(table).insert({ id, label });
  if (error) return void sendDbError(res, 'insert setting', error);
  res.status(201).json({ ok: true });
});

app.patch('/api/supabase/settings/:listKey/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const table = SETTING_TABLES[req.params.listKey];
  const id = asNonEmptyString(req.params.id, 100);
  const label = asNonEmptyString(req.body?.label, 160);
  if (!table || !id || !label) {
    res.status(400).json({ error: 'Invalid settings option update.' });
    return;
  }

  const { error } = await supabase.from(table).update({ label }).eq('id', id);
  if (error) return void sendDbError(res, 'update setting', error);
  res.json({ ok: true });
});

app.delete('/api/supabase/settings/:listKey/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const table = SETTING_TABLES[req.params.listKey];
  const id = asNonEmptyString(req.params.id, 100);
  if (!table || !id) {
    res.status(400).json({ error: 'Invalid settings option delete.' });
    return;
  }

  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) return void sendDbError(res, 'delete setting', error);
  res.json({ ok: true });
});

// Customers
app.post('/api/supabase/customers', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.body?.id, 100);
  const customerCode = asNonEmptyString(req.body?.customerCode, 60);
  const name = asNonEmptyString(req.body?.name, 200);
  const siteAddress = asNonEmptyString(req.body?.siteAddress, 400);
  const status = asNonEmptyString(req.body?.status, 40);
  if (!id || !customerCode || !name || !siteAddress || !status || !CUSTOMER_STATUSES.has(status)) {
    res.status(400).json({ error: 'Invalid customer payload.' });
    return;
  }

  const { error } = await supabase.from('customers').insert({
    id,
    customer_code: customerCode,
    name,
    site_address: siteAddress,
    phone: asOptionalString(req.body?.phone, 60) ?? '',
    email: asOptionalString(req.body?.email, 200) ?? '',
    system_size: asOptionalString(req.body?.systemSize, 120) ?? '5.5 kW Hybrid',
    notes: asOptionalString(req.body?.notes, 1000),
    status,
  });
  if (error) return void sendDbError(res, 'insert customer', error);
  res.status(201).json({ ok: true });
});

app.patch('/api/supabase/customers/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid customer ID.' });

  const name = asNonEmptyString(req.body?.name, 200);
  const siteAddress = asNonEmptyString(req.body?.siteAddress, 400);
  const status = asNonEmptyString(req.body?.status, 40);
  if (!name || !siteAddress || !status || !CUSTOMER_STATUSES.has(status)) {
    res.status(400).json({ error: 'Invalid customer update.' });
    return;
  }

  const { error } = await supabase
    .from('customers')
    .update({
      name,
      site_address: siteAddress,
      phone: asOptionalString(req.body?.phone, 60) ?? '',
      email: asOptionalString(req.body?.email, 200) ?? '',
      system_size: asOptionalString(req.body?.systemSize, 120) ?? '5.5 kW Hybrid',
      notes: asOptionalString(req.body?.notes, 1000),
      status,
    })
    .eq('id', id);
  if (error) return void sendDbError(res, 'update customer', error);
  res.json({ ok: true });
});

app.delete('/api/supabase/customers/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid customer ID.' });

  const { error } = await supabase.from('customers').delete().eq('id', id);
  if (error) return void sendDbError(res, 'delete customer', error);
  res.json({ ok: true });
});

// Projects
app.post('/api/supabase/projects', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.body?.id, 100);
  const projectCode = asNonEmptyString(req.body?.projectCode, 60);
  const name = asNonEmptyString(req.body?.name, 200);
  const customerName = asNonEmptyString(req.body?.customerName, 200);
  const technicianName = asNonEmptyString(req.body?.technicianName, 200);
  const startDate = asNonEmptyString(req.body?.startDate, 20);
  const targetCompletionDate = asNonEmptyString(req.body?.targetCompletionDate, 20);
  const status = asNonEmptyString(req.body?.status, 40);
  const milestoneStage = asNonEmptyString(req.body?.milestoneStage, 40);

  if (
    !id ||
    !projectCode ||
    !name ||
    !customerName ||
    !technicianName ||
    !startDate ||
    !targetCompletionDate ||
    !status ||
    !PROJECT_STATUSES.has(status) ||
    !milestoneStage ||
    !MILESTONE_STAGES.has(milestoneStage)
  ) {
    res.status(400).json({ error: 'Invalid project payload.' });
    return;
  }

  const { error } = await supabase.from('projects').insert({
    id,
    project_code: projectCode,
    name,
    customer_id: asOptionalString(req.body?.customerId, 100),
    customer_name: customerName,
    system_capacity: asOptionalString(req.body?.systemCapacity, 120) ?? '5.5 kW Hybrid',
    technician_id: asOptionalString(req.body?.technicianId, 100),
    technician_name: technicianName,
    start_date: startDate,
    target_completion_date: targetCompletionDate,
    status,
    milestone_stage: milestoneStage,
    site_reference: asOptionalString(req.body?.siteReference, 200),
  });
  if (error) return void sendDbError(res, 'insert project', error);
  res.status(201).json({ ok: true });
});

app.patch('/api/supabase/projects/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  const name = asNonEmptyString(req.body?.name, 200);
  const customerName = asNonEmptyString(req.body?.customerName, 200);
  const technicianName = asNonEmptyString(req.body?.technicianName, 200);
  const startDate = asNonEmptyString(req.body?.startDate, 20);
  const targetCompletionDate = asNonEmptyString(req.body?.targetCompletionDate, 20);
  const status = asNonEmptyString(req.body?.status, 40);
  const milestoneStage = asNonEmptyString(req.body?.milestoneStage, 40);

  if (
    !id ||
    !name ||
    !customerName ||
    !technicianName ||
    !startDate ||
    !targetCompletionDate ||
    !status ||
    !PROJECT_STATUSES.has(status) ||
    !milestoneStage ||
    !MILESTONE_STAGES.has(milestoneStage)
  ) {
    res.status(400).json({ error: 'Invalid project update.' });
    return;
  }

  const { error } = await supabase
    .from('projects')
    .update({
      name,
      customer_id: asOptionalString(req.body?.customerId, 100),
      customer_name: customerName,
      system_capacity: asOptionalString(req.body?.systemCapacity, 120) ?? '5.5 kW Hybrid',
      technician_id: asOptionalString(req.body?.technicianId, 100),
      technician_name: technicianName,
      start_date: startDate,
      target_completion_date: targetCompletionDate,
      status,
      milestone_stage: milestoneStage,
      site_reference: asOptionalString(req.body?.siteReference, 200),
    })
    .eq('id', id);
  if (error) return void sendDbError(res, 'update project', error);
  res.json({ ok: true });
});

app.delete('/api/supabase/projects/:id', async (req: Request, res: Response) => {
  const supabase = requireSupabase(res);
  if (!supabase) return;

  const id = asNonEmptyString(req.params.id, 100);
  if (!id) return void res.status(400).json({ error: 'Invalid project ID.' });

  const { error } = await supabase.from('projects').delete().eq('id', id);
  if (error) return void sendDbError(res, 'delete project', error);
  res.json({ ok: true });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HelioStock server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
