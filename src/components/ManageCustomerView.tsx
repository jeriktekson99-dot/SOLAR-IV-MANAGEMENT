import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  AppView,
  CustomerRecord,
  CustomerSiteStatus,
  DispatchRecord,
} from '../types/inventory';
import { formatShortDateTime } from '../utils/format';

interface ManageCustomerViewProps {
  customers: CustomerRecord[];
  dispatches: DispatchRecord[];
  onNavigateHome: (view: AppView) => void;
  onAddCustomer: (payload: {
    name: string;
    siteAddress: string;
    phone: string;
    email: string;
    systemSize: string;
    notes?: string;
    status: CustomerSiteStatus;
  }) => void;
  onUpdateCustomer: (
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
  ) => void;
  onDeleteCustomer: (id: string) => void;
}

const CUSTOMER_PAGE_SIZE = 5;

function getSiteStatusSelectClass(status: CustomerSiteStatus): string {
  switch (status) {
    case 'Active Site':
      return 'bg-blue-50 text-blue-700 border-blue-200 focus:border-blue-400';
    case 'Scheduled':
      return 'bg-amber-50 text-amber-700 border-amber-200 focus:border-amber-400';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 focus:border-emerald-400';
  }
}

function findSiteDispatches(customer: CustomerRecord, dispatches: DispatchRecord[]): DispatchRecord[] {
  const siteParts = customer.siteAddress
    .split(/[·,]/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 4);

  return dispatches.filter((disp) => {
    const dispSite = disp.installationSite.toLowerCase();
    return siteParts.some((part) => dispSite.includes(part) || part.includes(dispSite.split('·')[0].trim()));
  });
}

