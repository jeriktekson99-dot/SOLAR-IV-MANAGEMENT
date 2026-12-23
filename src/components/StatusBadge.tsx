import { StockStatus } from '../types/inventory';

interface StatusBadgeProps {
  status: StockStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const styles: Record<StockStatus, string> = {
    'In Stock': 'bg-emerald-50 text-emerald-700 border border-emerald-200/80',
    'Low Stock': 'bg-amber-50 text-amber-700 border border-amber-200/80',
    'No Stock': 'bg-red-50 text-red-700 border border-red-200/80',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 ${styles[status]}`}
    >
      {status}
    </span>
  );
}
