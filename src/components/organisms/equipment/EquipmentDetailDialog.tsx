import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Camera,
  PackageCheck,
  Pencil,
  RefreshCcw,
  RotateCw,
  Trash2,
  UserRoundPlus,
} from 'lucide-react';
import { Button, Modal, Skeleton } from '@/components/ui';
import { badgeDotClass } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { equipmentService } from '@/services/equipmentService';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';
import type { Equipment, EquipmentLog } from '@/types';
import {
  EQUIPMENT_STATUS_LABEL,
  EQUIPMENT_STATUS_VARIANT,
  describeLog,
  isAssignable,
  userLabel,
} from './constants';
import { EquipmentStatusBadge } from './EquipmentParts';
import type { EquipmentAction } from './EquipmentActionDialog';

export interface EquipmentDetailDialogProps {
  /** Bản tóm tắt từ danh sách để hiện ngay trong lúc tải chi tiết. */
  equipment: Equipment | null;
  onOpenChange: (open: boolean) => void;
  canManage: boolean;
  /** Đổi giá trị để tải lại chi tiết + lịch sử (sau khi giao/nhận/sửa). */
  reloadKey: number;
  onAction: (action: EquipmentAction, equipment: Equipment) => void;
  onEdit: (equipment: Equipment) => void;
  onDelete: (equipment: Equipment) => void;
}

const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex items-baseline justify-between gap-3 py-2">
    <dt className="shrink-0 text-[13px] text-muted-foreground">{label}</dt>
    <dd className="min-w-0 text-right text-sm text-foreground">{value}</dd>
  </div>
);

const Timeline = ({ logs }: { logs: EquipmentLog[] }) => (
  <ol className="relative space-y-4 border-l border-border pl-5">
    {logs.map((log) => {
      const variant =
        log.action === 'status' && log.toStatus
          ? EQUIPMENT_STATUS_VARIANT[log.toStatus]
          : log.action === 'return'
            ? EQUIPMENT_STATUS_VARIANT.available
            : EQUIPMENT_STATUS_VARIANT.in_use;
      return (
        <li key={log._id} className="relative">
          <span
            aria-hidden
            className={cn(
              'absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-card',
              badgeDotClass[variant],
            )}
          />
          <p className="text-sm font-medium text-foreground">{describeLog(log)}</p>
          {log.action === 'status' && log.fromUser && (
            <p className="text-[13px] text-muted-foreground">Gỡ khỏi {userLabel(log.fromUser)}</p>
          )}
          {log.note && (
            <p className="mt-0.5 whitespace-pre-line break-words text-[13px] text-foreground/80">
              “{log.note}”
            </p>
          )}
          <p className="tabular mt-0.5 text-xs text-muted-foreground">
            {formatDateTime(log.createdAt)}
            {log.performedBy && ` · ${userLabel(log.performedBy)}`}
          </p>
        </li>
      );
    })}
  </ol>
);

