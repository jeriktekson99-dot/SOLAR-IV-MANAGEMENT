import { FormEvent, useState } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import {
  AppView,
  CategoryConfig,
  WarehouseSettingItem,
} from '../types/inventory';

type SettingListKey = 'unitsOfMeasure' | 'warehouseLocations';

interface SettingsViewProps {
  categories: CategoryConfig[];
  unitsOfMeasure: WarehouseSettingItem[];
  warehouseLocations: WarehouseSettingItem[];
  onNavigateHome: (view: AppView) => void;
  onAddCategory: (name: string, defaultReorderThreshold: number) => void;
  onRenameCategory: (categoryId: string, nextName: string) => void;
  onRemoveCategory: (categoryId: string) => void;
  onAddSettingOption: (listKey: SettingListKey, label: string, groupTitle: string) => void;
  onUpdateSettingOption: (
    listKey: SettingListKey,
    id: string,
    label: string,
    groupTitle: string,
  ) => void;
  onRemoveSettingOption: (listKey: SettingListKey, id: string, groupTitle: string) => void;
}

type ModalState =
  | { kind: 'category'; mode: 'add' | 'edit'; id?: string; initialValue: string }
  | {
      kind: 'option';
      listKey: SettingListKey;
      groupTitle: string;
      columnLabel: string;
      mode: 'add' | 'edit';
      id?: string;
      initialValue: string;
    }
  | null;

export function SettingsView({
  categories,
  unitsOfMeasure,
  warehouseLocations,
  onNavigateHome,
  onAddCategory,
  onRenameCategory,
  onRemoveCategory,
  onAddSettingOption,
  onUpdateSettingOption,
  onRemoveSettingOption,
}: SettingsViewProps) {
  const [modal, setModal] = useState<ModalState>(null);
  const [inputValue, setInputValue] = useState('');

  const openCategoryModal = (mode: 'add' | 'edit', id?: string, initialValue = '') => {
    setInputValue(initialValue);
    setModal({ kind: 'category', mode, id, initialValue });
  };

  const openOptionModal = (
    listKey: SettingListKey,
    groupTitle: string,
    columnLabel: string,
    mode: 'add' | 'edit',
    id?: string,
    initialValue = '',
  ) => {
    setInputValue(initialValue);
    setModal({ kind: 'option', listKey, groupTitle, columnLabel, mode, id, initialValue });
  };

  const handleModalSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!modal || !inputValue.trim()) return;

    if (modal.kind === 'category') {
      if (modal.mode === 'add') {
        onAddCategory(inputValue, 10);
      } else if (modal.id) {
        onRenameCategory(modal.id, inputValue);
      }
    } else if (modal.kind === 'option') {
      if (modal.mode === 'add') {
        onAddSettingOption(modal.listKey, inputValue, modal.groupTitle);
      } else if (modal.id) {
        onUpdateSettingOption(modal.listKey, modal.id, inputValue, modal.groupTitle);
      }
    }
    setModal(null);
  };

  const optionCards: {
    listKey: SettingListKey;
    title: string;
    columnLabel: string;
    rows: WarehouseSettingItem[];
  }[] = [
    {
      listKey: 'unitsOfMeasure',
      title: 'Units of Measure',
      columnLabel: 'Unit Name',
      rows: unitsOfMeasure,
    },
    {
      listKey: 'warehouseLocations',
      title: 'Warehouse Locations',
      columnLabel: 'Warehouse / Storage Zone',
      rows: warehouseLocations,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Breadcrumb Row */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-wide uppercase text-[#111827]">
          SETTINGS
        </h1>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => onNavigateHome('dashboard')}
            className="text-[#6B7280] hover:text-[#111827] transition-colors"
          >
            Home
          </button>
          <span aria-hidden="true" className="text-[#9CA3AF]">
            /
          </span>
          <span className="font-medium text-[#111827]">Settings</span>
        </nav>
      </div>

      {/* Settings Card Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-stretch">
        {/* Card 1: Product Categories */}
        <section className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 flex items-center justify-between gap-3">
            <h2 className="text-sm font-bold text-[#111827]">Product Categories</h2>
            <button
              type="button"
              onClick={() => openCategoryModal('add')}
              className="px-3.5 py-1.5 rounded-md bg-[#262626] hover:bg-[#374151] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
            >
              ADD
            </button>
          </div>

          <div className="flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                  <th className="py-2.5 px-5">Category Name</th>
                  <th className="py-2.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] text-sm">
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="py-6 px-5 text-center text-xs text-[#6B7280]">
                      No product categories added.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-2.5 px-5 text-[#111827] font-medium">{cat.name}</td>
                      <td className="py-2.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openCategoryModal('edit', cat.id, cat.name)}
                            title={`Edit ${cat.name}`}
                            aria-label={`Edit ${cat.name}`}
                            className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveCategory(cat.id)}
                            title={`Delete ${cat.name}`}
                            aria-label={`Delete ${cat.name}`}
                            className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Cards 2–3: Units of Measure, Warehouse Locations */}
        {optionCards.map((card) => (
          <section
            key={card.listKey}
            className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#111827]">{card.title}</h2>
              <button
                type="button"
                onClick={() => openOptionModal(card.listKey, card.title, card.columnLabel, 'add')}
                className="px-3.5 py-1.5 rounded-md bg-[#262626] hover:bg-[#374151] text-white text-[11px] font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
              >
                ADD
              </button>
            </div>

            <div className="flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                    <th className="py-2.5 px-5">{card.columnLabel}</th>
                    <th className="py-2.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-sm">
                  {card.rows.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="py-6 px-5 text-center text-xs text-[#6B7280]">
                        No entries configured.
                      </td>
                    </tr>
                  ) : (
                    card.rows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F9FAFB] transition-colors">
                        <td className="py-2.5 px-5 text-[#111827] font-medium">{row.label}</td>
                        <td className="py-2.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                openOptionModal(
                                  card.listKey,
                                  card.title,
                                  card.columnLabel,
                                  'edit',
                                  row.id,
                                  row.label,
                                )
                              }
                              title={`Edit ${row.label}`}
                              aria-label={`Edit ${row.label}`}
                              className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemoveSettingOption(card.listKey, row.id, card.title)}
                              title={`Delete ${row.label}`}
                              aria-label={`Delete ${row.label}`}
                              className="p-1.5 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      {/* Minimal Monochrome Add / Edit Modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
        >
          <div
            onClick={() => setModal(null)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-sm bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
              <h3 id="settings-modal-title" className="text-sm font-bold text-[#111827]">
                {modal.kind === 'category'
                  ? modal.mode === 'add'
                    ? 'Add Product Category'
                    : 'Edit Product Category'
                  : modal.mode === 'add'
                    ? `Add ${modal.groupTitle}`
                    : `Edit ${modal.groupTitle}`}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Close modal"
                className="p-1 rounded-md text-[#6B7280] hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="setting-label-input"
                  className="block text-xs font-medium text-[#374151] mb-1.5"
                >
                  {modal.kind === 'category' ? 'Category Name' : modal.columnLabel}
                </label>
                <input
                  id="setting-label-input"
                  type="text"
                  required
                  autoFocus
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
