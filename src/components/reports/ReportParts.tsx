import type { ReactNode } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type YAxisTickContentProps,
} from 'recharts';
import { Badge, Button, Skeleton } from '@/components/ui';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils';
import { formatCompactCurrency, formatCurrency } from '@/utils/format';
import { missingLabel } from './reportUtils';
import { CUSTOMER_STATUS_LABELS, CUSTOMER_STATUS_VARIANT } from '@/types';
import type { ReportClassRow, ReportGroupTotal } from '@/types';

/** Khối nội dung có tiêu đề serif (DESIGN.md §2). */
export function ReportSection({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('space-y-3', className)}>
      <div>
        <h2 className="font-display text-lg font-bold">{title}</h2>
        {description && <p className="text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export function ReportError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-3 rounded-lg border bg-card px-6 py-12 text-center"
    >
      <AlertTriangle className="h-6 w-6 text-destructive" aria-hidden />
      <div>
        <p className="text-sm font-semibold text-foreground">Không tải được báo cáo</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCw /> Thử lại
      </Button>
    </div>
  );
}

/** Khung xương cho khối biểu đồ / bảng khi đang tải. */
export function ReportBlockSkeleton({ className }: { className?: string }) {
  return (
    <div role="status" aria-busy="true" className={cn('rounded-lg border bg-card p-4', className)}>
      <span className="sr-only">Đang tải…</span>
      <Skeleton className="h-5 w-40" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-4" style={{ width: `${90 - i * 18}%` }} />
        ))}
      </div>
    </div>
  );
}

/** Ô "Lớp": tên lớp + trường (dòng phụ). */
export function ClassCell({ row }: { row: ReportClassRow }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-semibold text-foreground">{row.className}</p>
      <p className="truncate text-xs text-muted-foreground">{row.school.name}</p>
    </div>
  );
}

export function StatusBadge({ status }: { status: ReportClassRow['status'] }) {
  return (
    <Badge variant={CUSTOMER_STATUS_VARIANT[status]} dot>
      {CUSTOMER_STATUS_LABELS[status]}
    </Badge>
  );
}

const ESTIMATE_TEXT = {
  contract_price: {
    label: 'Ước tính · giá HĐ',
    title: 'Giá/HS trên hợp đồng × sĩ số (+ dịch vụ thêm) — hợp đồng chưa có tổng tiền',
  },
  package_price: {
    label: 'Ước tính · giá gói',
    title:
      'Giá/HS hiện tại của gói × sĩ số (+ dịch vụ thêm) — hợp đồng chưa có tổng tiền lẫn giá/HS',
  },
} as const;

export function EstimatedBadge({ source }: { source: ReportClassRow['estimateSource'] }) {
  const t = ESTIMATE_TEXT[source ?? 'contract_price'];
  return (
    <Badge variant="neutral" title={t.title}>
      {t.label}
    </Badge>
  );
}

export function MissingBadge({ row }: { row: ReportClassRow }) {
  return (
    <Badge
      variant="danger"
      title={
        row.missingReason === 'no_members'
          ? 'Có giá/HS nhưng sĩ số lớp = 0'
          : 'Hợp đồng chưa có tổng tiền, giá/HS, và gói không có giá'
      }
    >
      {missingLabel(row)}
    </Badge>
  );
}

/** Giá trị dự kiến của lớp: số tiền + nhãn "Ước tính" / "Thiếu HĐ". Lớp chưa chốt → "—". */
export function ExpectedValue({ row }: { row: ReportClassRow }) {
  if (!row.closed) return <span className="text-muted-foreground">—</span>;
  if (row.missingContract) return <MissingBadge row={row} />;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      {row.estimated && <EstimatedBadge source={row.estimateSource} />}
      <span className="tabular">{formatCurrency(row.expected)}</span>
    </span>
  );
}

/** Còn lại = dự kiến − đã thu; âm hiện "Thu dư". */
export function RemainingValue({ row }: { row: ReportClassRow }) {
  if (!row.closed || row.missingContract) return <span className="text-muted-foreground">—</span>;
  if (row.remaining < 0) {
    return (
      <span className="tabular text-emerald-700 dark:text-emerald-400">
        Thu dư {formatCurrency(-row.remaining)}
      </span>
    );
  }
  return (
    <span className={cn('tabular', row.remaining > 0 ? 'font-semibold' : 'text-muted-foreground')}>
      {formatCurrency(row.remaining)}
    </span>
  );
}

const MAX_GROUPS = 8;

