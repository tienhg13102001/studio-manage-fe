import { useNavigate } from 'react-router-dom';
import { DataTable, PageHeader, StatCard, type Column } from '@/components/ui';
import {
  BreakdownGrid,
  ClassCell,
  EstimatedBadge,
  MissingBadge,
  ReportBlockSkeleton,
  ReportError,
  ReportSection,
  StatusBadge,
  KpiMoney,
} from '@/components/reports/ReportParts';
import { REPORT_BAR_COLOR, missingLabel } from '@/components/reports/reportUtils';

import { useSeasonReport } from '@/hooks/useSeasonReport';
import { reportService } from '@/services/reportService';
import type { ReportClassRow } from '@/types';
import { formatCurrency } from '@/utils/format';

const ReportExpectedRevenuePage = () => {
  const navigate = useNavigate();
  const { data, loading, error, reload, seasonLabel } = useSeasonReport(
    reportService.getExpectedRevenue,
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
    { key: 'package', header: 'Gói', render: (r) => r.package.name },
    {
      key: 'members',
      header: 'Sĩ số',
      align: 'right',
      render: (r) => <span className="tabular">{r.members}</span>,
    },
    {
      key: 'value',
      header: 'Giá trị',
      align: 'right',
      render: (r) => (
        <span className="inline-flex items-center justify-end gap-2">
          {r.estimated && <EstimatedBadge source={r.estimateSource} />}
          <span className="font-semibold tabular">{formatCurrency(r.expected)}</span>
        </span>
      ),
    },
  ];

  const missingColumns: Column<ReportClassRow>[] = [
    {
      key: 'class',
      header: 'Lớp',
      render: (r) => <ClassCell row={r} />,
      className: 'max-w-[280px]',
    },
    { key: 'sale', header: 'Sale', render: (r) => r.sale.name },
    { key: 'status', header: 'Trạng thái', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'reason', header: 'Lý do', render: (r) => <MissingBadge row={r} /> },
    {
      key: 'members',
      header: 'Sĩ số',
      align: 'right',
      render: (r) => <span className="tabular">{r.members}</span>,
    },
  ];

  const header = (
    <PageHeader
      title="Doanh thu dự kiến"
      description={data ? `${seasonLabel} · ${data.closedCount} lớp đã chốt` : seasonLabel}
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

  const missingCount = data?.missingContract.length ?? 0;

  return (
    <div className="space-y-8">
      <div>
        {header}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Tổng dự kiến"
            value={<KpiMoney value={data?.total ?? 0} />}
            hint="Lớp đã chốt (từ Đã cọc trở đi)"
            loading={initial}
            className="max-lg:col-span-2"
          />
          <StatCard
            label="Theo hợp đồng"
            value={<KpiMoney value={data?.fromContracts ?? 0} />}
            hint="Tổng tiền in trên hợp đồng"
            loading={initial}
          />
          <StatCard
            label="Ước tính"
            value={<KpiMoney value={data?.estimated ?? 0} />}
            hint={
              data
                ? `${data.estimatedCount} lớp · giá/HS × sĩ số${
                    data.packagePriceCount ? ` (${data.packagePriceCount} theo giá gói)` : ''
                  }`
                : undefined
            }
            loading={initial}
          />
          <StatCard
            label="Thiếu hợp đồng"
            value={`${missingCount} lớp`}
            tone={missingCount ? 'negative' : 'muted'}
            hint="Chưa tính vào tổng"
            loading={initial}
            className="max-lg:col-span-2"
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
              color={REPORT_BAR_COLOR.expected}
            />
          )
        )}
      </ReportSection>

      <ReportSection title="Chi tiết theo lớp">
        <DataTable
          columns={columns}
          data={data?.rows ?? []}
          keyExtractor={(r) => r._id}
          loading={initial}
          error={error ?? undefined}
          onRetry={reload}
          onRowClick={openClass}
          pagination={{ pageSize: 20 }}
          emptyTitle="Chưa có lớp đã chốt có giá trị"
          mobileCard={(r) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <ClassCell row={r} />
                <span className="shrink-0 font-semibold tabular">{formatCurrency(r.expected)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span className="min-w-0 truncate">
                  {r.sale.name} · {r.package.name} · {r.members} HS
                </span>
                {r.estimated && <EstimatedBadge source={r.estimateSource} />}
              </div>
            </div>
          )}
        />
      </ReportSection>

      <ReportSection
        title="Thiếu hợp đồng"
        description="Lớp đã chốt chưa tính được giá trị (hợp đồng không có tổng tiền, giá/HS, gói không có giá; hoặc sĩ số = 0) — chưa tính vào doanh thu dự kiến."
      >
        <DataTable
          columns={missingColumns}
          data={data?.missingContract ?? []}
          keyExtractor={(r) => r._id}
          loading={initial}
          onRowClick={openClass}
          dense
          emptyTitle="Mọi lớp đã chốt đều có hợp đồng"
          mobileCard={(r) => (
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <ClassCell row={r} />
                <StatusBadge status={r.status} />
              </div>
              <p className="text-xs text-muted-foreground tabular">
                {r.sale.name} · {r.members} HS ·{' '}
                <span className="font-medium text-destructive">{missingLabel(r)}</span>
              </p>
            </div>
          )}
        />
      </ReportSection>
    </div>
  );
};

export default ReportExpectedRevenuePage;
