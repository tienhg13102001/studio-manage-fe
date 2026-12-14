import { AlertTriangle, ChevronRight, RotateCw } from 'lucide-react';
import { Button, StatCard } from '@/components/ui';
import { cn } from '@/lib/utils';
import { formatPct, marginPct, money, shortMoney, type FinanceKpi } from './financeHelpers';

interface FinanceKpisProps {
  kpi: FinanceKpi;
  /** Mobile / narrow desktop: số gọn (1,2 tr ₫). */
  compact: boolean;
  /** Mobile: lưới 2 cột (Lợi nhuận chiếm cả hàng). */
  mobile?: boolean;
  pendingActive: boolean;
  onPendingClick: () => void;
  pendingIncomeActive: boolean;
  onPendingIncomeClick: () => void;
  /** Đang tải tổng hợp: khung xương, không hiện số giả. */
  loading?: boolean;
  /** Tổng hợp lỗi: báo lỗi + thử lại thay vì hiện 0 ₫. */
  error?: boolean;
  onRetry?: () => void;
}

/** Ô KPI bấm để lọc (Thu chờ duyệt / Chưa hoàn tiền). */
const FilterKpi = ({
  label,
  value,
  count,
  unit,
  active,
  onClick,
  loading,
  title,
  valueClass,
}: {
  label: string;
  value: string;
  count: number;
  unit: string;
  active: boolean;
  onClick: () => void;
  loading?: boolean;
  title: string;
  /** Value color, matching the status pill it filters. */
  valueClass: string;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    disabled={loading}
    title={title}
    className={cn(
      'group flex h-full min-w-0 items-center gap-2 rounded-lg border bg-card px-4 py-3.5 text-left transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:px-5 md:py-4',
      active && 'border-foreground ring-1 ring-foreground',
    )}
  >
    <div className="min-w-0 flex-1">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      {loading ? (
        <span className="mt-2 block h-7 w-24 animate-pulse rounded-md bg-muted" />
      ) : (
        <>
          <p className={cn('tabular mt-1 truncate text-2xl font-bold tracking-tight', valueClass)}>
            {value}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {count} {unit} · {active ? 'Đang lọc' : 'Bấm để lọc'}
          </p>
        </>
      )}
    </div>
    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
  </button>
);

/**
 * Tổng thu (đã nhận) · Tổng chi · Lợi nhuận · Thu chờ duyệt · Chưa hoàn tiền (theo mùa / khoảng
 * ngày). Khoản thu chờ Kế toán duyệt không nằm trong Tổng thu / Lợi nhuận.
 */
const FinanceKpis = ({
  kpi,
  compact,
  mobile,
  pendingActive,
  onPendingClick,
  pendingIncomeActive,
  onPendingIncomeClick,
  loading,
  error,
  onRetry,
}: FinanceKpisProps) => {
  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-card px-4 py-3.5 sm:flex-row sm:items-center"
      >
        <AlertTriangle className="hidden h-5 w-5 shrink-0 text-destructive sm:block" aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold text-foreground">Không tải được số liệu tổng hợp</p>
          <p className="text-muted-foreground">
            Tổng thu, chi và lợi nhuận chưa hiển thị. Danh sách giao dịch bên dưới vẫn đúng.
          </p>
        </div>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry} className="shrink-0">
            <RotateCw /> Thử lại
          </Button>
        )}
      </div>
    );
  }

  const profit = kpi.income - kpi.expense;
  const margin = marginPct(profit, kpi.income);
  const fmt = compact ? (n: number) => `${shortMoney(n)} ₫` : money;

  return (
    <div className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-5">
      <StatCard
        label="Tổng thu"
        value={fmt(kpi.income)}
        tone="positive"
        hint={`${kpi.incomeCount} khoản đã nhận`}
        loading={loading}
      />
      <StatCard
        label="Tổng chi"
        value={fmt(kpi.expense)}
        tone="negative"
        hint={`${kpi.expenseCount} giao dịch`}
        loading={loading}
      />
      <StatCard
        label="Lợi nhuận"
        value={fmt(profit)}
        tone={profit < 0 ? 'negative' : 'default'}
        hint={margin !== null ? `Biên lợi nhuận ${formatPct(margin)}` : 'Chưa có thu'}
        loading={loading}
        className={cn(mobile && 'col-span-2')}
      />
      <FilterKpi
        label="Thu chờ duyệt"
        value={fmt(kpi.pendingIncome)}
        count={kpi.pendingIncomeCount}
        unit="khoản"
        active={pendingIncomeActive}
        onClick={onPendingIncomeClick}
        loading={loading}
        title="Lọc các khoản thu chờ Kế toán xác nhận đã nhận (chưa tính vào Tổng thu)"
        valueClass="text-violet-700 dark:text-violet-300"
      />
      <FilterKpi
        label="Chưa hoàn tiền"
        value={fmt(kpi.pendingRefund)}
        count={kpi.pendingRefundCount}
        unit="khoản"
        active={pendingActive}
        onClick={onPendingClick}
        loading={loading}
        title="Lọc các khoản chi chưa hoàn tiền"
        valueClass="text-amber-900 dark:text-amber-300"
      />
    </div>
  );
};

export default FinanceKpis;
