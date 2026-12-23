import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  AppView,
  CategoryConfig,
  InventoryItem,
  StockMovement,
  getStockStatus,
} from '../types/inventory';
import { formatShortDateTime } from '../utils/format';

interface DashboardViewProps {
  items: InventoryItem[];
  categories: CategoryConfig[];
  movements: StockMovement[];
  onNavigate: (
    view: AppView,
    options?: { stockFilter?: 'Low Stock'; categoryFilter?: string },
  ) => void;
}

const CATEGORY_PAGE_SIZE = 5;
const ACTIVITY_PAGE_SIZE = 5;

function isSingleUnitCountItem(item: InventoryItem, categoryMap: Map<string, string>): boolean {
  const categoryName = (categoryMap.get(item.categoryId) ?? '').toLowerCase();
  const unitLower = item.unit.trim().toLowerCase();
  return (
    categoryName.includes('cable') ||
    categoryName.includes('breaker') ||
    unitLower === 'meters' ||
    unitLower === 'meter' ||
    unitLower === 'm'
  );
}

function getWarehouseUnitCount(item: InventoryItem, categoryMap: Map<string, string>): number {
  if (isSingleUnitCountItem(item, categoryMap)) {
    return item.currentStock > 0 ? 1 : 0;
  }
  return item.currentStock;
}