export function ManageCustomerView({
  customers,
  dispatches,
  onNavigateHome,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}: ManageCustomerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | CustomerSiteStatus>('All');
  const [page, setPage] = useState(1);

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [siteAddress, setSiteAddress] = useState('');
  const [systemSize, setSystemSize] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<CustomerSiteStatus>('Scheduled');

  // View details modal & delete confirm
  const [viewingCustomer, setViewingCustomer] = useState<CustomerRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const totalCustomers = customers.length;
  const activeSitesCount = customers.filter(
    (c) => c.status === 'Active Site' || c.status === 'Scheduled',
  ).length;
  const completedSitesCount = customers.filter((c) => c.status === 'Completed').length;

  const filteredCustomers = customers.filter((c) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.customerCode.toLowerCase().includes(q) ||
      c.name.toLowerCase().includes(q) ||
      c.siteAddress.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.systemSize.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || c.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / CUSTOMER_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCustomers = filteredCustomers.slice(
    (safePage - 1) * CUSTOMER_PAGE_SIZE,
    safePage * CUSTOMER_PAGE_SIZE,
  );

  const openAddDrawer = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setEmail('');
    setSiteAddress('');
    setSystemSize('');
    setNotes('');
    setStatus('Scheduled');
    setDrawerOpen(true);
  };

  const openEditDrawer = (customer: CustomerRecord) => {
    setEditingCustomer(customer);
    setName(customer.name);
    setPhone(customer.phone);
    setEmail(customer.email);
    setSiteAddress(customer.siteAddress);
    setSystemSize(customer.systemSize);
    setNotes(customer.notes ?? '');
    setStatus(customer.status);
    setDrawerOpen(true);
  };

  const handleDrawerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !siteAddress.trim()) return;
    const payload = {
      name,
      siteAddress,
      phone,
      email,
      systemSize,
      notes,
      status,
    };
    if (editingCustomer) {
      onUpdateCustomer(editingCustomer.id, payload);
    } else {
      onAddCustomer(payload);
    }
    setDrawerOpen(false);
    setEditingCustomer(null);
  };

  const linkedDispatches = viewingCustomer
    ? findSiteDispatches(viewingCustomer, dispatches)
    : [];

  return (
    <div className="space-y-6">
      {/* Page Header Row */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-wide uppercase text-[#111827]">
          MANAGE CUSTOMER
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
          <span className="font-medium text-[#111827]">Manage Customer</span>
        </nav>
      </div>

      {/* Top Summary Strip (3 Cards — Quantities Only) */}
      <section aria-label="Customer site summary" className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Total Customers</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {totalCustomers}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Registered customer accounts</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Active Installation Sites</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {activeSitesCount}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Scheduled or undergoing installation</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Completed Sites</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {completedSitesCount}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Completed solar installations</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Customer Directory Table Card */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs overflow-hidden">
        {/* Top Action Row */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={(e) => e.preventDefault()} className="flex items-stretch">
              <div className="relative">
                <label
                  htmlFor="customer-search-input"
                  className="absolute -top-2 left-2.5 px-1 bg-white text-[11px] font-medium text-[#6B7280] leading-none"
                >
                  Search
                </label>
                <input
                  id="customer-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ID, client name, or site..."
                  className="w-56 sm:w-64 h-10 px-3.5 text-sm bg-white border border-[#D1D5DB] rounded-l-md focus:outline-none focus:border-[#262626]"
                />
              </div>
              <button
                type="submit"
                aria-label="Search customers"
                className="w-10 h-10 bg-[#262626] hover:bg-[#374151] text-white rounded-r-md flex items-center justify-center transition-colors shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <select
              aria-label="Filter by site status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | CustomerSiteStatus);
                setPage(1);
              }}
              className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
            >
              <option value="All">All Statuses</option>
              <option value="Active Site">Active Site</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            ADD CUSTOMER
          </button>
        </div>

        {/* Clean Customer Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                <th className="py-3 px-4 whitespace-nowrap">Customer ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Customer Name</th>
                <th className="py-3 px-4">Installation Address / Site</th>
                <th className="py-3 px-4">Contact Details</th>
                <th className="py-3 px-4 whitespace-nowrap">Assigned System Size</th>
                <th className="py-3 px-4 whitespace-nowrap">Site Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {paginatedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm text-[#6B7280]">
                    No matching customer sites found.
                  </td>
                </tr>
              ) : (
                paginatedCustomers.map((customer) => {
                  const isDeleting = confirmDeleteId === customer.id;
                  return (
                    <tr key={customer.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#111827] whitespace-nowrap">
                        {customer.customerCode}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#111827] whitespace-nowrap">
                        {customer.name}
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm text-[#374151] max-w-[240px]">
                        <span className="line-clamp-2">{customer.siteAddress}</span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#4B5563] whitespace-nowrap">
                        <p className="font-mono text-[#111827]">{customer.phone}</p>
                        <p className="text-[#6B7280] mt-0.5">{customer.email}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm font-medium text-[#111827] whitespace-nowrap">
                        {customer.systemSize}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Site status for ${customer.name}`}
                          value={customer.status}
                          onChange={(e) =>
                            onUpdateCustomer(customer.id, {
                              name: customer.name,
                              siteAddress: customer.siteAddress,
                              phone: customer.phone,
                              email: customer.email,
                              systemSize: customer.systemSize,
                              notes: customer.notes,
                              status: e.target.value as CustomerSiteStatus,
                            })
                          }
                          className={`h-8 px-2.5 text-xs font-medium border rounded-md focus:outline-none transition-colors ${getSiteStatusSelectClass(customer.status)}`}
                        >
                          <option value="Active Site" className="bg-white text-[#111827]">
                            Active Site
                          </option>
                          <option value="Scheduled" className="bg-white text-[#111827]">
                            Scheduled
                          </option>
                          <option value="Completed" className="bg-white text-[#111827]">
                            Completed
                          </option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {isDeleting ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteCustomer(customer.id);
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
                              onClick={() => setViewingCustomer(customer)}
                              title="View customer & site dispatches"
                              aria-label={`View ${customer.name}`}
                              className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDrawer(customer)}
                              title="Edit customer"
                              aria-label={`Edit ${customer.name}`}
                              className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(customer.id)}
                              title="Delete customer"
                              aria-label={`Delete ${customer.name}`}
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

        {/* Table Footer */}
        <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-white flex items-center justify-between text-xs text-[#6B7280]">
          <span className="tabular-nums">
            Showing {paginatedCustomers.length} of {filteredCustomers.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous customer page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next customer page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Customer Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-drawer-title"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E7EB] shadow-xl flex flex-col">
            <div className="px-6 py-5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 id="customer-drawer-title" className="text-lg font-semibold text-[#111827]">
                  {editingCustomer ? 'Edit Customer' : 'Add Customer'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Solar installation site details and technical system capacity
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="p-2 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDrawerSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label htmlFor="cust-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Customer Name
                </label>
                <input
                  id="cust-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Daniel Holloway"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="cust-status" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Site Status
                </label>
                <select
                  id="cust-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as CustomerSiteStatus)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                >
                  <option value="Active Site">Active Site</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cust-phone" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Contact Number
                  </label>
                  <input
                    id="cust-phone"
                    type="text"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (512) 555-0148"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  />
                </div>
                <div>
                  <label htmlFor="cust-email" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="cust-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cust-address" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Installation Site Address
                </label>
                <input
                  id="cust-address"
                  type="text"
                  required
                  value={siteAddress}
                  onChange={(e) => setSiteAddress(e.target.value)}
                  placeholder="e.g., Oakridge Residence · 142 Oakridge Terrace, Austin, TX"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="cust-system" className="block text-xs font-medium text-[#374151] mb-1.5">
                  System Capacity (Technical Spec)
                </label>
                <input
                  id="cust-system"
                  type="text"
                  required
                  value={systemSize}
                  onChange={(e) => setSystemSize(e.target.value)}
                  placeholder="e.g., 5.5 kW Hybrid"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="cust-notes" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Site / Mounting Notes (Optional)
                </label>
                <textarea
                  id="cust-notes"
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Roof structure, panel orientation, or conduit access notes..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-[#374151] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md"
                >
                  {editingCustomer ? 'Save Changes' : 'Add Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Detail Modal (Eye Action) */}
      {viewingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-detail-title"
        >
          <div
            onClick={() => setViewingCustomer(null)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 id="customer-detail-title" className="text-base font-semibold text-[#111827]">
                    {viewingCustomer.name}
                  </h3>
                  <span className="font-mono text-xs text-[#6B7280]">
                    {viewingCustomer.customerCode}
                  </span>
                </div>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  {viewingCustomer.systemSize}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingCustomer(null)}
                aria-label="Close customer details"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-[#6B7280]">Installation Address / Site</p>
                  <p className="font-medium text-[#111827] mt-0.5">{viewingCustomer.siteAddress}</p>
                </div>
                <div>
                  <p className="text-xs text-[#6B7280]">Contact Details</p>
                  <p className="font-mono text-xs text-[#111827] mt-0.5">{viewingCustomer.phone}</p>
                  <p className="text-xs text-[#4B5563]">{viewingCustomer.email}</p>
                </div>
              </div>

              {viewingCustomer.notes && (
                <div className="p-3 bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg text-xs text-[#4B5563]">
                  <span className="font-medium text-[#111827]">Site Notes: </span>
                  {viewingCustomer.notes}
                </div>
              )}

              {/* Material Dispatches Issued to This Site */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#374151] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    Material Dispatches Issued to This Site
                  </h4>
                  <span className="text-xs font-mono tabular-nums text-[#6B7280]">
                    {linkedDispatches.length} dispatch{linkedDispatches.length === 1 ? '' : 'es'}
                  </span>
                </div>

                {linkedDispatches.length === 0 ? (
                  <div className="p-4 border border-[#E5E7EB] rounded-lg text-center text-xs text-[#6B7280]">
                    No warehouse material dispatches logged for this site yet.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {linkedDispatches.map((disp) => (
                      <div
                        key={disp.id}
                        className="p-3.5 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono font-semibold text-[#111827]">
                            {disp.dispatchCode}
                          </span>
                          <span className="font-mono tabular-nums text-[#6B7280]">
                            {formatShortDateTime(disp.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-[#4B5563]">
                          Assigned Crew: <span className="font-medium text-[#111827]">{disp.crewLabel}</span> ({disp.technicianName})
                        </p>
                        <ul className="divide-y divide-[#E5E7EB] bg-white border border-[#E5E7EB] rounded-md">
                          {disp.items.map((line) => (
                            <li
                              key={line.itemId}
                              className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="text-[#111827] truncate">{line.itemName}</span>
                              <span className="font-mono tabular-nums font-semibold text-[#111827] shrink-0">
                                {line.quantity} {line.unit}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingCustomer;
                    setViewingCustomer(null);
                    openEditDrawer(target);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#111827] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Edit Customer
                </button>
                <button
                  type="button"
                  onClick={() => setViewingCustomer(null)}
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
