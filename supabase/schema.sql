-- HelioStock Solar Warehouse Inventory — Standalone Supabase / PostgreSQL Schema
-- Copy and paste this entire script into the Supabase SQL Editor and click "Run".
-- Schema only (no pre-template seed data). Safe to re-run: uses IF NOT EXISTS.

-- ============================================================================
-- 1. SETTINGS / LOOKUP TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  default_reorder_threshold INTEGER NOT NULL DEFAULT 10 CHECK (default_reorder_threshold >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.units_of_measure (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.warehouse_locations (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. CORE INVENTORY TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id TEXT PRIMARY KEY,
  sku TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES public.categories (id) ON DELETE RESTRICT,
  brand_specs TEXT NOT NULL DEFAULT 'Standard specification',
  unit TEXT NOT NULL,
  location_id TEXT REFERENCES public.warehouse_locations (id) ON DELETE SET NULL,
  current_stock INTEGER NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  reorder_threshold INTEGER NOT NULL DEFAULT 10 CHECK (reorder_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_category ON public.inventory_items (category_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_location ON public.inventory_items (location_id);

-- Auto-update updated_at when an inventory item changes
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_inventory_items_updated_at ON public.inventory_items;
CREATE TRIGGER trg_inventory_items_updated_at
  BEFORE UPDATE ON public.inventory_items
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('Stock In', 'Stock Out')),
  item_id TEXT REFERENCES public.inventory_items (id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reference_note TEXT NOT NULL DEFAULT '',
  technician_id TEXT,
  technician_name TEXT,
  installation_site TEXT,
  dispatch_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_timestamp ON public.stock_movements (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON public.stock_movements (item_id);

-- ============================================================================
-- 3. OPERATIONS: TECHNICIANS, CUSTOMERS, PROJECTS, DISPATCH HISTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.technicians (
  id TEXT PRIMARY KEY,
  technician_code TEXT UNIQUE,
  name TEXT NOT NULL,
  crew_label TEXT NOT NULL,
  specialty TEXT NOT NULL DEFAULT 'Lead Solar Installer',
  contact TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  availability_status TEXT NOT NULL DEFAULT 'Available'
    CHECK (availability_status IN ('Available', 'On Site', 'Off Duty')),
  assigned_project_id TEXT,
  assigned_project_name TEXT
);

CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  customer_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  site_address TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  system_size TEXT NOT NULL DEFAULT '5.5 kW Hybrid',
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'Scheduled'
    CHECK (status IN ('Active Site', 'Scheduled', 'Completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  project_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  customer_id TEXT REFERENCES public.customers (id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  system_capacity TEXT NOT NULL,
  technician_id TEXT REFERENCES public.technicians (id) ON DELETE SET NULL,
  technician_name TEXT NOT NULL,
  start_date DATE NOT NULL,
  target_completion_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Scheduled'
    CHECK (status IN ('Scheduled', 'In Progress', 'Commissioning', 'Completed')),
  milestone_stage TEXT NOT NULL DEFAULT 'Site Survey'
    CHECK (milestone_stage IN (
      'Site Survey',
      'Design',
      'Permitting',
      'Procurement',
      'Installation',
      'Commissioning',
      'Closure'
    )),
  site_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_customer ON public.projects (customer_id);
CREATE INDEX IF NOT EXISTS idx_projects_technician ON public.projects (technician_id);

CREATE TABLE IF NOT EXISTS public.dispatches (
  id TEXT PRIMARY KEY,
  dispatch_code TEXT NOT NULL UNIQUE,
  technician_id TEXT REFERENCES public.technicians (id) ON DELETE SET NULL,
  technician_name TEXT NOT NULL,
  crew_label TEXT NOT NULL,
  installation_site TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Completed')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS public.dispatch_items (
  id BIGSERIAL PRIMARY KEY,
  dispatch_id TEXT NOT NULL REFERENCES public.dispatches (id) ON DELETE CASCADE,
  item_id TEXT REFERENCES public.inventory_items (id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_dispatch_items_dispatch ON public.dispatch_items (dispatch_id);

-- ============================================================================
-- 4. USER ACCOUNTS (for future Manage Account module)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_accounts (
  id TEXT PRIMARY KEY,
  account_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email_or_username TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Technician')),
  last_active TEXT NOT NULL DEFAULT 'Never',
  status TEXT NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  password_updated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. REPORTING VIEWS (matching app stock & unit-count rules)
-- ============================================================================

-- Stock status rule: >10 = In Stock, 1..10 = Low Stock, 0 = No Stock
CREATE OR REPLACE VIEW public.v_inventory_with_status AS
SELECT
  i.*,
  c.name AS category_name,
  l.label AS warehouse_location,
  CASE
    WHEN i.current_stock <= 0 THEN 'No Stock'
    WHEN i.current_stock <= 10 THEN 'Low Stock'
    ELSE 'In Stock'
  END AS stock_status,
  CASE
    WHEN LOWER(c.name) LIKE '%cable%'
      OR LOWER(c.name) LIKE '%breaker%'
      OR LOWER(TRIM(i.unit)) IN ('meters', 'meter', 'm')
    THEN CASE WHEN i.current_stock > 0 THEN 1 ELSE 0 END
    ELSE i.current_stock
  END AS warehouse_unit_count
FROM public.inventory_items i
LEFT JOIN public.categories c ON c.id = i.category_id
LEFT JOIN public.warehouse_locations l ON l.id = i.location_id;

-- Dashboard "Stock Count by Category" view
CREATE OR REPLACE VIEW public.v_category_stock_summary AS
SELECT
  c.id,
  c.name AS category_name,
  COUNT(v.id)::INTEGER AS total_skus,
  COALESCE(SUM(v.warehouse_unit_count), 0)::INTEGER AS total_units_in_stock,
  COALESCE(SUM(CASE WHEN v.stock_status IN ('Low Stock', 'No Stock') THEN 1 ELSE 0 END), 0)::INTEGER AS low_stock_items,
  CASE
    WHEN COALESCE(SUM(CASE WHEN v.stock_status IN ('Low Stock', 'No Stock') THEN 1 ELSE 0 END), 0) > 0
      THEN 'Needs Restock'
    ELSE 'Healthy'
  END AS status
FROM public.categories c
LEFT JOIN public.v_inventory_with_status v ON v.category_id = c.id
GROUP BY c.id, c.name;

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- RLS is enabled on all tables so data is private by default.
-- Once you configure Supabase Auth, add policies scoped to authenticated users
-- (or specific roles stored in public.user_accounts / JWT claims).

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units_of_measure ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouse_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatch_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_accounts ENABLE ROW LEVEL SECURITY;

-- Example policy template (uncomment and tailor to your auth model before running):
-- CREATE POLICY "Authenticated read inventory"
--   ON public.inventory_items FOR SELECT
--   TO authenticated
--   USING (true);
--
-- CREATE POLICY "Authenticated write inventory"
--   ON public.inventory_items FOR ALL
--   TO authenticated
--   USING (true)
--   WITH CHECK (true);
