import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CategoryConfig,
  InventoryItem,
  StockStatus,
  WarehouseSettingItem,
  getStockStatus,
} from '../types/inventory';
import { StatusBadge } from './StatusBadge';

interface ManageInventoryViewProps {
  items: InventoryItem[];
  categories: CategoryConfig[];
  warehouseLocations: WarehouseSettingItem[];
  searchQuery: string;
  onSearchChange: (value: string) => void;
  categoryFilter: string;
  onCategoryFilterChange: (value: string) => void;
  statusFilter: 'All' | StockStatus;
  onStatusFilterChange: (value: 'All' | StockStatus) => void;
  onQuickAdjust: (id: string, delta: number) => void;
  onEditItem: (item: InventoryItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenAdd: () => void;
}

const CATALOG_PAGE_SIZE = 10;

function formatProductId(id: string, index: number): string {
  const match = id.match(/^item-(\d+)$/);
  if (match) {
    return `PRD-${match[1].padStart(3, '0')}`;
  }
  return `PRD-${String(index + 1).padStart(3, '0')}`;
}

export function ManageInventoryView({
  items,
  categories,
  warehouseLocations,
  searchQuery,
  onSearchChange,
  categoryFilter,
  onCategoryFilterChange,
  statusFilter,
  onStatusFilterChange,
  onQuickAdjust,
  onEditItem,
  onDeleteItem,
  onOpenAdd,
}: ManageInventoryViewProps) {
  // Catalog states
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewingItem, setViewingItem] = useState<InventoryItem | null>(null);
  const [catalogPage, setCatalogPage] = useState(1);
  const [locationFilter, setLocationFilter] = useState('All');

  const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
  const locationMap = new Map(warehouseLocations.map((l) => [l.id, l.label]));

  // Catalog filtering + pagination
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
    const matchesLocation = locationFilter === 'All' || item.locationId === locationFilter;