/** Giữ 8 nhóm lớn nhất, gộp phần còn lại thành "Khác (n)". */
const foldGroups = (groups: ReportGroupTotal[]): ReportGroupTotal[] => {
  if (groups.length <= MAX_GROUPS + 1) return groups;
  const rest = groups.slice(MAX_GROUPS);
  return [
    ...groups.slice(0, MAX_GROUPS),
    {
      key: 'other',
      name: `Khác (${rest.length})`,
      count: rest.reduce((s, g) => s + g.count, 0),
      value: rest.reduce((s, g) => s + g.value, 0),
    },
  ];
};

const truncate = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/**
 * Phân bổ số tiền theo nhóm (sale / trường / gói): desktop = cột ngang (recharts), mobile = danh
 * sách có thanh tỉ lệ. Một chuỗi số liệu → một màu, không cần chú giải.
 */
export function BreakdownPanel({
  title,
  groups,
  color,
  emptyText = 'Chưa có số liệu',
}: {
  title: string;
  groups: ReportGroupTotal[];
  color: string;
  emptyText?: string;
}) {
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const data = foldGroups(groups);
  const max = Math.max(...data.map((g) => g.value), 1);

  return (
    <section aria-label={title} className="rounded-lg border bg-card p-4 md:p-5">
      <h3 className="mb-3 text-sm font-semibold text-foreground">{title}</h3>
      {data.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
      ) : isDesktop ? (
        <ResponsiveContainer width="100%" height={data.length * 36 + 8}>
          <BarChart
            data={data}
            layout="vertical"
            margin={{ top: 0, right: 96, bottom: 0, left: 0 }}
            barCategoryGap={8}
          >
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              axisLine={false}
              tickLine={false}
              // Tick tự vẽ một dòng (recharts mặc định xuống dòng theo `width`), cắt "…" nếu dài
              tick={({ x, y, payload }: YAxisTickContentProps) => (
                <text
                  x={x}
                  y={y}
                  dy={4}
                  textAnchor="end"
                  fontSize={12}
                  fill="hsl(var(--muted-foreground))"
                >
                  <title>{payload.value}</title>
                  {truncate(String(payload.value), 22)}
                </text>
              )}
            />
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted) / 0.6)' }}
              formatter={(value, _name, item) => [
                `${formatCurrency(Number(value ?? 0))} · ${(item.payload as ReportGroupTotal).count} lớp`,
                title,
              ]}
              contentStyle={{
                background: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
                boxShadow: '0 8px 24px rgb(0 0 0 / 0.12)',
                fontVariantNumeric: 'tabular-nums',
              }}
              labelStyle={{ fontWeight: 700, color: 'hsl(var(--foreground))' }}
              itemStyle={{ color: 'hsl(var(--foreground))' }}
            />
            <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} maxBarSize={20}>
              <LabelList
                dataKey="value"
                position="right"
                formatter={(v) => formatCompactCurrency(Number(v ?? 0))}
                width={120}
                style={{
                  fontSize: 12,
                  fill: 'hsl(var(--foreground))',
                  fontVariantNumeric: 'tabular-nums',
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <ul className="space-y-3">
          {data.map((g) => (
            <li key={g.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">
                  {g.name}
                  <span className="ml-1.5 text-xs text-muted-foreground tabular">
                    {g.count} lớp
                  </span>
                </span>
                <span className="shrink-0 font-semibold tabular">
                  {formatCompactCurrency(g.value)}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${(g.value / max) * 100}%`, background: color }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Ba khối phân bổ theo sale / trường / gói. */
export function BreakdownGrid({
  bySale,
  bySchool,
  byPackage,
  color,
}: {
  bySale: ReportGroupTotal[];
  bySchool: ReportGroupTotal[];
  byPackage: ReportGroupTotal[];
  color: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
      <BreakdownPanel title="Theo sale" groups={bySale} color={color} />
      <BreakdownPanel title="Theo trường" groups={bySchool} color={color} />
      <BreakdownPanel title="Theo gói chụp" groups={byPackage} color={color} />
    </div>
  );
}

/** Số tiền trong ô KPI: gọn (1,2 tr ₫) trên mobile để ô nửa bề ngang không tràn, đầy đủ từ md. */
export function KpiMoney({ value }: { value: number }) {
  return (
    <>
      <span className="md:hidden">{formatCompactCurrency(value)}</span>
      <span className="max-md:hidden">{formatCurrency(value)}</span>
    </>
  );
}
