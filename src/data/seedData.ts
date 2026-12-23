import {
  CategoryConfig,
  CustomerRecord,
  DispatchRecord,
  EmployeeRecord,
  InventoryItem,
  MaterialEstimateRecord,
  ProjectRecord,
  StockMovement,
  Technician,
  UserAccountRecord,
} from '../types/inventory';

export const SEED_CATEGORIES: CategoryConfig[] = [];

export const SEED_TECHNICIANS: Technician[] = [];

export const SEED_ITEMS: InventoryItem[] = [];

export const SEED_DISPATCHES: DispatchRecord[] = [];

export const SEED_MOVEMENTS: StockMovement[] = [];

export const SEED_CUSTOMERS: CustomerRecord[] = [];

export const SEED_PROJECTS: ProjectRecord[] = [];

export const SEED_ESTIMATES: MaterialEstimateRecord[] = [];

export const SEED_ACCOUNTS: UserAccountRecord[] = [];

export const SEED_EMPLOYEES: EmployeeRecord[] = [];
