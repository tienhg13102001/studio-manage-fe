import type { ReportClassRow } from '@/types';

/** Màu cột (một chuỗi số liệu / biểu đồ) — đã kiểm tra tương phản trên nền thẻ sáng & tối. */
export const REPORT_BAR_COLOR = {
  expected: '#0284c7',
  actual: '#059669',
} as const;

/** Nhãn lớp đã chốt chưa có giá trị dự kiến, theo lý do. */
export const missingLabel = (row: Pick<ReportClassRow, 'missingReason'>) =>
  row.missingReason === 'no_members' ? 'Thiếu sĩ số' : 'Thiếu hợp đồng';
