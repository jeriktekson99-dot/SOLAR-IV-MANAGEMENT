import { FormEvent, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Minus,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import {
  AccountRole,
  AccountStatus,
  AppView,
  UserAccountRecord,
} from '../types/inventory';

type AccountTab = 'users' | 'permissions';

interface ManageAccountViewProps {
  accounts: UserAccountRecord[];
  onNavigateHome: (view: AppView) => void;
  onAddAccount: (payload: {
    fullName: string;
    emailOrUsername: string;
    role: AccountRole;
    status: AccountStatus;
    hasPasswordUpdate?: boolean;
  }) => void;
  onUpdateAccount: (
    id: string,
    payload: {
      fullName: string;
      emailOrUsername: string;
      role: AccountRole;
      status: AccountStatus;
      hasPasswordUpdate?: boolean;
    },
  ) => void;
  onDeleteAccount: (id: string) => void;
}

interface RolePermissionRow {
  moduleName: string;
  category: string;
  adminAccess: string;
  technicianAccess: string;
  technicianAllowed: boolean;
}

const ACCOUNT_PAGE_SIZE = 5;

const ROLE_PERMISSION_MATRIX: RolePermissionRow[] = [
  {
    moduleName: 'Dashboard',
    category: 'Operations Overview',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Inventory',
    category: 'Catalog & Stock Levels',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Stock Dispatches',
    category: 'Warehouse Issue & Logs',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Customer',
    category: 'Site Directory',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Project',
    category: 'Installation Tracking',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Project Planning',
    category: 'Milestone Execution Grid',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Estimates',
    category: 'Bill of Materials (BOM)',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Employee',
    category: 'Personnel Records',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Technicians',
    category: 'Crew & Dispatch Assignment',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Reports',
    category: 'Operational Stock & Dispatch',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Manage Account',
    category: 'Credentials & Role Control',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Settings',
    category: 'Warehouse Configuration',
    adminAccess: 'Full Access',
    technicianAccess: 'No Access',
    technicianAllowed: false,
  },
  {
    moduleName: 'Assigned Material Dispatch Lists',
    category: 'Technician Portal (Phase 2 Ready)',
    adminAccess: 'Full Oversight',
    technicianAccess: 'View Only (Assigned)',
    technicianAllowed: true,
  },
  {
    moduleName: 'Confirm Material Receipt',
    category: 'Technician Portal (Phase 2 Ready)',
    adminAccess: 'Full Oversight',
    technicianAccess: 'View & Confirm Receipt',
    technicianAllowed: true,
  },
  {
    moduleName: 'Assigned Project Tasks',
    category: 'Technician Portal (Phase 2 Ready)',
    adminAccess: 'Full Oversight',
    technicianAccess: 'View Only (Assigned)',
    technicianAllowed: true,
  },
];

export function ManageAccountView({
  accounts,
  onNavigateHome,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
}: ManageAccountViewProps) {
  const [activeTab, setActiveTab] = useState<AccountTab>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | AccountRole>('All');
  const [page, setPage] = useState(1);

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<UserAccountRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [role, setRole] = useState<AccountRole>('Technician');
  const [tempPassword, setTempPassword] = useState('');
  const [status, setStatus] = useState<AccountStatus>('Active');

  // View details modal & inline delete state
  const [viewingAccount, setViewingAccount] = useState<UserAccountRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredAccounts = accounts.filter((acc) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      acc.accountCode.toLowerCase().includes(q) ||
      acc.fullName.toLowerCase().includes(q) ||
      acc.emailOrUsername.toLowerCase().includes(q) ||
      acc.role.toLowerCase().includes(q) ||
      acc.status.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'All' || acc.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / ACCOUNT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedAccounts = filteredAccounts.slice(
    (safePage - 1) * ACCOUNT_PAGE_SIZE,
    safePage * ACCOUNT_PAGE_SIZE,
  );

  const openAddDrawer = () => {
    setEditingAccount(null);
    setFullName('');
    setEmailOrUsername('');
    setRole('Technician');
    setTempPassword('');
    setStatus('Active');
    setDrawerOpen(true);
  };

  const openEditDrawer = (account: UserAccountRecord) => {
    setEditingAccount(account);
    setFullName(account.fullName);
    setEmailOrUsername(account.emailOrUsername);
    setRole(account.role);
    setTempPassword('');
    setStatus(account.status);
    setDrawerOpen(true);
  };

  const handleDrawerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !emailOrUsername.trim()) return;

    const payload = {
      fullName,
      emailOrUsername,
      role,
      status,
      hasPasswordUpdate: tempPassword.trim().length > 0,
    };

    if (editingAccount) {
      onUpdateAccount(editingAccount.id, payload);
    } else {
      onAddAccount(payload);
    }
    setTempPassword('');
    setDrawerOpen(false);
    setEditingAccount(null);
  };

  return (
    <div className="space-y-4">
      {/* Page Header Row */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-wide uppercase text-[#111827]">
          MANAGE ACCOUNT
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
          <span className="font-medium text-[#111827]">Manage Account</span>
        </nav>
      </div>

      {/* Folder-Style Sub-Navigation Tabs + White Container */}
      <div>
        <div role="tablist" aria-label="Account and access views" className="flex items-end gap-1.5">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            onClick={() => setActiveTab('users')}
            className={`px-5 py-2.5 text-sm rounded-t-lg border-t border-x transition-colors whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-white text-[#111827] font-semibold border-[#E5E7EB] relative z-10 -mb-px pb-[11px]'
                : 'bg-[#E5E7EB] text-[#6B7280] font-medium border-[#E5E7EB] hover:text-[#111827] hover:bg-[#D1D5DB]/70'
            }`}
          >
            User Accounts
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'permissions'}
            onClick={() => setActiveTab('permissions')}
            className={`px-5 py-2.5 text-sm rounded-t-lg border-t border-x transition-colors whitespace-nowrap ${
              activeTab === 'permissions'
                ? 'bg-white text-[#111827] font-semibold border-[#E5E7EB] relative z-10 -mb-px pb-[11px]'
                : 'bg-[#E5E7EB] text-[#6B7280] font-medium border-[#E5E7EB] hover:text-[#111827] hover:bg-[#D1D5DB]/70'
            }`}
          >
            Role Permissions
          </button>
        </div>

        {/* Main White Container Card */}
        <div className="bg-white border border-[#E5E7EB] rounded-b-xl rounded-tr-xl shadow-2xs overflow-hidden">
          {activeTab === 'users' ? (
            <>
              {/* Top Action Row */}
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <form onSubmit={(e) => e.preventDefault()} className="flex items-stretch">
                    <div className="relative">
                      <label
                        htmlFor="account-search-input"
                        className="absolute -top-2 left-2.5 px-1 bg-white text-[11px] font-medium text-[#6B7280] leading-none"
                      >
                        Search
                      </label>
                      <input
                        id="account-search-input"
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setPage(1);
                        }}
                        placeholder="ID, name, or username..."
                        className="w-56 sm:w-64 h-10 px-3.5 text-sm bg-white border border-[#D1D5DB] rounded-l-md focus:outline-none focus:border-[#262626]"
                      />
                    </div>
                    <button
                      type="submit"
                      aria-label="Search accounts"
                      className="w-10 h-10 bg-[#262626] hover:bg-[#374151] text-white rounded-r-md flex items-center justify-center transition-colors shrink-0"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  </form>

                  <select
                    aria-label="Filter by assigned role"
                    value={roleFilter}
                    onChange={(e) => {
                      setRoleFilter(e.target.value as 'All' | AccountRole);
                      setPage(1);
                    }}
                    className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
                  >
                    <option value="All">All Roles</option>
                    <option value="Admin">Admin</option>
                    <option value="Technician">Technician</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={openAddDrawer}
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  ADD ACCOUNT
                </button>
              </div>

              {/* Clean User Accounts Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                      <th className="py-3 px-4 whitespace-nowrap">Account ID</th>
                      <th className="py-3 px-4 whitespace-nowrap">Full Name</th>
                      <th className="py-3 px-4">Email / Username</th>
                      <th className="py-3 px-4 whitespace-nowrap">Assigned Role</th>
                      <th className="py-3 px-4 whitespace-nowrap">Last Active</th>
                      <th className="py-3 px-4 whitespace-nowrap">Account Status</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-sm">
                    {paginatedAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 px-6 text-center text-sm text-[#6B7280]">
                          No matching user accounts found.
                        </td>
                      </tr>
                    ) : (
                      paginatedAccounts.map((acc) => {
                        const isDeleting = confirmDeleteId === acc.id;
                        return (
                          <tr key={acc.id} className="hover:bg-[#F9FAFB] transition-colors">
                            <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#111827] whitespace-nowrap">
                              {acc.accountCode}
                            </td>
                            <td className="py-3.5 px-4 font-medium text-[#111827] whitespace-nowrap">
                              {acc.fullName}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-[#4B5563]">
                              {acc.emailOrUsername}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  acc.role === 'Admin'
                                    ? 'bg-[#262626] text-white'
                                    : 'bg-[#E5E7EB] text-[#262626]'
                                }`}
                              >
                                {acc.role}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-xs sm:text-sm text-[#4B5563] whitespace-nowrap">
                              {acc.lastActive}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  acc.status === 'Active'
                                    ? 'bg-[#F3F4F6] text-[#111827] border border-[#D1D5DB]'
                                    : 'bg-white text-[#6B7280] border border-[#E5E7EB]'
                                }`}
                              >
                                {acc.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {isDeleting ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteAccount(acc.id);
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
                                    onClick={() => setViewingAccount(acc)}
                                    title="View account credentials & role access"
                                    aria-label={`View ${acc.fullName}`}
                                    className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditDrawer(acc)}
                                    title="Edit account"
                                    aria-label={`Edit ${acc.fullName}`}
                                    className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(acc.id)}
                                    title="Delete account"
                                    aria-label={`Delete ${acc.fullName}`}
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
                  Showing {paginatedAccounts.length} of {filteredAccounts.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={safePage <= 1}
                    aria-label="Previous accounts page"
                    className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage >= totalPages}
                    aria-label="Next accounts page"
                    className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* Tab 2: Role Permissions Read-Only Matrix */
            <div>
              <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5E7EB]">
                <div>
                  <h2 className="text-base font-semibold text-[#111827] flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#374151]" />
                    Role-Based Module Access Matrix
                  </h2>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Read-only permission comparison between Phase 1 Admin ERP modules and Phase 2 Technician Portal views.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#262626] text-white">
                    Admin: Full Access
                  </span>
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#E5E7EB] text-[#262626]">
                    Technician: Phase 2 Ready
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                      <th className="py-3 px-6">System Module / Capability</th>
                      <th className="py-3 px-4">Access Scope</th>
                      <th className="py-3 px-4 text-center whitespace-nowrap">Admin Role</th>
                      <th className="py-3 px-6 text-center whitespace-nowrap">
                        Technician Role (Phase 2)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB] text-sm">
                    {ROLE_PERMISSION_MATRIX.map((row) => (
                      <tr key={row.moduleName} className="hover:bg-[#F9FAFB] transition-colors">
                        <td className="py-3 px-6 font-medium text-[#111827]">
                          {row.moduleName}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#6B7280]">{row.category}</td>
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#262626] text-white">
                            <Check className="w-3 h-3" />
                            {row.adminAccess}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-center whitespace-nowrap">
                          {row.technicianAllowed ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E5E7EB] text-[#111827]">
                              <Check className="w-3 h-3" />
                              {row.technicianAccess}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-white text-[#9CA3AF] border border-[#E5E7EB]">
                              <Minus className="w-3 h-3" />
                              {row.technicianAccess}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Account Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-drawer-title"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E7EB] shadow-xl flex flex-col">
            <div className="px-6 py-5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 id="account-drawer-title" className="text-lg font-semibold text-[#111827]">
                  {editingAccount ? 'Edit User Account' : 'Add User Account'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  System login credentials and role-based access assignment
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
                <label htmlFor="acc-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Full Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Alex Rivera"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="acc-email" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Email / Login Username
                </label>
                <input
                  id="acc-email"
                  type="text"
                  required
                  value={emailOrUsername}
                  onChange={(e) => setEmailOrUsername(e.target.value)}
                  placeholder="e.g., alex.rivera@solartechenergy.local"
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="acc-role" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Role
                </label>
                <select
                  id="acc-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as AccountRole)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                >
                  <option value="Admin">Admin</option>
                  <option value="Technician">Technician</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="acc-password"
                  className="block text-xs font-medium text-[#374151] mb-1.5"
                >
                  {editingAccount
                    ? 'Reset Password (Optional)'
                    : 'Temporary Password'}
                </label>
                <input
                  id="acc-password"
                  type="password"
                  required={!editingAccount}
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  placeholder={
                    editingAccount
                      ? 'Leave blank to keep existing password'
                      : 'Assign temporary login password'
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="acc-status" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Account Status
                </label>
                <select
                  id="acc-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AccountStatus)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                >
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                </select>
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
                  {editingAccount ? 'Save Changes' : 'Add Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Account Detail Modal (Eye Action) */}
      {viewingAccount && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-detail-title"
        >
          <div
            onClick={() => setViewingAccount(null)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-lg bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 id="account-detail-title" className="text-base font-semibold text-[#111827]">
                    {viewingAccount.fullName}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#4B5563]">
                    {viewingAccount.accountCode}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      viewingAccount.role === 'Admin'
                        ? 'bg-[#262626] text-white'
                        : 'bg-[#E5E7EB] text-[#262626]'
                    }`}
                  >
                    {viewingAccount.role}
                  </span>
                </div>
                <p className="font-mono text-xs text-[#4B5563] mt-0.5">
                  {viewingAccount.emailOrUsername}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingAccount(null)}
                aria-label="Close account summary"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4 p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg text-xs">
                <div>
                  <p className="text-[#6B7280]">Account Status</p>
                  <p className="font-semibold text-[#111827] mt-0.5">{viewingAccount.status}</p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Last Active</p>
                  <p className="font-medium text-[#111827] mt-0.5">{viewingAccount.lastActive}</p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Credential Status</p>
                  <p className="font-medium text-[#111827] mt-0.5">
                    {viewingAccount.passwordUpdatedAt
                      ? 'Temporary / Reset Password Set'
                      : 'Active Login Credentials'}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Portal Access Scope</p>
                  <p className="font-medium text-[#111827] mt-0.5">
                    {viewingAccount.role === 'Admin'
                      ? 'Full ERP Administration'
                      : 'Phase 2 Field Dispatch View'}
                  </p>
                </div>
              </div>

              <div className="p-4 border border-[#E5E7EB] rounded-lg space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                  Assigned Role Permissions
                </p>
                {viewingAccount.role === 'Admin' ? (
                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Full access to Dashboard, Manage Inventory, Stock Dispatches, Manage Customer,
                    Manage Project, Project Planning, Manage Estimates, Manage Employee, Manage
                    Technicians, Reports, Manage Account, and Settings.
                  </p>
                ) : (
                  <p className="text-xs text-[#4B5563] leading-relaxed">
                    Phase 2 Ready — View-only access to assigned Material Dispatch Lists, Confirm
                    Material Receipt, and Assigned Project Tasks.
                  </p>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingAccount;
                    setViewingAccount(null);
                    openEditDrawer(target);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#111827] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Edit Account
                </button>
                <button
                  type="button"
                  onClick={() => setViewingAccount(null)}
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
