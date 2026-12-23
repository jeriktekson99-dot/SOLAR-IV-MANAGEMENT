/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  Bell,
  Contact,
  FolderKanban,
  LayoutDashboard,
  Lock,
  Menu,
  Package,
  Settings,
  Sun,
  User,
  UserCog,
  X,
} from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { ManageAccountView } from './components/ManageAccountView';
import { ManageCustomerView } from './components/ManageCustomerView';
import { ManageInventoryView } from './components/ManageInventoryView';
import { ManageProjectView } from './components/ManageProjectView';
import { ProductDrawer } from './components/ProductDrawer';
import { SettingsView } from './components/SettingsView';
import { ToastContainer } from './components/ToastContainer';
import { useInventoryStore } from './hooks/useInventoryStore';
import { AppView, InventoryItem, StockStatus, getStockStatus } from './types/inventory';

interface SidebarItem {
  key: string;
  label: string;
  icon: typeof LayoutDashboard;
  view?: AppView;
  matchViews?: AppView[];
  placeholder?: boolean;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    view: 'dashboard',
    matchViews: ['dashboard'],
  },
  {
    key: 'manage-inventory',
    label: 'Manage Inventory',
    icon: Package,
    view: 'inventory',
    matchViews: ['inventory'],
  },
  {
    key: 'manage-customer',
    label: 'Manage Customer',
    icon: Contact,
    placeholder: true,
  },
  {
    key: 'manage-project',
    label: 'Manage Project',
    icon: FolderKanban,
    placeholder: true,
  },
  {
    key: 'manage-account',
    label: 'Manage Account',
    icon: UserCog,
    placeholder: true,
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: Settings,
    view: 'settings',
    matchViews: ['settings'],
  },
];