    return matchesSearch && matchesCategory && matchesStatus && matchesLocation;
  });

  const totalCatalogPages = Math.max(1, Math.ceil(filteredItems.length / CATALOG_PAGE_SIZE));
  const safeCatalogPage = Math.min(catalogPage, totalCatalogPages);
  const paginatedItems = filteredItems.slice(
    (safeCatalogPage - 1) * CATALOG_PAGE_SIZE,
    safeCatalogPage * CATALOG_PAGE_SIZE,
  );

  return (
    <div className="space-y-4">
      {/* Page Heading */}
      <div>
        <h1 className="text-xl font-bold tracking-wide uppercase text-[#111827]">
          MANAGE INVENTORY
        </h1>
      </div>

      {/* Main White Container Card */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs overflow-hidden">
            {/* Top Action Row (Inside White Container) */}
            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {/* Outlined Search Input with Floating Label + Square Charcoal Search Button */}
                <form
                  onSubmit={(e) => e.preventDefault()}
                  className="flex items-stretch"
                >
                  <div className="relative">
                    <label
                      htmlFor="catalog-search-input"
                      className="absolute -top-2 left-2.5 px-1 bg-white text-[11px] font-medium text-[#6B7280] leading-none"
                    >
                      Search
                    </label>
                    <input
                      id="catalog-search-input"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        onSearchChange(e.target.value);
                        setCatalogPage(1);
                      }}
                      placeholder="SKU, item name, or brand..."
                      className="w-56 sm:w-64 h-10 px-3.5 text-sm bg-white border border-[#D1D5DB] rounded-l-md focus:outline-none focus:border-[#262626]"
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Search inventory"
                    className="w-10 h-10 bg-[#262626] hover:bg-[#374151] text-white rounded-r-md flex items-center justify-center transition-colors shrink-0"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </form>

                {/* Category & Status Filters */}
                <select
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => {
                    onCategoryFilterChange(e.target.value);
                    setCatalogPage(1);
                  }}
                  className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
                >
                  <option value="All">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by stock status"
                  value={statusFilter}
                  onChange={(e) => {
                    onStatusFilterChange(e.target.value as 'All' | StockStatus);
                    setCatalogPage(1);
                  }}
                  className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
                >
                  <option value="All">All Statuses</option>
                  <option value="In Stock">In Stock</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="No Stock">No Stock</option>
                </select>

                <select
                  aria-label="Filter by warehouse location"
                  value={locationFilter}
                  onChange={(e) => {
                    setLocationFilter(e.target.value);
                    setCatalogPage(1);
                  }}
                  className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
                >
                  <option value="All">All Locations</option>
                  {warehouseLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </select>

                {(searchQuery ||
                  categoryFilter !== 'All' ||
                  statusFilter !== 'All' ||
                  locationFilter !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchChange('');
                      onCategoryFilterChange('All');
                      onStatusFilterChange('All');
                      setLocationFilter('All');
                      setCatalogPage(1);
                    }}
                    className="text-xs font-medium text-[#4B5563] hover:text-[#111827] px-2 py-2 whitespace-nowrap"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* Right: Solid Dark Charcoal + ADD NEW Button */}
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdd}
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ADD NEW
                </button>
              </div>
            </div>

            {/* Clean Product Data Table (No Cost/Price Columns) */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                    <th className="py-3 px-4 whitespace-nowrap">Product ID</th>
                    <th className="py-3 px-4 whitespace-nowrap">SKU</th>
                    <th className="py-3 px-4">Item Name</th>
                    <th className="py-3 px-4 whitespace-nowrap">Category</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Available Quantity</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-sm">
                  {paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-14 px-6 text-center">
                        <p className="text-sm font-medium text-[#111827]">
                          No matching solar equipment found
                        </p>
                        <p className="text-xs text-[#6B7280] mt-1">
                          Adjust your search or filters, or add a new SKU to the warehouse catalog.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item, idx) => {
                      const categoryName = categoryMap.get(item.categoryId) ?? 'Uncategorized';
                      const status = getStockStatus(item.currentStock, item.reorderThreshold);
                      const isDeleting = confirmDeleteId === item.id;
                      const globalIndex = (safeCatalogPage - 1) * CATALOG_PAGE_SIZE + idx;

                      return (
                        <tr key={item.id} className="hover:bg-[#F9FAFB] transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs text-[#4B5563] whitespace-nowrap">
                            {formatProductId(item.id, globalIndex)}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#111827] whitespace-nowrap">
                            {item.sku}
                          </td>
                          <td className="py-3.5 px-4 max-w-[240px]">
                            <p className="font-medium text-[#111827] leading-snug">{item.name}</p>
                            <p className="text-xs text-[#6B7280] mt-0.5 truncate">{item.brandSpecs}</p>
                          </td>
                          <td className="py-3.5 px-4 text-xs sm:text-sm text-[#4B5563] whitespace-nowrap">
                            {categoryName}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-2">
                              <div className="inline-flex items-center border border-[#E5E7EB] rounded bg-white overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => onQuickAdjust(item.id, -1)}
                                  disabled={item.currentStock <= 0}
                                  title="Decrease by 1"
                                  aria-label={`Decrease ${item.name} stock by 1`}
                                  className="p-1 text-[#4B5563] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onQuickAdjust(item.id, 1)}
                                  title="Increase by 1"
                                  aria-label={`Increase ${item.name} stock by 1`}
                                  className="p-1 text-[#4B5563] hover:bg-[#F3F4F6] border-l border-[#E5E7EB]"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </div>
                              <span
                                className={`font-mono tabular-nums font-semibold ${
                                  status === 'No Stock' ? 'text-[#6B7280]' : 'text-[#111827]'
                                }`}
                              >
                                {item.currentStock.toLocaleString()}
                              </span>
                              <span className="text-xs text-[#6B7280]">{item.unit}</span>
                            </div>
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
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#262626] hover:bg-[#374151] rounded"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 text-xs font-medium text-[#6B7280] hover:text-[#111827]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setViewingItem(item)}
                                  title="View product details"
                                  aria-label={`View ${item.name}`}
                                  className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onEditItem(item)}
                                  title="Edit product"
                                  aria-label={`Edit ${item.name}`}
                                  className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  title="Delete product"
                                  aria-label={`Delete ${item.name}`}
                                  className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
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

            {/* Footer Pagination */}
            <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-white flex items-center justify-between text-xs text-[#6B7280]">
              <span className="tabular-nums">
                Showing {paginatedItems.length} of {filteredItems.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCatalogPage((p) => Math.max(1, p - 1))}
                  disabled={safeCatalogPage <= 1}
                  aria-label="Previous catalog page"
                  className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCatalogPage((p) => Math.min(totalCatalogPages, p + 1))}
                  disabled={safeCatalogPage >= totalCatalogPages}
                  aria-label="Next catalog page"
                  className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

      {/* Product Detail Read-Only Modal (Eye Icon) */}
      {viewingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-detail-title"
        >
          <div
            onClick={() => setViewingItem(null)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-md bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h3 id="product-detail-title" className="text-base font-semibold text-[#111827]">
                  {viewingItem.name}
                </h3>
                <p className="text-xs font-mono text-[#6B7280] mt-0.5">{viewingItem.sku}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                aria-label="Close product details"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#6B7280]">Category</p>
                  <p className="font-medium text-[#111827] mt-0.5">
                    {categoryMap.get(viewingItem.categoryId) ?? 'Uncategorized'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#6B7280]">Unit of Measure</p>
                  <p className="font-mono font-medium text-[#111827] mt-0.5">{viewingItem.unit}</p>
                </div>
              </div>
              <div>
                <p className="text-xs text-[#6B7280]">Warehouse Location</p>
                <p className="font-medium text-[#111827] mt-0.5">
                  {viewingItem.locationId
                    ? (locationMap.get(viewingItem.locationId) ?? 'Not assigned')
                    : 'Not assigned'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#6B7280]">Brand / Specifications</p>
                <p className="font-medium text-[#111827] mt-0.5">{viewingItem.brandSpecs}</p>
              </div>
              <div className="p-3.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg flex flex-col items-center gap-1.5">
                <p className="text-[11px] text-[#6B7280]">Available Quantity</p>
                <p className="font-mono tabular-nums font-semibold text-[#111827]">
                  {viewingItem.currentStock} {viewingItem.unit}
                </p>
                <StatusBadge status={getStockStatus(viewingItem.currentStock)} />
              </div>
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingItem;
                    setViewingItem(null);
                    onEditItem(target);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#111827] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Edit Item
                </button>
                <button
                  type="button"
                  onClick={() => setViewingItem(null)}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#262626] hover:bg-[#374151] rounded-md"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
