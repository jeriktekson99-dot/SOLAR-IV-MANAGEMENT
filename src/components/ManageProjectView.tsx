import { FormEvent, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FolderKanban,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  AppView,
  CustomerRecord,
  DispatchRecord,
  ExecutionMilestoneStage,
  ProjectRecord,
  ProjectStatus,
  Technician,
} from '../types/inventory';
import { formatDateOnly, formatShortDateTime } from '../utils/format';

interface ManageProjectViewProps {
  projects: ProjectRecord[];
  customers: CustomerRecord[];
  technicians: Technician[];
  dispatches: DispatchRecord[];
  onNavigateHome: (view: AppView) => void;
  onAddProject: (payload: {
    name: string;
    customerId: string;
    systemCapacity: string;
    technicianId: string;
    startDate: string;
    targetCompletionDate: string;
    status: ProjectStatus;
    milestoneStage: ExecutionMilestoneStage;
  }) => void;
  onUpdateProject: (
    id: string,
    payload: {
      name: string;
      customerId: string;
      systemCapacity: string;
      technicianId: string;
      startDate: string;
      targetCompletionDate: string;
      status: ProjectStatus;
      milestoneStage: ExecutionMilestoneStage;
    },
  ) => void;
  onDeleteProject: (id: string) => void;
}

const PROJECT_PAGE_SIZE = 5;

function getProjectStatusSelectClass(status: ProjectStatus): string {
  switch (status) {
    case 'Scheduled':
      return 'bg-amber-50 text-amber-700 border-amber-200 focus:border-amber-400';
    case 'In Progress':
      return 'bg-blue-50 text-blue-700 border-blue-200 focus:border-blue-400';
    case 'Commissioning':
      return 'bg-violet-50 text-violet-700 border-violet-200 focus:border-violet-400';
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 focus:border-emerald-400';
  }
}

const EXECUTION_STAGES: ExecutionMilestoneStage[] = [
  'Site Survey',
  'Design',
  'Permitting',
  'Procurement',
  'Installation',
  'Commissioning',
  'Closure',
];

function findProjectDispatches(project: ProjectRecord, dispatches: DispatchRecord[]): DispatchRecord[] {
  const ref = (project.siteReference || project.name.split(' ')[0] || '').toLowerCase().trim();
  const projectWords = project.name.toLowerCase();
  return dispatches.filter((disp) => {
    const dispSite = disp.installationSite.toLowerCase();
    if (ref && ref.length >= 4 && dispSite.includes(ref)) return true;
    const sitePrefix = dispSite.split('·')[0]?.trim();
    return Boolean(sitePrefix && sitePrefix.length >= 4 && projectWords.includes(sitePrefix));
  });
}

