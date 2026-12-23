import { FormEvent, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CategoryConfig,
  InventoryItem,
  UnitOfMeasure,
  WarehouseSettingItem,
} from '../types/inventory';

interface ProductDrawerProps {
  open: boolean;
  editingItem: InventoryItem | null;
  categories: CategoryConfig[];
  unitsOfMeasure: WarehouseSettingItem[];
  warehouseLocations: WarehouseSettingItem[];
  onClose: () => void;
  onSave: (payload: {
    name: string;
    categoryId: string;
    brandSpecs: string;
    unit: UnitOfMeasure;
    locationId?: string;
    currentStock: number;
    reorderThreshold: number;
  }) => void;
}

function getUnitOptionValue(label: string): string {
  const match = label.match(/\(([^)]+)\)/);
  return (match ? match[1] : label).trim();
}

export function ProductDrawer({
  open,
  editingItem,
  categories,
  unitsOfMeasure,
  warehouseLocations,
  onClose,
  onSave,
}: ProductDrawerProps) {
  const defaultCategory = categories[0];

  const unitOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: { value: string; label: string }[] = [];
    for (const u of unitsOfMeasure) {
      const value = getUnitOptionValue(u.label);
      if (!value || seen.has(value.toLowerCase())) continue;
      seen.add(value.toLowerCase());
      options.push({ value, label: u.label });
    }
    if (editingItem && !seen.has(editingItem.unit.toLowerCase())) {
      options.push({ value: editingItem.unit, label: editingItem.unit });
    }
    return options;
  }, [unitsOfMeasure, editingItem]);

  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategory?.id ?? '');
  const [brandSpecs, setBrandSpecs] = useState('');
  const [unit, setUnit] = useState<UnitOfMeasure>('pcs');
  const [locationId, setLocationId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingItem) {
      setName(editingItem.name);
      setCategoryId(editingItem.categoryId);
      setBrandSpecs(editingItem.brandSpecs);
      setUnit(editingItem.unit);
      setLocationId(
        editingItem.locationId &&
          warehouseLocations.some((l) => l.id === editingItem.locationId)
          ? editingItem.locationId
          : '',
      );
    } else {
      const cat = categories[0];
      const firstUnit = unitsOfMeasure[0] ? getUnitOptionValue(unitsOfMeasure[0].label) : 'pcs';
      setName('');
      setCategoryId(cat?.id ?? '');
      setBrandSpecs('');
      setUnit(firstUnit);
      setLocationId('');
    }
  }, [open, editingItem, categories, unitsOfMeasure, warehouseLocations]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) {
      setError('Item Name and Category are required.');
      return;
    }

    const selectedCategory = categories.find((c) => c.id === categoryId);

    onSave({
      name: name.trim(),
      categoryId,
      brandSpecs: brandSpecs.trim() || 'Standard specification',
      unit,
      locationId: locationId || undefined,
      currentStock: editingItem ? editingItem.currentStock : 0,
      reorderThreshold: editingItem
        ? editingItem.reorderThreshold
        : (selectedCategory?.defaultReorderThreshold ?? 10),
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E7EB] shadow-xl flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 id="drawer-title" className="text-lg font-semibold text-slate-900">
                  {editingItem ? 'Edit Solar Equipment' : 'Add Solar Equipment'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Solar equipment specifications and inventory details
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-5">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="item-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Item Name
                </label>
                <input
                  id="item-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Jinko Tiger Neo 550W Monocrystalline Panel"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
                />
              </div>

              <div className={editingItem ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : ''}>
                {editingItem && (
                  <div>
                    <span className="block text-xs font-medium text-slate-700 mb-1.5">
                      SKU Code
                    </span>
                    <div className="w-full px-3.5 py-2.5 text-sm font-mono bg-[#F3F4F6] text-slate-500 border border-[#E5E7EB] rounded-lg select-none">
                      {editingItem.sku}
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="item-unit" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Unit of Measure
                  </label>
                  <select
                    id="item-unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
                  >
                    {unitOptions.length === 0 ? (
                      <option value="pcs">pcs</option>
                    ) : (
                      unitOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="item-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  id="item-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
                >
                  {categories.length === 0 ? (
                    <option value="">No categories — add one in Settings</option>
                  ) : (
                    categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="item-location" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Warehouse Location
                </label>
                <select
                  id="item-location"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
                >
                  <option value="">Not assigned</option>
                  {warehouseLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="item-specs" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Brand / Specs
                </label>
                <input
                  id="item-specs"
                  type="text"
                  value={brandSpecs}
                  onChange={(e) => setBrandSpecs(e.target.value)}
                  placeholder="e.g., Deye · 5kW Single-Phase 48V"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E5E7EB] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-slate-400"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-[#E5E7EB] rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  {editingItem ? 'Save Changes' : 'Add to Inventory'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