export function DashboardView({
  items,
  categories,
  movements,
  onNavigate,
}: DashboardViewProps) {
  const [categoryPage, setCategoryPage] = useState(1);
  const [activityPage, setActivityPage] = useState(1);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const totalUnits = items.reduce((sum, item) => sum + getWarehouseUnitCount(item, categoryMap), 0);
  const totalActiveSkus = items.length;
  const lowStockItems = items.filter((item) => {
    const status = getStockStatus(item.currentStock);
    return status === 'Low Stock' || status === 'No Stock';
  });

  // Card 1 data: Stock Count by Category
  const categoryRows = categories.map((cat) => {
    const catItems = items.filter((i) => i.categoryId === cat.id);
    const totalQty = catItems.reduce((sum, i) => sum + getWarehouseUnitCount(i, categoryMap), 0);
    const skuCount = catItems.length;
    const lowCount = catItems.filter((i) => {
      const st = getStockStatus(i.currentStock);
      return st === 'Low Stock' || st === 'No Stock';
    }).length;
    const status: 'Healthy' | 'Needs Restock' = lowCount > 0 ? 'Needs Restock' : 'Healthy';

    return {
      id: cat.id,
      name: cat.name,
      skuCount,
      totalQty,
      lowCount,
      status,
    };
  });

  const totalCategoryPages = Math.max(1, Math.ceil(categoryRows.length / CATEGORY_PAGE_SIZE));
  const safeCategoryPage = Math.min(categoryPage, totalCategoryPages);
  const visibleCategoryRows = categoryRows.slice(
    (safeCategoryPage - 1) * CATEGORY_PAGE_SIZE,
    safeCategoryPage * CATEGORY_PAGE_SIZE,
  );

  // Card 2 data: Recent Inventory Activity
  const totalActivityPages = Math.max(1, Math.ceil(movements.length / ACTIVITY_PAGE_SIZE));
  const safeActivityPage = Math.min(activityPage, totalActivityPages);
  const visibleMovements = movements.slice(
    (safeActivityPage - 1) * ACTIVITY_PAGE_SIZE,
    safeActivityPage * ACTIVITY_PAGE_SIZE,
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#111827] text-balance">
          Warehouse Operations Overview
        </h1>
        <p className="text-sm text-[#4B5563] mt-1">
          Physical solar stock quantities, category stock health, and recent inventory activity.
        </p>
      </div>

      {/* 3-Column Operational KPI Grid (Quantities Only) */}
      <section aria-label="Operational key metrics" className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-medium tracking-wide">Total Units in Warehouse</span>
            <Boxes className="w-4 h-4 text-[#6B7280]" />
          </div>
          <div className="mt-4">
            <p className="text-3xl font-semibold text-[#111827] tabular-nums font-mono">
              {totalUnits.toLocaleString()}
            </p>
            <p className="text-xs text-[#6B7280] mt-1.5">Physical items currently on hand</p>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-medium tracking-wide">Total Active SKUs</span>
            <Layers className="w-4 h-4 text-[#6B7280]" />
          </div>
          <div className="mt-4">
            <p className="text-3xl font-semibold text-[#111827] tabular-nums font-mono">
              {totalActiveSkus}
            </p>
            <p className="text-xs text-[#6B7280] mt-1.5">
              Across {categories.length} solar equipment categories
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('inventory', { stockFilter: 'Low Stock' })}
          className="text-left bg-white border border-[#E5E7EB] hover:border-[#9CA3AF] rounded-xl shadow-2xs p-5 flex flex-col justify-between transition-colors group"
        >
          <div className="flex items-center justify-between text-[#4B5563]">
            <span className="text-xs font-medium tracking-wide">Low Stock Alerts</span>
            <AlertTriangle className="w-4 h-4 text-[#374151]" />
          </div>
          <div className="mt-4">
            <p className="text-3xl font-semibold text-[#111827] tabular-nums font-mono">
              {lowStockItems.length}
            </p>
            <p className="text-xs text-[#6B7280] mt-1.5 flex items-center gap-1 group-hover:text-[#111827]">
              <span>10 or fewer on hand</span>
              <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
            </p>
          </div>
        </button>
      </section>

      {/* Stacked Card 1: Stock Count by Category */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs overflow-hidden">
        <div className="px-6 py-5 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#111827]">Stock Count by Category</h2>
          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="px-4 py-2 rounded-md bg-[#262626] hover:bg-[#374151] text-white text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
          >
            VIEW ALL
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                <th className="py-3 px-6">Category</th>
                <th className="py-3 px-6 text-right">Total SKUs</th>
                <th className="py-3 px-6 text-right">Total Units in Stock</th>
                <th className="py-3 px-6 text-right">Low Stock Items</th>
                <th className="py-3 px-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {visibleCategoryRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-6 text-center text-sm text-[#6B7280]">
                    No inventory categories configured.
                  </td>
                </tr>
              ) : (
                visibleCategoryRows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onNavigate('inventory', { categoryFilter: row.id })}
                    className="hover:bg-[#F9FAFB] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-[#111827] whitespace-nowrap">
                      {row.name}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#374151] whitespace-nowrap">
                      {row.skuCount}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-[#111827] whitespace-nowrap">
                      {row.totalQty.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-[#374151] whitespace-nowrap">
                      {row.lowCount}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          row.status === 'Healthy'
                            ? 'bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]'
                            : 'bg-[#262626] text-white border border-[#262626]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Row */}
        <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-white flex items-center justify-between text-xs text-[#6B7280]">
          <span className="tabular-nums">
            Showing {visibleCategoryRows.length} of {categoryRows.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryPage((p) => Math.max(1, p - 1))}
              disabled={safeCategoryPage <= 1}
              aria-label="Previous category page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setCategoryPage((p) => Math.min(totalCategoryPages, p + 1))}
              disabled={safeCategoryPage >= totalCategoryPages}
              aria-label="Next category page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Stacked Card 2: Recent Inventory Activity */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs overflow-hidden">
        <div className="px-6 py-5 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#111827]">Recent Inventory Activity</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                <th className="py-3 px-6">Activity ID</th>
                <th className="py-3 px-6">Product Name</th>
                <th className="py-3 px-6">Movement Type</th>
                <th className="py-3 px-6 text-right">Quantity</th>
                <th className="py-3 px-6">Technician / Notes</th>
                <th className="py-3 px-6 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {visibleMovements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-6 text-center text-sm text-[#6B7280]">
                    No stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                visibleMovements.map((mov) => {
                  const isStockIn = mov.type === 'Stock In';
                  return (
                    <tr key={mov.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-[#4B5563] whitespace-nowrap">
                        {mov.id.toUpperCase()}
                      </td>
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-[#111827] leading-snug">{mov.itemName}</p>
                        <p className="text-xs font-mono text-[#6B7280] mt-0.5">{mov.sku}</p>
                      </td>
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                            isStockIn
                              ? 'bg-[#F3F4F6] text-[#111827] border border-[#D1D5DB]'
                              : 'bg-[#262626] text-white border border-[#262626]'
                          }`}
                        >
                          {mov.type}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums font-semibold text-[#111827]">
                          {isStockIn ? '+' : '-'}
                          {mov.quantity.toLocaleString()}
                        </span>{' '}
                        <span className="text-xs text-[#6B7280]">{mov.unit}</span>
                      </td>
                      <td className="py-3.5 px-6 text-xs text-[#4B5563] max-w-[280px]">
                        {mov.technicianName && (
                          <p className="font-medium text-[#111827] truncate">{mov.technicianName}</p>
                        )}
                        <p className="text-[#6B7280] truncate">{mov.referenceNote}</p>
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs font-mono tabular-nums text-[#4B5563] whitespace-nowrap">
                        {formatShortDateTime(mov.timestamp)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer Row */}
        <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-white flex items-center justify-between text-xs text-[#6B7280]">
          <span className="tabular-nums">
            Showing {visibleMovements.length} of {movements.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
              disabled={safeActivityPage <= 1}
              aria-label="Previous activity page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setActivityPage((p) => Math.min(totalActivityPages, p + 1))}
              disabled={safeActivityPage >= totalActivityPages}
              aria-label="Next activity page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
