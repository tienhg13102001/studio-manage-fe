import api from './api';
import type { ApiResponse, EquipmentType, EquipmentTypeInput, EquipmentTypeUsage } from '../types';

export const equipmentTypeService = {
  getAll: () => api.get<ApiResponse<EquipmentType[]>>('/equipment-types').then((r) => r.data.data),
  create: (data: EquipmentTypeInput) =>
    api.post<ApiResponse<EquipmentType>>('/equipment-types', data).then((r) => r.data.data),
  update: (id: string, data: EquipmentTypeInput) =>
    api.put<ApiResponse<EquipmentType>>(`/equipment-types/${id}`, data).then((r) => r.data.data),
  remove: (id: string): Promise<void> =>
    api.delete<ApiResponse<null>>(`/equipment-types/${id}`).then(() => undefined),
  getUsage: (id: string) =>
    api
      .get<ApiResponse<EquipmentTypeUsage>>(`/equipment-types/${id}/usage`)
      .then((r) => r.data.data),
};
