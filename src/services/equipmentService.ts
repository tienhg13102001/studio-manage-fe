import api from './api';
import type {
  ApiResponse,
  Equipment,
  EquipmentInput,
  EquipmentLog,
  EquipmentStatus,
} from '../types';

export const equipmentService = {
  /** Danh sách không kèm ảnh lớn (chỉ thumbnail). */
  getAll: () => api.get<ApiResponse<Equipment[]>>('/equipment').then((r) => r.data.data),
  /** Thiết bị người đăng nhập đang cầm. */
  getMine: () =>
    api
      .get<ApiResponse<Equipment[]>>('/equipment', { params: { holder: 'me' } })
      .then((r) => r.data.data),
  getOne: (id: string) =>
    api.get<ApiResponse<Equipment>>(`/equipment/${id}`).then((r) => r.data.data),
  getLogs: (id: string) =>
    api.get<ApiResponse<EquipmentLog[]>>(`/equipment/${id}/logs`).then((r) => r.data.data),
  create: (data: EquipmentInput) =>
    api.post<ApiResponse<Equipment>>('/equipment', data).then((r) => r.data.data),
  update: (id: string, data: EquipmentInput) =>
    api.put<ApiResponse<Equipment>>(`/equipment/${id}`, data).then((r) => r.data.data),
  remove: (id: string): Promise<void> =>
    api.delete<ApiResponse<null>>(`/equipment/${id}`).then(() => undefined),
  assign: (id: string, userId: string, note?: string) =>
    api
      .post<ApiResponse<Equipment>>(`/equipment/${id}/assign`, { userId, note })
      .then((r) => r.data.data),
  returnToStorage: (id: string, note?: string) =>
    api.post<ApiResponse<Equipment>>(`/equipment/${id}/return`, { note }).then((r) => r.data.data),
  changeStatus: (id: string, status: Exclude<EquipmentStatus, 'in_use'>, note?: string) =>
    api
      .post<ApiResponse<Equipment>>(`/equipment/${id}/status`, { status, note })
      .then((r) => r.data.data),
};
