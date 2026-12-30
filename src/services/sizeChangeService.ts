import api from './api';
import type { ApiResponse, School } from '../types';

export interface SizeChangeItem {
  costume: string;
  currentSize: string;
  newSize: string;
  /** Ghi chú của học sinh (không bắt buộc) */
  note?: string;
}

export interface PublicSizeChangeData {
  customer: { _id: string; className: string; schoolId: Pick<School, '_id' | 'name'> | null };
  locked: boolean;
  students: {
    _id: string;
    name: string;
    gender: 'male' | 'female';
    costumes: { _id: string; name: string }[];
  }[];
  requests: (SizeChangeItem & { student: string })[];
}

export interface SizeChangeRequest {
  _id: string;
  student: { _id: string; name: string };
  costume: { _id: string; name: string };
  currentSize: string;
  newSize: string;
  note?: string;
  updatedAt: string;
}

export const sizeChangeService = {
  /** Public (no-auth) — link đổi size gửi học sinh */
  getPublic: (customer: string) =>
    api
      .get<ApiResponse<PublicSizeChangeData>>(`/public/size-changes/${customer}`)
      .then((r) => r.data.data),
  /** Thay toàn bộ yêu cầu của 1 học sinh; items rỗng = huỷ. */
  savePublic: (customer: string, student: string, items: SizeChangeItem[]) =>
    api
      .put<ApiResponse<null>>(`/public/size-changes/${customer}/students/${student}`, { items })
      .then((r) => r.data),
  getForCustomer: (customer: string) =>
    api
      .get<
        ApiResponse<{ locked: boolean; requests: SizeChangeRequest[] }>
      >(`/customers/${customer}/size-changes`)
      .then((r) => r.data.data),
  /** Xoá yêu cầu của cả lớp, hoặc của 1 học sinh khi truyền `student`. */
  remove: (customer: string, student?: string) =>
    api
      .delete<
        ApiResponse<{ deleted: number }>
      >(`/customers/${customer}/size-changes${student ? `/students/${student}` : ''}`)
      .then((r) => r.data.data),
  /** Xoá 1 yêu cầu (1 món của 1 học sinh). */
  removeOne: (customer: string, requestId: string) =>
    api
      .delete<ApiResponse<{ deleted: number }>>(`/customers/${customer}/size-changes/${requestId}`)
      .then((r) => r.data.data),
  /** Nhân viên sửa 1 yêu cầu (size hiện tại, size đổi, ghi chú). */
  update: (
    customer: string,
    requestId: string,
    data: Pick<SizeChangeRequest, 'currentSize' | 'newSize' | 'note'>,
  ) =>
    api
      .put<
        ApiResponse<Pick<SizeChangeRequest, 'currentSize' | 'newSize' | 'note'>>
      >(`/customers/${customer}/size-changes/${requestId}`, data)
      .then((r) => r.data.data),
  setLock: (customer: string, locked: boolean) =>
    api
      .put<ApiResponse<{ locked: boolean }>>(`/customers/${customer}/size-change-lock`, { locked })
      .then((r) => r.data.data),
};
