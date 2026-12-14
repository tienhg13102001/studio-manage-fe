import api from './api';
import type {
  ApiResponse,
  PaginatedApiResponse,
  PaginatedResponse,
  Transaction,
  TransactionResponse,
  TransactionSummaryRow,
  TransactionTotals,
} from '../types';

export const transactionService = {
  getAll: (params?: Record<string, string | number>) =>
    api.get<PaginatedApiResponse<TransactionResponse>>('/transactions', { params }).then(
      (r) =>
        ({ data: r.data.data, ...r.data.pagination }) as PaginatedResponse<TransactionResponse> & {
          totals?: TransactionTotals;
        },
    ),
  getOne: (id: string) =>
    api.get<ApiResponse<TransactionResponse>>(`/transactions/${id}`).then((r) => r.data.data),
  create: (data: Partial<Transaction>) =>
    api.post<ApiResponse<TransactionResponse>>('/transactions', data).then((r) => r.data.data),
  update: (id: string, data: Partial<Transaction>) =>
    api.put<ApiResponse<TransactionResponse>>(`/transactions/${id}`, data).then((r) => r.data.data),
  remove: (id: string) => api.delete<ApiResponse<null>>(`/transactions/${id}`).then((r) => r.data),
  /** Kế toán xác nhận / bỏ xác nhận đã nhận một khoản thu. */
  confirmIncome: (id: string, confirmed: boolean) =>
    api
      .patch<ApiResponse<TransactionResponse>>(`/transactions/${id}/confirm-income`, { confirmed })
      .then((r) => r.data.data),
  /** Kế toán xác nhận / bỏ xác nhận nhiều khoản thu một lần. */
  confirmIncomeBulk: (ids: string[], confirmed: boolean) =>
    api
      .post<ApiResponse<{ requested: number; updated: number; skipped: string[] }>>(
        '/transactions/confirm-income',
        {
          ids,
          confirmed,
        },
      )
      .then((r) => r.data.data),
  getSummary: (params?: { dateFrom?: string; dateTo?: string; season?: string }) =>
    api
      .get<ApiResponse<TransactionSummaryRow[]>>('/transactions/summary', { params })
      .then((r) => r.data.data),
};
