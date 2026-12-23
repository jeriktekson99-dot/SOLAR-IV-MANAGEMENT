export type UnitOfMeasure = string;

export type StockStatus = 'In Stock' | 'Low Stock' | 'No Stock';

export type MovementType = 'Stock In' | 'Stock Out';

export type AppView =
  | 'dashboard'
  | 'inventory'
  | 'customers'
  | 'projects'
  | 'accounts'
  | 'settings';

export interface CategoryConfig {
  id: string;
  name: string;
  defaultReorderThreshold: number;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  categoryId: string;
  brandSpecs: string;
  unit: UnitOfMeasure;
  locationId?: string;
  currentStock: number;
  reorderThreshold: number;
  updatedAt: string;
}

export type TechnicianAvailabilityStatus = 'Available' | 'On Site' | 'Off Duty';

export interface Technician {
  id: string;
  technicianCode?: string;
  name: string;
  crewLabel: string;
  specialty: string;
  contact: string;
  active: boolean;
  availabilityStatus?: TechnicianAvailabilityStatus;
  assignedProjectId?: string;
  assignedProjectName?: string;
}

export interface StockMovement {
  id: string;
  type: MovementType;
  itemId: string;
  itemName: string;
  sku: string;
  quantity: number;
  unit: UnitOfMeasure;
  timestamp: string;
  referenceNote: string;
  technicianId?: string;
  technicianName?: string;
  installationSite?: string;
  dispatchId?: string;
}

export interface DispatchLineItem {
  itemId: string;
  itemName: string;
  sku: string;
  quantity: number;
  unit: UnitOfMeasure;
}

export interface DispatchRecord {
  id: string;
  dispatchCode: string;
  technicianId: string;
  technicianName: string;
  crewLabel: string;
  installationSite: string;
  items: DispatchLineItem[];
  createdAt: string;
  status: 'Active' | 'Completed';
  notes?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'warning' | 'error';
}

export interface WarehouseSettingItem {
  id: string;
  label: string;
}

export type CustomerSiteStatus = 'Active Site' | 'Scheduled' | 'Completed';

export interface CustomerRecord {
  id: string;
  customerCode: string;
  name: string;
  siteAddress: string;
  phone: string;
  email: string;
  systemSize: string;
  notes?: string;
  status: CustomerSiteStatus;
}

export type ProjectStatus = 'Scheduled' | 'In Progress' | 'Commissioning' | 'Completed';

export type ExecutionMilestoneStage =
  | 'Site Survey'
  | 'Design'
  | 'Permitting'
  | 'Procurement'
  | 'Installation'
  | 'Commissioning'
  | 'Closure';

export interface ProjectRecord {
  id: string;
  projectCode: string;
  name: string;
  customerId: string;
  customerName: string;
  systemCapacity: string;
  technicianId: string;
  technicianName: string;
  startDate: string;
  targetCompletionDate: string;
  status: ProjectStatus;
  milestoneStage: ExecutionMilestoneStage;
  siteReference?: string;
}

export type EstimateStatus = 'Draft' | 'Approved' | 'Converted to Dispatch';

export interface EstimateLineItem {
  itemId: string;
  itemName: string;
  sku: string;
  quantity: number;
  unit: UnitOfMeasure;
}

export interface MaterialEstimateRecord {
  id: string;
  estimateCode: string;
  projectOrCustomerName: string;
  systemCapacity: string;
  items: EstimateLineItem[];
  createdAt: string;
  status: EstimateStatus;
  notes?: string;
}

export type AccountRole = 'Admin' | 'Technician';

export type AccountStatus = 'Active' | 'Suspended';

export interface UserAccountRecord {
  id: string;
  accountCode: string;
  fullName: string;
  emailOrUsername: string;
  role: AccountRole;
  lastActive: string;
  status: AccountStatus;
  passwordUpdatedAt?: string;
}

export type EmployeeDepartment =
  | 'Warehouse & Inventory'
  | 'Engineering & Design'
  | 'Project Operations'
  | 'Administration';

export type EmploymentStatus = 'Active' | 'On Leave' | 'Inactive';

export interface EmployeeRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  department: EmployeeDepartment;
  jobTitle: string;
  workEmail: string;
  phone: string;
  dateJoined: string;
  status: EmploymentStatus;
  oversightArea?: string;
  responsibilities?: string;
}

export function getStockStatus(currentStock: number, _reorderThreshold?: number): StockStatus {
  if (currentStock <= 0) return 'No Stock';
  if (currentStock <= 10) return 'Low Stock';
  return 'In Stock';
}
