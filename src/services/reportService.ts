import api from './api';
import type {
  ActualRevenueReport,
  ApiResponse,
  ExpectedRevenueReport,
  StatusReport,
} from '../types';

const params = (season?: string) => (season ? { season } : undefined);

export const reportService = {
  getStatus: (season?: string) =>
    api
      .get<ApiResponse<StatusReport>>('/reports/status', { params: params(season) })
      .then((r) => r.data.data),
  getExpectedRevenue: (season?: string) =>
    api
      .get<ApiResponse<ExpectedRevenueReport>>('/reports/expected-revenue', {
        params: params(season),
      })
      .then((r) => r.data.data),
  getActualRevenue: (season?: string) =>
    api
      .get<ApiResponse<ActualRevenueReport>>('/reports/actual-revenue', {
        params: params(season),
      })
      .then((r) => r.data.data),
};
