import { ChevronsDown } from 'lucide-react';
import { Button, Checkbox, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Season, TransactionResponse } from '../../../types';
import AccountantStatus from './AccountantStatus';
import { EXPENSE_TEXT, INCOME_TEXT, plainAmount, shortDate } from './financeHelpers';

interface TransactionMobileListProps {
  rows: TransactionResponse[];
  total: number;
  season: Season | null;
  /** Accountant: toggles the status, selects pending income for bulk confirm. */
  canConfirm: boolean;
  onToggleConfirm: (tx: TransactionResponse, value: boolean) => void;
  selected: Set<string>;
  onSelect: (tx: TransactionResponse, checked: boolean) => void;
  onOpen: (tx: TransactionResponse) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

/** Mobile transaction rows (~54px): color bar, description + signed amount, meta + KT status. */
const TransactionMobileList = ({
  rows,
  total,
  season,
  canConfirm,
  onToggleConfirm,
  selected,
  onSelect,
  onOpen,
  hasMore,
  loadingMore,
  onLoadMore,
}: TransactionMobileListProps) => {
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border bg-card py-10 text-center text-muted-foreground">
        Chưa có dữ liệu
      </div>
    );
  }
  return (
    <div className="space-y-2.5">
      <div className="divide-y overflow-hidden rounded-lg border bg-card">
        {rows.map((t) => {
          const income = t.type === 'income';
          const pendingIncome = income && !t.accountantConfirmed;
          const meta = [shortDate(t.date, season), t.categoryId?.name, t.customer?.className]
            .filter(Boolean)
            .join(' · ');
          return (
            <div
              key={t._id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(t)}
              onKeyDown={(e) => {
                if (e.target === e.currentTarget && e.key === 'Enter') onOpen(t);
              }}
              className={cn(
                'flex min-h-[54px] cursor-pointer items-stretch gap-3 px-3 py-2 active:bg-muted/50',
                selected.has(t._id) && 'bg-amber-500/[0.06]',
              )}
            >
              {canConfirm && (
                // 44px tap target for the checkbox; tapping it never opens the edit sheet
                <span
                  className="-my-2 -ml-3 flex w-11 shrink-0 items-center justify-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  {pendingIncome && (
                    <Checkbox
                      checked={selected.has(t._id)}
                      onCheckedChange={(c) => onSelect(t, c === true)}
                      aria-label={`Chọn khoản thu ${plainAmount(t.amount)} để duyệt`}
                    />
                  )}
                </span>
              )}
              <span
                className={cn(
                  'w-[3px] shrink-0 rounded-full',
                  income ? 'bg-emerald-500' : 'bg-red-500',
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-foreground">
                    {t.description || t.categoryId?.name || '—'}
                  </span>
                  <span
                    className={cn(
                      'shrink-0 text-[14px] font-semibold tabular',
                      pendingIncome ? 'text-muted-foreground' : income ? INCOME_TEXT : EXPENSE_TEXT,
                    )}
                  >
                    {income ? '+' : '−'}
                    {plainAmount(t.amount)}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground tabular">
                    {meta}
                  </span>
                  <AccountantStatus
                    tx={t}
                    canToggle={canConfirm}
                    onToggle={onToggleConfirm}
                    variant="text"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-center text-[12.5px] text-muted-foreground tabular">
        Hiển thị 1–{rows.length} trên {total}
      </p>
      {hasMore && (
        <Button
          variant="outline"
          className="w-full shadow-none"
          onClick={onLoadMore}
          disabled={loadingMore}
        >
          {loadingMore ? <Spinner size="sm" /> : <ChevronsDown />}
          Tải thêm 20
        </Button>
      )}
    </div>
  );
};

export default TransactionMobileList;