export function ManageProjectView({
  projects,
  customers,
  technicians,
  dispatches,
  onNavigateHome,
  onAddProject,
  onUpdateProject,
  onDeleteProject,
}: ManageProjectViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ProjectStatus>('All');
  const [page, setPage] = useState(1);

  // Slide-over drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectRecord | null>(null);
  const [name, setName] = useState('');
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? '');
  const [systemCapacity, setSystemCapacity] = useState('');
  const [technicianId, setTechnicianId] = useState(technicians[0]?.id ?? '');
  const [startDate, setStartDate] = useState('2026-12-05');
  const [targetCompletionDate, setTargetCompletionDate] = useState('2026-12-20');
  const [status, setStatus] = useState<ProjectStatus>('Scheduled');
  const [milestoneStage, setMilestoneStage] = useState<ExecutionMilestoneStage>('Site Survey');

  // View details modal & delete confirm
  const [viewingProject, setViewingProject] = useState<ProjectRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Operational KPIs
  const totalProjects = projects.length;
  const inProgressCount = projects.filter(
    (p) => p.status === 'In Progress' || p.status === 'Commissioning',
  ).length;
  const pendingMaterialCount = projects.filter(
    (p) => p.status !== 'Completed' && findProjectDispatches(p, dispatches).length === 0,
  ).length;
  const completedCount = projects.filter((p) => p.status === 'Completed').length;

  const filteredProjects = projects.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.projectCode.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.customerName.toLowerCase().includes(q) ||
      p.technicianName.toLowerCase().includes(q) ||
      p.systemCapacity.toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / PROJECT_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedProjects = filteredProjects.slice(
    (safePage - 1) * PROJECT_PAGE_SIZE,
    safePage * PROJECT_PAGE_SIZE,
  );

  const openAddDrawer = () => {
    const defaultCust = customers[0];
    setEditingProject(null);
    setName('');
    setCustomerId(defaultCust?.id ?? '');
    setSystemCapacity(defaultCust?.systemSize ?? '5.5 kW Hybrid');
    setTechnicianId(technicians.find((t) => t.active)?.id ?? technicians[0]?.id ?? '');
    setStartDate('2026-12-05');
    setTargetCompletionDate('2026-12-20');
    setStatus('Scheduled');
    setMilestoneStage('Site Survey');
    setDrawerOpen(true);
  };

  const openEditDrawer = (project: ProjectRecord) => {
    setEditingProject(project);
    setName(project.name);
    setCustomerId(project.customerId);
    setSystemCapacity(project.systemCapacity);
    setTechnicianId(project.technicianId);
    setStartDate(project.startDate);
    setTargetCompletionDate(project.targetCompletionDate);
    setStatus(project.status);
    setMilestoneStage(project.milestoneStage);
    setDrawerOpen(true);
  };

  const handleCustomerChange = (nextCustId: string) => {
    setCustomerId(nextCustId);
    if (!editingProject) {
      const found = customers.find((c) => c.id === nextCustId);
      if (found) {
        setSystemCapacity(found.systemSize);
      }
    }
  };

  const handleDrawerSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name,
      customerId: customerId || customers[0]?.id || '',
      systemCapacity,
      technicianId: technicianId || technicians[0]?.id || '',
      startDate,
      targetCompletionDate,
      status,
      milestoneStage,
    };
    if (editingProject) {
      onUpdateProject(editingProject.id, payload);
    } else {
      onAddProject(payload);
    }
    setDrawerOpen(false);
    setEditingProject(null);
  };

  const linkedDispatches = viewingProject
    ? findProjectDispatches(viewingProject, dispatches)
    : [];

  return (
    <div className="space-y-6">
      {/* Page Header Row */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold tracking-wide uppercase text-[#111827]">
          MANAGE PROJECT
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
          <span className="font-medium text-[#111827]">Manage Project</span>
        </nav>
      </div>

      {/* Top Summary Strip (4 Operational Project KPIs — No Financials) */}
      <section aria-label="Project operational summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Total Projects</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {totalProjects}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Solar installation projects</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <FolderKanban className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">In Progress</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {inProgressCount}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Survey, permitting, or install</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Pending Material Dispatch</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {pendingMaterialCount}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Awaiting warehouse release</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#4B5563]">Completed Projects</p>
            <p className="text-2xl font-semibold text-[#111827] font-mono tabular-nums mt-1.5">
              {completedCount}
            </p>
            <p className="text-xs text-[#6B7280] mt-1">Commissioned &amp; closed sites</p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-[#F3F4F6] border border-[#E5E7EB] flex items-center justify-center text-[#374151] shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Project Directory Table Card */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl shadow-2xs overflow-hidden">
        {/* Top Action Row */}
        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <form onSubmit={(e) => e.preventDefault()} className="flex items-stretch">
              <div className="relative">
                <label
                  htmlFor="project-search-input"
                  className="absolute -top-2 left-2.5 px-1 bg-white text-[11px] font-medium text-[#6B7280] leading-none"
                >
                  Search
                </label>
                <input
                  id="project-search-input"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ID, project, customer, or tech..."
                  className="w-56 sm:w-64 h-10 px-3.5 text-sm bg-white border border-[#D1D5DB] rounded-l-md focus:outline-none focus:border-[#262626]"
                />
              </div>
              <button
                type="submit"
                aria-label="Search projects"
                className="w-10 h-10 bg-[#262626] hover:bg-[#374151] text-white rounded-r-md flex items-center justify-center transition-colors shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <select
              aria-label="Filter by project status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'All' | ProjectStatus);
                setPage(1);
              }}
              className="h-10 px-3 text-xs font-medium bg-white border border-[#D1D5DB] rounded-md text-[#374151] focus:outline-none focus:border-[#262626]"
            >
              <option value="All">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Commissioning">Commissioning</option>
              <option value="Completed">Completed</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold uppercase tracking-wider text-white bg-[#262626] hover:bg-[#374151] rounded-md transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            ADD PROJECT
          </button>
        </div>

        {/* Clean Project Data Table (Operational Columns Only) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F4F6] border-y border-[#E5E7EB] text-xs font-semibold text-[#374151]">
                <th className="py-3 px-4 whitespace-nowrap">Project ID</th>
                <th className="py-3 px-4">Project Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Customer Name</th>
                <th className="py-3 px-4 whitespace-nowrap">System Capacity</th>
                <th className="py-3 px-4 whitespace-nowrap">Assigned Lead Technician</th>
                <th className="py-3 px-4 whitespace-nowrap">Target Completion Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Project Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {paginatedProjects.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center text-sm text-[#6B7280]">
                    No matching solar projects found.
                  </td>
                </tr>
              ) : (
                paginatedProjects.map((project) => {
                  const isDeleting = confirmDeleteId === project.id;
                  return (
                    <tr key={project.id} className="hover:bg-[#F9FAFB] transition-colors">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#111827] whitespace-nowrap">
                        {project.projectCode}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#111827] max-w-[230px]">
                        <p className="leading-snug">{project.name}</p>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          Stage: {project.milestoneStage}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm text-[#374151] whitespace-nowrap">
                        {project.customerName}
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm font-medium text-[#111827] whitespace-nowrap">
                        {project.systemCapacity}
                      </td>
                      <td className="py-3.5 px-4 text-xs sm:text-sm text-[#374151] whitespace-nowrap">
                        {project.technicianName}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#4B5563] whitespace-nowrap">
                        {formatDateOnly(project.targetCompletionDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Project status for ${project.name}`}
                          value={project.status}
                          onChange={(e) =>
                            onUpdateProject(project.id, {
                              name: project.name,
                              customerId: project.customerId,
                              systemCapacity: project.systemCapacity,
                              technicianId: project.technicianId,
                              startDate: project.startDate,
                              targetCompletionDate: project.targetCompletionDate,
                              status: e.target.value as ProjectStatus,
                              milestoneStage: project.milestoneStage,
                            })
                          }
                          className={`h-8 px-2.5 text-xs font-medium border rounded-md focus:outline-none transition-colors ${getProjectStatusSelectClass(project.status)}`}
                        >
                          <option value="Scheduled" className="bg-white text-[#111827]">
                            Scheduled
                          </option>
                          <option value="In Progress" className="bg-white text-[#111827]">
                            In Progress
                          </option>
                          <option value="Commissioning" className="bg-white text-[#111827]">
                            Commissioning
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
                                onDeleteProject(project.id);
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
                              onClick={() => setViewingProject(project)}
                              title="View project overview & dispatched materials"
                              aria-label={`View ${project.name}`}
                              className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditDrawer(project)}
                              title="Edit project"
                              aria-label={`Edit ${project.name}`}
                              className="p-1.5 text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(project.id)}
                              title="Delete project"
                              aria-label={`Delete ${project.name}`}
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
            Showing {paginatedProjects.length} of {filteredProjects.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              aria-label="Previous project page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              aria-label="Next project page"
              className="p-1.5 rounded-md border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Add / Edit Project Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-drawer-title"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#E5E7EB] shadow-xl flex flex-col">
            <div className="px-6 py-5 border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <h2 id="project-drawer-title" className="text-lg font-semibold text-[#111827]">
                  {editingProject ? 'Edit Solar Project' : 'Add Solar Project'}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Installation schedule, technical capacity, and lead technician assignment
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
                <label htmlFor="prj-name" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Project Name
                </label>
                <input
                  id="prj-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Morales Residence 5.5kW Hybrid"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="prj-customer" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Customer Name
                </label>
                <select
                  id="prj-customer"
                  value={customerId}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.customerCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prj-capacity" className="block text-xs font-medium text-[#374151] mb-1.5">
                  System Capacity &amp; Type
                </label>
                <input
                  id="prj-capacity"
                  type="text"
                  required
                  value={systemCapacity}
                  onChange={(e) => setSystemCapacity(e.target.value)}
                  placeholder="e.g., 5.5 kW Hybrid"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                />
              </div>

              <div>
                <label htmlFor="prj-tech" className="block text-xs font-medium text-[#374151] mb-1.5">
                  Assigned Lead Technician
                </label>
                <select
                  id="prj-tech"
                  value={technicianId}
                  onChange={(e) => setTechnicianId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                >
                  {technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {t.crewLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prj-start" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Start Date
                  </label>
                  <input
                    id="prj-start"
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  />
                </div>
                <div>
                  <label htmlFor="prj-end" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Target Completion Date
                  </label>
                  <input
                    id="prj-end"
                    type="date"
                    required
                    value={targetCompletionDate}
                    onChange={(e) => setTargetCompletionDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prj-status" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Project Status
                  </label>
                  <select
                    id="prj-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Commissioning">Commissioning</option>
                    <option value="Completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="prj-stage" className="block text-xs font-medium text-[#374151] mb-1.5">
                    Execution Milestone
                  </label>
                  <select
                    id="prj-stage"
                    value={milestoneStage}
                    onChange={(e) => setMilestoneStage(e.target.value as ExecutionMilestoneStage)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-[#D1D5DB] rounded-lg focus:outline-none focus:border-[#262626]"
                  >
                    {EXECUTION_STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stage}
                      </option>
                    ))}
                  </select>
                </div>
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
                  {editingProject ? 'Save Changes' : 'Add Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Project Detail Modal (Eye Action) */}
      {viewingProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-detail-title"
        >
          <div
            onClick={() => setViewingProject(null)}
            className="fixed inset-0 bg-slate-900/25 backdrop-blur-[1px]"
          />
          <div className="relative z-10 w-full max-w-2xl bg-white border border-[#E5E7EB] rounded-xl shadow-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F3F4F6] border-b border-[#E5E7EB] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 id="project-detail-title" className="text-base font-semibold text-[#111827]">
                    {viewingProject.name}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#4B5563]">
                    {viewingProject.projectCode}
                  </span>
                </div>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Customer: {viewingProject.customerName} · {viewingProject.systemCapacity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingProject(null)}
                aria-label="Close project overview"
                className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm max-h-[80vh] overflow-y-auto">
              {/* Site & Schedule Metadata */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg text-xs">
                <div>
                  <p className="text-[#6B7280]">Lead Technician</p>
                  <p className="font-semibold text-[#111827] mt-0.5">{viewingProject.technicianName}</p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Start Date</p>
                  <p className="font-mono font-medium text-[#111827] mt-0.5">
                    {formatDateOnly(viewingProject.startDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Target Completion</p>
                  <p className="font-mono font-medium text-[#111827] mt-0.5">
                    {formatDateOnly(viewingProject.targetCompletionDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[#6B7280]">Status</p>
                  <p className="font-semibold text-[#111827] mt-0.5">{viewingProject.status}</p>
                </div>
              </div>

              {/* 7-Stage Execution Milestone Progress */}
              <div className="space-y-2.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#374151]">
                  Current Execution Milestone: {viewingProject.milestoneStage}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                  {EXECUTION_STAGES.map((stage, idx) => {
                    const currentIdx = EXECUTION_STAGES.indexOf(viewingProject.milestoneStage);
                    const reached = idx <= currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div
                        key={stage}
                        className={`p-2 rounded-lg border text-center flex flex-col items-center justify-center gap-1 ${
                          isCurrent
                            ? 'bg-[#262626] text-white border-[#262626]'
                            : reached
                              ? 'bg-[#F3F4F6] text-[#111827] border-[#D1D5DB]'
                              : 'bg-white text-[#9CA3AF] border-[#E5E7EB]'
                        }`}
                      >
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${
                            isCurrent
                              ? 'bg-white text-[#262626]'
                              : reached
                                ? 'bg-[#374151] text-white'
                                : 'bg-[#F3F4F6] text-[#9CA3AF]'
                          }`}
                        >
                          {reached ? <Check className="w-2.5 h-2.5" /> : idx + 1}
                        </span>
                        <span className="text-[11px] font-medium leading-tight">{stage}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Solar Materials Dispatched to This Project (Quantities & SKUs Only) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-[#374151] flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5" />
                    Solar Materials Dispatched to This Project
                  </h4>
                  <span className="text-xs font-mono tabular-nums text-[#6B7280]">
                    {linkedDispatches.length} dispatch{linkedDispatches.length === 1 ? '' : 'es'}
                  </span>
                </div>

                {linkedDispatches.length === 0 ? (
                  <div className="p-4 border border-[#E5E7EB] rounded-lg text-center text-xs text-[#6B7280]">
                    No warehouse materials dispatched to this project yet.
                  </div>
                ) : (
                  <div className="border border-[#E5E7EB] rounded-lg overflow-hidden">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F3F4F6] border-b border-[#E5E7EB] font-semibold text-[#374151]">
                          <th className="py-2 px-3.5">Dispatch ID</th>
                          <th className="py-2 px-3.5">SKU</th>
                          <th className="py-2 px-3.5">Solar Equipment</th>
                          <th className="py-2 px-3.5 text-right">Quantity</th>
                          <th className="py-2 px-3.5 text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E7EB]">
                        {linkedDispatches.flatMap((disp) =>
                          disp.items.map((line) => (
                            <tr key={`${disp.id}-${line.itemId}`}>
                              <td className="py-2 px-3.5 font-mono font-medium text-[#111827] whitespace-nowrap">
                                {disp.dispatchCode}
                              </td>
                              <td className="py-2 px-3.5 font-mono text-[#4B5563] whitespace-nowrap">
                                {line.sku}
                              </td>
                              <td className="py-2 px-3.5 text-[#111827] font-medium">
                                {line.itemName}
                              </td>
                              <td className="py-2 px-3.5 text-right font-mono tabular-nums font-semibold text-[#111827] whitespace-nowrap">
                                {line.quantity} {line.unit}
                              </td>
                              <td className="py-2 px-3.5 text-right font-mono tabular-nums text-[#6B7280] whitespace-nowrap">
                                {formatShortDateTime(disp.createdAt)}
                              </td>
                            </tr>
                          )),
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingProject;
                    setViewingProject(null);
                    openEditDrawer(target);
                  }}
                  className="px-4 py-2 text-xs font-medium text-[#111827] bg-white border border-[#D1D5DB] hover:bg-[#F3F4F6] rounded-md"
                >
                  Edit Project
                </button>
                <button
                  type="button"
                  onClick={() => setViewingProject(null)}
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