const EquipmentDetailDialog = ({
  equipment,
  onOpenChange,
  canManage,
  reloadKey,
  onAction,
  onEdit,
  onDelete,
}: EquipmentDetailDialogProps) => {
  const id = equipment?._id;
  const [detail, setDetail] = useState<Equipment | null>(null);
  const [logs, setLogs] = useState<EquipmentLog[] | null>(null);
  const [error, setError] = useState(false);

  /** Tăng để tải lại (nút "Thử lại"). */
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setDetail(null);
    setLogs(null);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    // Bỏ phản hồi cũ: người dùng có thể đã mở thiết bị khác (hoặc tải lại) trước khi request xong
    let cancelled = false;
    setError(false);
    Promise.all([equipmentService.getOne(id), equipmentService.getLogs(id)])
      .then(([d, l]) => {
        if (cancelled) return;
        setDetail(d);
        setLogs(l);
      })
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey, retry]);

  if (!equipment) return null;
  // Bản từ trang (cập nhật ngay sau mỗi thao tác) thắng bản chi tiết đã tải; chỉ lấy ảnh lớn từ chi tiết.
  // Chi tiết của thiết bị khác (id khác) không bao giờ được trộn vào.
  const fetched = detail && detail._id === equipment._id ? detail : null;
  const eq: Equipment = fetched
    ? { ...fetched, ...equipment, image: fetched.image ?? equipment.image }
    : equipment;
  // Theo trạng thái, không theo holder: người cầm có thể đã bị xoá (holder populate ra null)
  const inUse = eq.status === 'in_use';
  const image = eq.image ?? null;
  const assignable = isAssignable(eq.status);

  return (
    <Modal
      open={!!equipment}
      onOpenChange={onOpenChange}
      title={eq.name}
      description={[eq.type?.name, eq.serial].filter(Boolean).join(' · ') || undefined}
      size="md"
      contentClassName="sm:max-w-[760px]"
      icon={<Camera />}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)] md:gap-6">
        <div className="space-y-4">
          <div className="aspect-[4/3] overflow-hidden rounded-lg border bg-muted">
            {image ? (
              <img src={image} alt={eq.name} className="h-full w-full object-cover" />
            ) : !detail && !error && eq.thumbnail ? (
              <img
                src={eq.thumbnail}
                alt={eq.name}
                className="h-full w-full object-cover blur-[2px]"
              />
            ) : (
              <span className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-foreground/40">
                <Camera className="h-8 w-8" />
                <span className="text-xs">Chưa có ảnh</span>
              </span>
            )}
          </div>

          <div className="rounded-lg border bg-card px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-muted-foreground">Trạng thái</span>
              <EquipmentStatusBadge status={eq.status} />
            </div>
            <div className="mt-2.5 border-t pt-2.5">
              <p className="text-[13px] text-muted-foreground">Người đang cầm</p>
              {inUse ? (
                <p className="mt-0.5 text-[15px] font-semibold text-foreground">
                  {userLabel(eq.holder)}
                  {eq.heldSince && (
                    <span className="tabular block text-xs font-normal text-muted-foreground">
                      Từ {formatDateTime(eq.heldSince)}
                    </span>
                  )}
                </p>
              ) : (
                <p className="mt-0.5 text-sm text-foreground">
                  {eq.status === 'available' ? 'Trong kho' : 'Không ai cầm'}
                </p>
              )}
            </div>
          </div>

          {canManage && (
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="col-span-2 max-sm:h-11"
                onClick={() => onAction('assign', eq)}
                disabled={!assignable}
                title={
                  assignable ? undefined : 'Chuyển về “Trong kho” trước khi giao cho người khác'
                }
              >
                {inUse ? <ArrowRightLeft /> : <UserRoundPlus />}
                {inUse ? 'Chuyển cho…' : 'Giao cho…'}
              </Button>
              <Button
                variant="outline"
                className="max-sm:h-11"
                onClick={() => onAction('return', eq)}
                disabled={!inUse}
              >
                <PackageCheck />
                Nhận lại
              </Button>
              <Button
                variant="outline"
                className="max-sm:h-11"
                onClick={() => onAction('status', eq)}
              >
                <RefreshCcw />
                Đổi trạng thái
              </Button>
              {!assignable && (
                <p className="col-span-2 text-xs text-muted-foreground">
                  Đang “{EQUIPMENT_STATUS_LABEL[eq.status]}”: đổi trạng thái về “Trong kho” để giao
                  lại.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="min-w-0 space-y-5">
          <dl className="divide-y rounded-lg border bg-card px-3.5">
            <InfoRow label="Loại" value={eq.type?.name ?? 'Không phân loại'} />
            <InfoRow
              label="Số serial / mã"
              value={eq.serial ? <span className="tabular">{eq.serial}</span> : '—'}
            />
            {/* Giá mua chỉ Superadmin/Admin xem được (server cũng không trả giá cho vai trò khác) */}
            {canManage && (
              <InfoRow
                label="Giá mua"
                value={
                  eq.purchasePrice != null ? (
                    <span className="tabular">{formatCurrency(eq.purchasePrice)}</span>
                  ) : (
                    '—'
                  )
                }
              />
            )}
            <InfoRow
              label="Ngày mua"
              value={
                eq.purchaseDate ? (
                  <span className="tabular">{formatDate(eq.purchaseDate)}</span>
                ) : (
                  '—'
                )
              }
            />
            {eq.note && (
              <div className="py-2">
                <dt className="text-[13px] text-muted-foreground">Ghi chú</dt>
                <dd className="mt-0.5 whitespace-pre-line break-words text-sm">{eq.note}</dd>
              </div>
            )}
          </dl>

          <section aria-labelledby="equipment-history">
            <h3
              id="equipment-history"
              className="mb-3 border-b border-foreground/80 pb-1.5 font-display text-lg font-bold"
            >
              Lịch sử
            </h3>
            {error ? (
              <div role="alert" className="flex items-center gap-2 text-sm text-destructive">
                <AlertTriangle className="h-4 w-4" />
                Không tải được chi tiết.
                <Button variant="outline" size="sm" onClick={() => setRetry((n) => n + 1)}>
                  <RotateCw />
                  Thử lại
                </Button>
              </div>
            ) : !logs ? (
              <div role="status" className="space-y-3">
                <span className="sr-only">Đang tải…</span>
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-3/5" />
              </div>
            ) : logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Chưa có lần giao, nhận hay đổi trạng thái nào.
              </p>
            ) : (
              <Timeline logs={logs} />
            )}
          </section>

          {canManage && (
            <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
              <Button
                variant="ghost"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => onDelete(eq)}
              >
                <Trash2 />
                Xoá thiết bị
              </Button>
              <Button variant="outline" onClick={() => onEdit(eq)}>
                <Pencil />
                Sửa thông tin
              </Button>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default EquipmentDetailDialog;