export default function App() {
  const store = useInventoryStore();

  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared Catalog Filters & Global Search
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | StockStatus>('All');

  // Product Slide-Over Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Reveal thin monochrome scrollbars briefly on active scroll or edge hover
  useEffect(() => {
    const timers = new WeakMap<Element, number>();

    const handleScroll = (event: Event) => {
      const target =
        event.target === document ||
        event.target === document.documentElement ||
        event.target === document.body
          ? document.documentElement
          : event.target instanceof HTMLElement
            ? event.target
            : null;

      if (!target) return;

      target.classList.add('is-scrolling');
      const prevTimer = timers.get(target);
      if (prevTimer) {
        window.clearTimeout(prevTimer);
      }

      const nextTimer = window.setTimeout(() => {
        target.classList.remove('is-scrolling');
      }, 900);
      timers.set(target, nextTimer);
    };

    const handleMouseMove = (event: MouseEvent) => {
      const nearRightEdge = event.clientX >= window.innerWidth - 18;
      document.documentElement.classList.toggle('is-scrollbar-edge', nearRightEdge);
    };

    const handleMouseLeave = () => {
      document.documentElement.classList.remove('is-scrollbar-edge');
    };

    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.documentElement.classList.remove('is-scrolling', 'is-scrollbar-edge');
    };
  }, []);

  const lowStockItems = store.items.filter((i) => {
    const s = getStockStatus(i.currentStock);
    return s === 'Low Stock' || s === 'No Stock';
  });
  const lowStockCount = lowStockItems.length;

  const handleNavigate = (
    view: AppView,
    options?: { stockFilter?: 'Low Stock'; categoryFilter?: string },
  ) => {
    if (view === 'accounts' || view === 'customers' || view === 'projects') return;
    setActiveView(view);
    setMobileMenuOpen(false);
    if (options?.stockFilter) {
      setStatusFilter(options.stockFilter);
      setCategoryFilter('All');
    } else if (options?.categoryFilter) {
      setCategoryFilter(options.categoryFilter);
      setStatusFilter('All');
    }
  };

  const handleOpenAddDrawer = () => {
    setEditingItem(null);
    setDrawerOpen(true);
  };

  const handleOpenEditDrawer = (item: InventoryItem) => {
    setEditingItem(item);
    setDrawerOpen(true);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/25 lg:hidden"
        />
      )}

      {/* Left Collapsible Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-[#F4F5F7] border-r border-[#F1F5F9] flex flex-col transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-64'
        } ${mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 px-4 flex items-center ${
            sidebarCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate('dashboard')}
            title={sidebarCollapsed ? 'HelioStock' : undefined}
            className="flex items-center gap-2.5 text-left focus:outline-none min-w-0"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
              <Sun className="w-4 h-4" />
            </div>
            {!sidebarCollapsed && (
              <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                HelioStock
              </span>
            )}
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="p-1.5 text-slate-500 hover:text-slate-900 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="flex-1 p-3 space-y-1 overflow-y-auto auto-hide-scroll"
        >
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isPlaceholder = Boolean(item.placeholder);
            const isActive = !isPlaceholder && Boolean(item.matchViews?.includes(activeView));

            if (isPlaceholder) {
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-disabled="true"
                  tabIndex={-1}
                  onClick={(e) => e.preventDefault()}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap text-slate-400 opacity-70 cursor-not-allowed select-none ${
                    sidebarCollapsed ? 'justify-center' : 'justify-between'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400" />}
                </button>
              );
            }

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => item.view && handleNavigate(item.view)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  sidebarCollapsed ? 'justify-center' : 'justify-between'
                } ${
                  isActive
                    ? 'bg-[#262626] text-white'
                    : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-slate-500'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </span>

                {!sidebarCollapsed && item.key === 'manage-inventory' && lowStockCount > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums font-semibold ${
                      isActive ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Subtle Sidebar Footer */}
        {!sidebarCollapsed && (
          <div className="px-5 py-3 hidden lg:block">
            <span className="text-xs text-slate-500 truncate block">Admin Warehouse</span>
          </div>
        )}
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#FFFFFF]">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#F1F5F9] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex p-2 -ml-3 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 justify-end">

            {/* Notification Bell Icon (Borderless) */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="Inventory notifications"
                className="relative p-2 rounded-full text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {lowStockCount > 0 && (
                  <span className="sr-only">{lowStockCount} low stock alerts</span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    onClick={() => setNotificationsOpen(false)}
                    className="fixed inset-0 z-30"
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-72 bg-white border border-[#E5E7EB] rounded-xl shadow-lg z-40 overflow-hidden">
                    <div className="px-4 py-3 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#111827]">
                        Stock Alerts ({lowStockCount})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNotificationsOpen(false);
                          handleNavigate('inventory', { stockFilter: 'Low Stock' });
                        }}
                        className="text-[11px] font-medium text-[#374151] hover:text-[#111827]"
                      >
                        View Catalog
                      </button>
                    </div>
                    <div className="divide-y divide-[#E5E7EB] max-h-60 overflow-y-auto">
                      {lowStockItems.length === 0 ? (
                        <p className="p-4 text-xs text-[#6B7280] text-center">
                          All solar items are in stock (above 10).
                        </p>
                      ) : (
                        lowStockItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setNotificationsOpen(false);
                              handleNavigate('inventory', { stockFilter: 'Low Stock' });
                            }}
                            className="w-full px-4 py-2.5 text-left hover:bg-[#F9FAFB] transition-colors flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[#111827] truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] font-mono text-[#6B7280]">{item.sku}</p>
                            </div>
                            <span className="text-xs font-mono tabular-nums font-semibold text-[#111827] shrink-0">
                              {item.currentStock} {item.unit}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Profile Avatar Icon */}
            <div className="flex items-center shrink-0">
              <div
                aria-label="User profile"
                className="w-8 h-8 rounded-full bg-[#262626] text-white flex items-center justify-center shrink-0 select-none"
              >
                <User className="w-4 h-4 text-white" />
              </div>
            </div>
          </div>
        </header>

        {/* Active Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              items={store.items}
              categories={store.categories}
              movements={store.movements}
              onNavigate={handleNavigate}
            />
          )}

          {activeView === 'inventory' && (
            <ManageInventoryView
              items={store.items}
              categories={store.categories}
              warehouseLocations={store.warehouseLocations}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onQuickAdjust={store.quickAdjustStock}
              onEditItem={handleOpenEditDrawer}
              onDeleteItem={store.deleteItem}
              onOpenAdd={handleOpenAddDrawer}
            />
          )}

          {activeView === 'customers' && (
            <ManageCustomerView
              customers={store.customers}
              dispatches={store.dispatches}
              onNavigateHome={(view) => handleNavigate(view)}
              onAddCustomer={store.addCustomer}
              onUpdateCustomer={store.updateCustomer}
              onDeleteCustomer={store.deleteCustomer}
            />
          )}

          {activeView === 'projects' && (
            <ManageProjectView
              projects={store.projects}
              customers={store.customers}
              technicians={store.technicians}
              dispatches={store.dispatches}
              onNavigateHome={(view) => handleNavigate(view)}
              onAddProject={store.addProject}
              onUpdateProject={store.updateProject}
              onDeleteProject={store.deleteProject}
            />
          )}

          {activeView === 'accounts' && (
            <ManageAccountView
              accounts={store.accounts}
              onNavigateHome={(view) => handleNavigate(view)}
              onAddAccount={store.addAccount}
              onUpdateAccount={store.updateAccount}
              onDeleteAccount={store.deleteAccount}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              categories={store.categories}
              unitsOfMeasure={store.unitsOfMeasure}
              warehouseLocations={store.warehouseLocations}
              onNavigateHome={(view) => handleNavigate(view)}
              onAddCategory={store.addCategory}
              onRenameCategory={store.renameCategory}
              onRemoveCategory={store.removeCategory}
              onAddSettingOption={store.addSettingOption}
              onUpdateSettingOption={store.updateSettingOption}
              onRemoveSettingOption={store.removeSettingOption}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Product Slide-Over Drawer */}
      <ProductDrawer
        open={drawerOpen}
        editingItem={editingItem}
        categories={store.categories}
        unitsOfMeasure={store.unitsOfMeasure}
        warehouseLocations={store.warehouseLocations}
        onClose={() => {
          setDrawerOpen(false);
          setEditingItem(null);
        }}
        onSave={(payload) => {
          if (editingItem) {
            store.updateItem(editingItem.id, payload);
          } else {
            store.addItem(payload);
          }
        }}
      />

      {/* Confirmation Toasts */}
      <ToastContainer toasts={store.toasts} onDismiss={store.dismissToast} />
    </div>
  );
}
