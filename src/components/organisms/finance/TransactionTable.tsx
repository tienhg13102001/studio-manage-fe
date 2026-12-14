import { ArrowDown, ArrowUp, Lock, Pencil, Trash2 } from 'lucide-react';
import {
  Checkbox,
  Pagination,
  RowActions,
  Spinner,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import type { Season, TransactionResponse, TransactionTotals } from '../../../types';
import { CrewAvatar } from '../schedules/CrewAvatar';
import AccountantStatus from './AccountantStatus';
import {
  EXPENSE_TEXT,
  INCOME_TEXT,
  givenName,
  money,
  shortDate,
  signed,
  type TxSort,
} from './financeHelpers';

interface TransactionTableProps {
  rows: TransactionResponse[];
  loading: boolean;
  season: Season | null;
  sort: TxSort;
  onSortToggle: () => void;
  /** Accountant: toggles the status, selects pending income for bulk confirm. */
  canConfirm: boolean;
  onToggleConfirm: (tx: TransactionResponse, value: boolean) => void;
  /** Confirmed income locked for the current user (no delete, only the description is editable). */
  isLocked: (tx: TransactionResponse) => boolean;
  /** Pending income selected for bulk confirm (accountant only). */
  selected: Set<string>;
  onSelect: (tx: TransactionResponse, checked: boolean) => void;
  onSelectAll: (checked: boolean) => void;
  onEdit: (tx: TransactionResponse) => void;
  onDelete: (tx: TransactionResponse) => void;
  totals: TransactionTotals | null;
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

const th =
  'sticky top-0 z-10 h-9 whitespace-nowrap bg-muted/95 px-2.5 text-left text-xs font-semibold uppercase tracking-[0.05em] text-muted-foreground backdrop-blur first:pl-4 last:pr-4';
const td = 'h-[38px] px-2.5 first:pl-4 last:pr-4';

/** Dense transaction list: sticky header, body scrolls inside, pinned totals + pager footer. */
const TransactionTable = ({
  rows,
  loading,
  season,
  sort,
  onSortToggle,
  canConfirm,
  onToggleConfirm,
  isLocked,
  selected,
  onSelect,
  onSelectAll,
  onEdit,
  onDelete,
  totals,
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: TransactionTableProps) => {
  const selectable = rows.filter((t) => t.type === 'income' && !t.accountantConfirmed);
  const selectedOnPage = selectable.filter((t) => selected.has(t._id)).length;
  const allChecked =
    selectable.length > 0 && selectedOnPage === selectable.length
      ? true
      : selectedOnPage > 0
        ? 'indeterminate'
        : false;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border bg-card">
      <div className="relative min-h-[240px] flex-1 overflow-auto">
        <table className="w-full min-w-[660px] table-fixed border-separate border-spacing-0 text-[13px]">
          <colgroup>
            {canConfirm && <col className="w-[40px]" />}
            <col className="w-[64px]" />
            <col className="w-[150px]" />
            <col className="w-[72px]" />
            <col />
            {/* Người thực hiện: hidden on narrow desktops (< xl) to keep the table from overflowing */}
            <col className="hidden w-[136px] xl:table-column" />
            <col className="w-[128px]" />
            <col className="w-[118px]" />
            <col className="w-[72px]" />
          </colgroup>
          <thead>
            <tr>
              {canConfirm && (
                <th className={cn(th, 'pr-0')}>
                  <Checkbox
                    checked={allChecked}
                    disabled={selectable.length === 0}
                    onCheckedChange={(c) => onSelectAll(c === true)}
                    aria-label="Chọn mọi khoản thu chờ duyệt trên trang"
                    title="Chọn mọi khoản thu chờ duyệt trên trang"
                  />
                </th>
              )}
              <th className={th} aria-sort={sort === 'date_asc' ? 'ascending' : 'descending'}>
                <button
                  type="button"
                  onClick={onSortToggle}
                  className="inline-flex items-center gap-1 uppercase hover:text-foreground"
                  title="Sắp xếp theo ngày"
                >
                  Ngày
                  {sort === 'date_asc' ? (
                    <ArrowUp className="h-3 w-3" />
                  ) : (
                    <ArrowDown className="h-3 w-3" />
                  )}
                </button>
              </th>
              <th className={th}>Danh mục</th>
              <th className={th}>Lớp</th>
              <th className={th}>Mô tả</th>
              <th className={cn(th, 'hidden xl:table-cell')}>Người thực hiện</th>
              <th className={cn(th, 'text-right')}>Số tiền</th>
              <th className={th}>Trạng thái KT</th>
              <th className={th}>
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => {
              const income = t.type === 'income';
              const person = givenName(t.createdBy);
              const pendingIncome = income && !t.accountantConfirmed;
              const locked = isLocked(t);
              return (
                <tr
                  key={t._id}
                  className={cn(
                    'group [&>td]:border-b hover:bg-muted/50',
                    selected.has(t._id) && 'bg-amber-500/[0.06]',
                  )}
                >
                  {canConfirm && (
                    <td className={cn(td, 'pr-0')}>
                      {pendingIncome && (
                        <Checkbox
                          checked={selected.has(t._id)}
                          onCheckedChange={(c) => onSelect(t, c === true)}
                          aria-label={`Chọn khoản thu ${money(t.amount)} để duyệt`}
                        />
                      )}
                    </td>
                  )}
                  <td className={cn(td, 'text-muted-foreground tabular')}>
                    {shortDate(t.date, season)}
                  </td>
                  <td className={td}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          'h-[7px] w-[7px] shrink-0 rounded-full',
                          income ? 'bg-emerald-500' : 'bg-red-500',
                        )}
                        aria-label={income ? 'Thu' : 'Chi'}
                      />
                      <span className="truncate font-medium text-foreground">
                        {t.categoryId?.name ?? '—'}
                      </span>
                    </span>
                  </td>
                  <td className={cn(td, 'truncate font-semibold text-foreground')}>
                    {t.customer?.className ?? (
                      <span className="font-normal text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className={td}>
                    {t.description ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate text-foreground/80">{t.description}</span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-[320px] whitespace-pre-line">
                          {t.description}
                        </TooltipContent>
                      </Tooltip>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className={cn(td, 'hidden xl:table-cell')}>
                    {person ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <CrewAvatar name={person} size={20} className="ring-0" />
                        <span className="truncate text-foreground/80">{person}</span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td
                    className={cn(
                      td,
                      'whitespace-nowrap text-right font-semibold tabular',
                      // Pending income does not count yet → muted amount
                      pendingIncome ? 'text-muted-foreground' : income ? INCOME_TEXT : EXPENSE_TEXT,
                    )}
                  >
                    {income ? '+' : '−'}
                    {money(t.amount)}
                  </td>
                  <td className={td}>
                    <AccountantStatus tx={t} canToggle={canConfirm} onToggle={onToggleConfirm} />
                  </td>
                  <td className={cn(td, 'text-right')}>
                    <RowActions
                      subject="giao dịch"
                      primary={{
                        label: locked ? 'Sửa mô tả (đã khoá số tiền)' : 'Sửa',
                        icon: locked ? (
                          <Lock className="h-4 w-4" />
                        ) : (
                          <Pencil className="h-4 w-4" />
                        ),
                        onSelect: () => onEdit(t),
                      }}
                      actions={[
                        {
                          label: 'Xoá giao dịch',
                          icon: <Trash2 className="h-4 w-4" />,
                          onSelect: () => onDelete(t),
                          destructive: true,
                          // Kế toán đã xác nhận → chỉ Kế toán xoá được
                          hidden: locked,
                        },
                      ]}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && !loading && (
          <div className="py-12 text-center text-sm text-muted-foreground">Chưa có dữ liệu</div>
        )}
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-card/50">
            <Spinner />
          </div>
        )}
      </div>
      <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t bg-muted/40 px-4 py-1 text-[13px]">
        <span className="whitespace-nowrap text-muted-foreground">
          Theo bộ lọc:{' '}
          <span className={cn('font-semibold tabular', INCOME_TEXT)} title="Chỉ khoản thu đã nhận">
            Thu {signed(totals?.income ?? 0, '+')}
          </span>
          {(totals?.pendingIncome ?? 0) > 0 && (
            <>
              <span className="mx-1.5">·</span>
              <span
                className="font-semibold text-amber-800 tabular dark:text-amber-300"
                title="Khoản thu chờ Kế toán duyệt — chưa tính vào Thu"
              >
                Thu chờ duyệt +{money(totals?.pendingIncome ?? 0)}
              </span>
            </>
          )}
          <span className="mx-1.5">·</span>
          <span className={cn('font-semibold tabular', EXPENSE_TEXT)}>
            Tổng chi {signed(totals?.expense ?? 0, '−')}
          </span>
          <span className="mx-1.5">·</span>
          <span className="font-semibold text-amber-600 tabular dark:text-amber-400">
            Chi chưa hoàn {signed(totals?.pendingRefund ?? 0, '−')}
          </span>
        </span>
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          pageSizeOptions={[20, 50, 100]}
          className="ml-auto border-t-0 px-0 py-0 sm:justify-end sm:gap-4"
        />
      </div>
    </div>
  );
};

export default TransactionTable;
