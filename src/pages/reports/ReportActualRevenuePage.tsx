import { useNavigate } from 'react-router-dom';
import { DataTable, PageHeader, StatCard, type Column } from '@/components/ui';
import {
  BreakdownGrid,
  ClassCell,
  ExpectedValue,
  RemainingValue,
  ReportBlockSkeleton,
  ReportError,
  ReportSection,
  KpiMoney,
} from '@/components/reports/ReportParts';
import { REPORT_BAR_COLOR, missingLabel } from '@/components/reports/reportUtils';

import { useSeasonReport } from '@/hooks/useSeasonReport';
import { cn } from '@/lib/utils';
import { reportService } from '@/services/reportService';
import { CUSTOMER_STATUS_LABELS, type ReportClassRow } from '@/types';
import { formatCurrency, formatPercent } from '@/utils/format';

/** Tỉ lệ đã thu của lớp; null khi lớp chưa có giá trị dự kiến. */
const ratioOf = (r: ReportClassRow): number | null =>
  r.closed && r.expected > 0 ? r.collected / r.expected : null;

function CollectedRatio({ row }: { row: ReportClassRow }) {
  const ratio = ratioOf(row);
  if (ratio === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-muted max-md:hidden" aria-hidden>
        <span
          className="block h-full rounded-full"
          style={{ width: `${Math.min(1, ratio) * 100}%`, background: REPORT_BAR_COLOR.actual }}
        />
      </span>
      <span className={cn('w-11 text-right tabular', ratio >= 1 && 'font-semibold')}>
        {formatPercent(ratio)}
      </span>
    </span>
  );
}

const ReportActualRevenuePage = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload, seasonLabel } = useSeasonReport(
    reportService.getActualRevenue,
  );
  const openClass = (row: ReportClassRow) => navigate(`/customers/${row._id}`);
  const initial = loading && !data;

  const columns: Column<ReportClassRow>[] = [
    {
      key: 'class',
      header: 'Lớp',
      render: (r) => <ClassCell row={r} />,
      className: 'max-w-[280px]',
    },
    { key: 'sale', header: 'Sale', render: (r) => r.sale.name },
    {
      key: 'package',
      header: 'Gói',
      render: (r) => r.package.name,
      className: 'max-2xl:hidden',
    },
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
      render: (r) => <span className="font-semibold tabular">{formatCurrency(r.collected)}</span>,
    },
    {
      key: 'remaining',
      header: 'Còn lại',
      align: 'right',
      render: (r) => <RemainingValue row={r} />,
    },
    { key: 'ratio', header: '% đã thu', align: 'right', render: (r) => <CollectedRatio row={r} /> },
  ];

  const header = (
    <PageHeader
      title="Doanh thu thực tế"
      description={data ? `${seasonLabel} · ${data.payingCount} lớp đã nộp tiền` : seasonLabel}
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

  const closedRatio = data && data.expected > 0 ? data.collectedFromClosed / data.expected : null;

  return (
    <div className="space-y-8">
      <div>
        {header}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <StatCard
            label="Đã thu"
            value={<KpiMoney value={data?.total ?? 0} />}
            tone="positive"
            hint={
              <>
                Chỉ tính khoản thu gắn với lớp của mùa
                {data && (
                  <span className="block tabular">
                    Thu không gắn lớp: {formatCurrency(data.unlinkedIncome)} (không cộng vào)
                  </span>
                )}
              </>
            }
            loading={initial}
            className="max-lg:col-span-2"
          />
          <StatCard
            label="Dự kiến (lớp đã chốt)"
            value={<KpiMoney value={data?.expected ?? 0} />}
            loading={initial}
          />
          <StatCard
            label="Tỉ lệ đã thu"
            value={closedRatio === null ? '—' : formatPercent(closedRatio)}
            hint={data ? `${formatCurrency(data.collectedFromClosed)} từ lớp đã chốt` : undefined}
            loading={initial}
          />
        </div>
      </div>

      <ReportSection title="Phân bổ">
        {initial ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
            <ReportBlockSkeleton />
            <ReportBlockSkeleton className="max-lg:hidden" />
            <ReportBlockSkeleton className="max-2xl:hidden" />
          </div>
        ) : (
          data && (
            <BreakdownGrid
              bySale={data.bySale}
              bySchool={data.bySchool}
              byPackage={data.byPackage}
              color={REPORT_BAR_COLOR.actual}
            />
          )
        )}
      </ReportSection>

      <ReportSection
        title="Chi tiết theo lớp"
        description="Lớp đã chốt và lớp đã nộp tiền, sắp theo số đã thu."
      >
        <DataTable
          columns={columns}
          data={data?.rows ?? []}
          keyExtractor={(r) => r._id}
          loading={initial}
          error={error ?? undefined}
          onRetry={reload}
          onRowClick={openClass}
          pagination={{ pageSize: 20 }}
          emptyTitle="Chưa có khoản thu nào gắn với lớp"
          mobileCard={(r) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <ClassCell row={r} />
                <span className="shrink-0 font-semibold tabular">
                  {formatCurrency(r.collected)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="min-w-0 truncate">
                  {r.sale.name}
                  {r.closed && !r.missingContract && (
                    <>
                      {' '}
                      · Còn lại {r.remaining < 0 ? 'thu dư ' : ''}
                      {formatCurrency(Math.abs(r.remaining))}
                    </>
                  )}
                  {r.missingContract && ` · ${missingLabel(r)}`}
                  {!r.closed && ` · ${CUSTOMER_STATUS_LABELS[r.status]}`}
                </span>
                <CollectedRatio row={r} />
              </div>
            </div>
          )}
        />
      </ReportSection>
    </div>
  );
};

export default ReportActualRevenuePage;
