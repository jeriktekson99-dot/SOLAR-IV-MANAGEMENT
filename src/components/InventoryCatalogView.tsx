import { useState } from 'react';
import { Minus, Pencil, Plus, Search, Trash2, ArrowDownLeft } from 'lucide-react';
import {
  CategoryConfig,
  InventoryItem,
  StockStatus,
  getStockStatus,
} from '../types/inventory';
import { StatusBadge } from './StatusBadge';

interface InventoryCatalogViewProps {
  items: InventoryItem[];
  categories: CategoryConfig[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: 'All' | StockStatus;
  onStatusFilterChange: (value: 'All' | StockStatus) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  onQuickAdjust: (id: string, delta: number) => void;
  onEditItem: (item: InventoryItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenAdd: () => void;
  onOpenRestockForItem: (itemId: string) => void;
  onOpenMovements: () => void;
}

export function InventoryCatalogView({
  items,
  categories,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onQuickAdjust,
  onEditItem,
  onDeleteItem,
  onOpenAdd,
  onOpenRestockForItem,
  onOpenMovements,
}: InventoryCatalogViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));

  const filteredItems = items.filter((item) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.sku.toLowerCase().includes(query) ||
      item.brandSpecs.toLowerCase().includes(query);

    const matchesCategory = categoryFilter === 'All' || item.categoryId === categoryFilter;
    const status = getStockStatus(item.currentStock, item.reorderThreshold);
    const matchesStatus = statusFilter === 'All' || status === statusFilter;

    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Master Inventory Catalog
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track physical quantities, reorder thresholds, and specifications across warehouse SKUs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
          <div className="inline-flex items-center p-1 bg-[#F8FAFC] border border-[#E5E7EB] rounded-lg">
            <button
              type="button"
              className="px-3 py-1.5 text-xs font-medium rounded-md bg-white text-slate-900 border border-[#E5E7EB] shadow-2xs whitespace-nowrap"
            >
              Inventory Catalog
            </button>
            <button
              type="button"
              onClick={onOpenMovements}
              className="px-3 py-1.5 text-xs font-medium rounded-md text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              Stock & Dispatch
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Solar Product
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-[#F8FAFC] border border-[#E5E7EB] rounded-xl p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by SKU, item name, or brand specs..."
            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-category" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Category
            </label>
            <select
              id="filter-category"
              value={categoryFilter}
              onChange={(e) => onCategoryFilterChange(e.target.value)}
              className="px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              <option value="All">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="filter-status" className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Stock Status
            </label>
            <select
              id="filter-status"
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as 'All' | StockStatus)}
              className="px-3 py-2 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              <option value="All">All</option>
              <option value="In Stock">In Stock</option>
              <option value="Low Stock">Low Stock</option>
              <option value="No Stock">No Stock</option>
            </select>
          </div>

          {(searchQuery || categoryFilter !== 'All' || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onCategoryFilterChange('All');
                onStatusFilterChange('All');
              }}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-2 whitespace-nowrap"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E5E7EB] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Item / SKU</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Brand / Specs</th>
                <th className="py-3 px-4 text-right">Current Stock</th>
                <th className="py-3 px-4 text-right">Min. Reorder Level</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 px-6 text-center">
                    <p className="text-sm font-medium text-slate-800">No matching solar equipment found</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Adjust your search or category filters, or add a new SKU to the warehouse catalog.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAdd}
                      className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add New Item
                    </button>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const status = getStockStatus(item.currentStock, item.reorderThreshold);
                  const categoryName = categoryMap.get(item.categoryId) ?? 'Uncategorized';
                  const isDeleting = confirmDeleteId === item.id;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/75 transition-colors">
                      <td className="py-3.5 px-4 max-w-[260px]">
                        <p className="font-medium text-slate-900 leading-snug">{item.name}</p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">{item.sku}</p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {categoryName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 max-w-[220px]">
                        <span className="line-clamp-2 text-xs sm:text-sm">{item.brandSpecs}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {item.currentStock.toLocaleString()}
                        </span>{' '}
                        <span className="text-xs text-slate-500">{item.unit}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <span className="font-mono tabular-nums text-slate-600">
                          {item.reorderThreshold.toLocaleString()}
                        </span>{' '}
                        <span className="text-xs text-slate-400">{item.unit}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusBadge status={status} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isDeleting ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteItem(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-md"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <div className="inline-flex items-center border border-[#E5E7EB] rounded-lg bg-white overflow-hidden mr-1">
                              <button
                                type="button"
                                onClick={() => onQuickAdjust(item.id, -1)}
                                disabled={item.currentStock <= 0}
                                title="Decrease stock by 1"
                                aria-label={`Decrease ${item.name} stock by 1`}
                                className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onQuickAdjust(item.id, 1)}
                                title="Increase stock by 1"
                                aria-label={`Increase ${item.name} stock by 1`}
                                className="p-1.5 text-slate-600 hover:bg-slate-100 border-l border-[#E5E7EB] transition-colors"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => onOpenRestockForItem(item.id)}
                              title="Log Restock Delivery"
                              aria-label={`Restock ${item.name}`}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <ArrowDownLeft className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onEditItem(item)}
                              title="Edit product"
                              aria-label={`Edit ${item.name}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="Delete product"
                              aria-label={`Delete ${item.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E5E7EB] flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing {filteredItems.length} of {items.length} active SKUs
          </span>
          <span className="tabular-nums font-mono">
            Total visible units:{' '}
            {filteredItems.reduce((sum, i) => sum + i.currentStock, 0).toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
