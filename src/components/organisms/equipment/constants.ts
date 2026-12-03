import { badgeDotClass } from '@/components/ui/badge';
import type { EquipmentLog, EquipmentStatus, EquipmentUser } from '@/types';

export const EQUIPMENT_STATUS_LABEL: Record<EquipmentStatus, string> = {
  available: 'Trong kho',
  in_use: 'Đang có người cầm',
  repair: 'Đang sửa/bảo hành',
  broken: 'Hỏng',
  lost: 'Mất',
  retired: 'Ngừng sử dụng',
};

type StatusVariant = keyof typeof badgeDotClass;

/**
 * Màu trạng thái (Badge): trong kho xanh lá, có người cầm xanh xám, đang sửa vàng nâu, hỏng đỏ,
 * ngừng dùng xám. "Mất" dùng tím để phân biệt với "Hỏng" (cả hai đều là trạng thái lỗi).
 */
export const EQUIPMENT_STATUS_VARIANT: Record<EquipmentStatus, StatusVariant> = {
  available: 'success',
  in_use: 'info',
  repair: 'warning',
  broken: 'danger',
  lost: 'violet',
  retired: 'neutral',
};

export const EQUIPMENT_STATUS_ORDER: EquipmentStatus[] = [
  'available',
  'in_use',
  'repair',
  'broken',
  'lost',
  'retired',
];

/** Trạng thái đặt được qua "Đổi trạng thái" (Đang có người cầm chỉ đạt được bằng "Giao cho…"). */
export type SettableEquipmentStatus = Exclude<EquipmentStatus, 'in_use'>;
export const SETTABLE_STATUSES: SettableEquipmentStatus[] = [
  'available',
  'repair',
  'broken',
  'lost',
  'retired',
];

/** Chỉ giao được khi thiết bị đang trong kho hoặc đang có người cầm (chuyển thẳng). */
export const isAssignable = (status: EquipmentStatus) =>
  status === 'available' || status === 'in_use';

export const userLabel = (u: EquipmentUser | null | undefined) =>
  u ? u.name || u.username : 'Không rõ';

/** Chuẩn hoá tên loại để so trùng (giống backend equipmentTypeController). */
export const normalizeTypeName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');

export const errMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** Một dòng mô tả cho mục lịch sử. */
export const describeLog = (log: EquipmentLog): string => {
  switch (log.action) {
    case 'assign':
      return `Giao cho ${userLabel(log.toUser)}`;
    case 'transfer':
      return `Chuyển từ ${userLabel(log.fromUser)} sang ${userLabel(log.toUser)}`;
    case 'return':
      return `Nhận lại từ ${userLabel(log.fromUser)}`;
    case 'status': {
      const to = log.toStatus ? EQUIPMENT_STATUS_LABEL[log.toStatus] : '';
      const from = log.fromStatus ? EQUIPMENT_STATUS_LABEL[log.fromStatus] : '';
      return from ? `${from} → ${to}` : `Chuyển sang ${to}`;
    }
  }
};
