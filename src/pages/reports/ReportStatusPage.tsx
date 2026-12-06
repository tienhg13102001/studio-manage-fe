import { useNavigate } from 'react-router-dom';
import { DataTable, PageHeader, StatCard, badgeDotClass, type Column } from '@/components/ui';
import {
  ClassCell,
  ExpectedValue,
  RemainingValue,
  ReportBlockSkeleton,
  ReportError,
  ReportSection,
  StatusBadge,
  KpiMoney,
} from '@/components/reports/ReportParts';
import { missingLabel } from '@/components/reports/reportUtils';
import { useSeasonReport } from '@/hooks/useSeasonReport';
import { cn } from '@/lib/utils';
import { reportService } from '@/services/reportService';
import {
  CUSTOMER_STATUS_LABELS,
  CUSTOMER_STATUS_VARIANT,
  CUSTOMER_STATUSES,
  type ReportClassRow,
  type StatusReport,
} from '@/types';
import { formatCurrency } from '@/utils/format';

type SaleRow = StatusReport['bySale'][number];

const ReportStatusPage = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload, seasonLabel } = useSeasonReport(reportService.getStatus);
  const openClass = (row: { _id: string }) => navigate(`/customers/${row._id}`);

  const debtColumns: Column<ReportClassRow>[] = [
    {
      key: 'class',
      header: 'Lớp',
      render: (r) => <ClassCell row={r} />,
      className: 'max-w-[280px]',
    },
    { key: 'sale', header: 'Sale', render: (r) => r.sale.name },
    { key: 'status', header: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'expected',
      header: 'Dự kiến',
      align: 'right',
      render: (r) => <ExpectedValue row={r} />,
    },
    {
      key: 'collected',
      header: 'Đã thu',
      align: 'right',
      render: (r) => <span className="tabular">{formatCurrency(r.collected)}</span>,
    },
    {
      key: 'remaining',
      header: 'Còn lại',
      align: 'right',
      render: (r) => <RemainingValue row={r} />,
    },
  ];

  const saleColumns: Column<SaleRow>[] = [
    { key: 'name', header: 'Sale', render: (r) => <span className="font-semibold">{r.name}</span> },
    {
      key: 'count',
      header: 'Tổng',
      align: 'right',
      render: (r) => <span className="font-semibold tabular">{r.count}</span>,
    },
    ...CUSTOMER_STATUSES.map<Column<SaleRow>>((s) => ({
      key: s,
      header: CUSTOMER_STATUS_LABELS[s],
      align: 'right',
      className: 'whitespace-nowrap',
      render: (r) => (
        <span className={cn('tabular', !r.counts[s] && 'text-muted-foreground/60')}>
          {r.counts[s] || '·'}
        </span>
      ),
    })),
  ];

  const header = (
    <PageHeader
      title="Hiện trạng"
      description={data ? `${seasonLabel} · ${data.totalClasses} lớp` : seasonLabel}
    />
  );

  if (error && !data) {
    return (
      <div>
        {header}
        <ReportError message={error} onRetry={reload} />
      </div>
    );
  }

  const debt = data?.debt;

  return (
    <div className="space-y-8">
      <div>
        {header}
        <ReportSection title="Lớp theo trạng thái">
          {loading && !data ? (
            <ReportBlockSkeleton />
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 2xl:grid-cols-9">
              {data?.statusCounts.map((s) => (
                <li key={s.status} className="rounded-lg border bg-card px-3 py-2.5">
                  <p className="flex items-start gap-1.5 text-xs font-medium leading-4 text-muted-foreground">
                    <span
                      className={cn(
                        'mt-1 h-2 w-2 shrink-0 rounded-full',
                        badgeDotClass[CUSTOMER_STATUS_VARIANT[s.status]],
                      )}
                      aria-hidden
                    />
                    <span>{s.label}</span>
                  </p>
                  <p
                    className={cn(
                      'mt-1 text-xl font-bold tabular',
                      !s.count && 'text-muted-foreground/60',
                    )}
                  >
                    {s.count}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </ReportSection>
      </div>

      <ReportSection
        title="Công nợ"
        description="Lớp đã chốt (từ Đã cọc trở đi): giá trị dự kiến trừ các khoản đã thu của lớp."
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Còn phải thu"
            value={<KpiMoney value={debt?.outstanding ?? 0} />}
            tone={debt?.outstanding ? 'negative' : 'default'}
            hint={
              debt ? `${debt.rows.filter((r) => r.remaining > 0).length} lớp còn nợ` : undefined
            }
            loading={loading && !data}
            className="max-lg:col-span-2"
          />
          <StatCard
            label="Dự kiến"
            value={<KpiMoney value={debt?.expected ?? 0} />}
            hint={
              debt
                ? debt.missingContractCount
                  ? `${debt.closedCount} lớp đã chốt · ${debt.missingContractCount} thiếu hợp đồng`
                  : `${debt.closedCount} lớp đã chốt`
                : undefined
            }
            loading={loading && !data}
          />
          <StatCard
            label="Đã thu"
            value={<KpiMoney value={debt?.collected ?? 0} />}
            tone="positive"
            loading={loading && !data}
          />
          <StatCard
            label="Thu dư"
            value={<KpiMoney value={debt?.overpaid ?? 0} />}
            tone="muted"
            hint="Đã thu nhiều hơn dự kiến"
            loading={loading && !data}
            className="max-lg:hidden"
          />
        </div>
        <DataTable
          columns={debtColumns}
          data={debt?.rows ?? []}
          keyExtractor={(r) => r._id}
          loading={loading && !data}
          error={error ?? undefined}
          onRetry={reload}
          onRowClick={openClass}
          pagination={{ pageSize: 20 }}
          emptyTitle="Chưa có lớp đã chốt trong mùa này"
          mobileCard={(r) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <ClassCell row={r} />
                <StatusBadge status={r.status} />
              </div>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted-foreground">Còn lại</span>
                <RemainingValue row={r} />
              </div>
              <p className="text-xs text-muted-foreground tabular">
                {r.sale.name} · Đã thu {formatCurrency(r.collected)}
                {r.closed && !r.missingContract && ` / ${formatCurrency(r.expected)}`}
                {r.estimated && ' (ước tính)'}
                {r.missingContract && ` · ${missingLabel(r)}`}
              </p>
            </div>
          )}
        />
      </ReportSection>

      <ReportSection
        title="Theo sale"
        description="Số lớp của từng sale (sale phụ trách, không có thì người tạo lớp)."
      >
        <DataTable
          columns={saleColumns}
          data={data?.bySale ?? []}
          keyExtractor={(r) => r.key}
          loading={loading && !data}
          dense
          emptyTitle="Chưa có lớp trong mùa này"
          mobileCard={(r) => (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{r.name}</span>
                <span className="text-sm font-semibold tabular">{r.count} lớp</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CUSTOMER_STATUSES.filter((s) => r.counts[s] > 0).map((s) => (
                  <StatusCountChip key={s} status={s} count={r.counts[s]} />
                ))}
              </div>
            </div>
          )}
        />
      </ReportSection>
    </div>
  );
};

function StatusCountChip({ status, count }: { status: ReportClassRow['status']; count: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
      <span
        className={cn('h-1.5 w-1.5 rounded-full', badgeDotClass[CUSTOMER_STATUS_VARIANT[status]])}
        aria-hidden
      />
      {CUSTOMER_STATUS_LABELS[status]}
      <span className="font-semibold tabular">{count}</span>
    </span>
  );
}

export default ReportStatusPage;
