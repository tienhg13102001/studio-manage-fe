import { CheckCircle2, Clock } from 'lucide-react';
import { badgeVariants } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { TransactionResponse } from '../../../types';
import { formatDateTime } from '../../../utils/format';

interface AccountantStatusProps {
  tx: TransactionResponse;
  /** Accountant (role 5) may toggle the confirmation. */
  canToggle: boolean;
  /** Toggle "KT đã xác nhận" (expense: refunded, income: received). */
  onToggle: (tx: TransactionResponse, value: boolean) => void;
  /** `pill` in the table, plain text on mobile rows. */
  variant?: 'pill' | 'text';
}

const LABELS = {
  expense: { done: 'Đã hoàn', pending: 'Chưa hoàn' },
  income: { done: 'Đã nhận', pending: 'Chờ duyệt' },
} as const;

const TITLES = {
  expense: { done: 'Đánh dấu chưa hoàn tiền', pending: 'Đánh dấu kế toán đã hoàn tiền' },
  income: { done: 'Chuyển về chờ duyệt', pending: 'Xác nhận đã nhận tiền' },
} as const;

const TONES = {
  expense: { done: 'info', pending: 'warning' },
  income: { done: 'success', pending: 'violet' },
} as const;

const TEXT_TONE = {
  success: 'text-emerald-700 dark:text-emerald-300',
  info: 'text-sky-800 dark:text-sky-300',
  warning: 'text-amber-800 dark:text-amber-300',
  violet: 'text-violet-700 dark:text-violet-300',
} as const;

const confirmerName = (tx: TransactionResponse) => {
  const by = tx.accountantConfirmedBy;
  return by && typeof by === 'object' ? by.name || by.username : '';
};

/** Shared "Trạng thái KT" cell: expense Đã hoàn / Chưa hoàn, income Đã nhận / Chờ duyệt. */
const AccountantStatus = ({ tx, canToggle, onToggle, variant = 'pill' }: AccountantStatusProps) => {
  const done = !!tx.accountantConfirmed;
  const key = done ? 'done' : 'pending';
  const label = LABELS[tx.type][key];
  const content = (
    <>
      {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
      {label}
    </>
  );
  // Each state has its own color: Đã nhận green, Đã hoàn blue, Chờ duyệt violet, Chưa hoàn amber.
  const tone = TONES[tx.type][key];
  const cls =
    variant === 'pill'
      ? cn(badgeVariants({ variant: tone }), 'gap-1 px-2')
      : cn(
          'inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold',
          TEXT_TONE[tone],
        );
  // Who / when the income was confirmed (shown on hover)
  const who = tx.type === 'income' && done ? confirmerName(tx) : '';
  const info =
    tx.type === 'income' && done
      ? `Kế toán${who ? ` ${who}` : ''} xác nhận${
          tx.accountantConfirmedAt ? ` lúc ${formatDateTime(tx.accountantConfirmedAt)}` : ''
        }`
      : tx.type === 'income'
        ? 'Chờ Kế toán xác nhận đã nhận — chưa tính vào tổng thu'
        : undefined;
  if (!canToggle) {
    return (
      <span className={cls} title={info}>
        {content}
      </span>
    );
  }
  const action = TITLES[tx.type][key];
  return (
    <button
      type="button"
      title={info ? `${info}. Bấm để ${action.toLowerCase()}` : action}
      aria-label={`${label} — ${action}`}
      aria-pressed={done}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(tx, !done);
      }}
      className={cn(cls, 'cursor-pointer transition hover:brightness-95')}
    >
      {content}
    </button>
  );
};

export default AccountantStatus;
