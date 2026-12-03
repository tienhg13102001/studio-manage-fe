import { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, Check, PackageCheck, RefreshCcw, UserRoundPlus } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Button,
  Combobox,
  FormField,
  Modal,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from '@/components/ui';
import { badgeDotClass } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { equipmentService } from '@/services/equipmentService';
import { userService } from '@/services/userService';
import type { Equipment, User } from '@/types';
import {
  EQUIPMENT_STATUS_LABEL,
  EQUIPMENT_STATUS_VARIANT,
  SETTABLE_STATUSES,
  errMessage,
  userLabel,
  type SettableEquipmentStatus,
} from './constants';

export type EquipmentAction = 'assign' | 'return' | 'status';

export interface EquipmentActionDialogProps {
  action: EquipmentAction | null;
  equipment: Equipment | null;
  onOpenChange: (open: boolean) => void;
  onDone: (equipment: Equipment) => void;
}

const EquipmentActionDialog = ({
  action,
  equipment,
  onOpenChange,
  onDone,
}: EquipmentActionDialogProps) => {
  const open = !!action && !!equipment;
  const [users, setUsers] = useState<User[] | null>(null);
  const [usersError, setUsersError] = useState(false);
  /** Tăng để tải lại danh sách tài khoản (nút "Thử lại"). */
  const [usersReload, setUsersReload] = useState(0);
  const [userId, setUserId] = useState('');
  const [status, setStatus] = useState<SettableEquipmentStatus | ''>('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUserId('');
    setStatus('');
    setNote('');
  }, [open, action, equipment?._id]);

  useEffect(() => {
    if (action !== 'assign' || users) return;
    let cancelled = false;
    setUsersError(false);
    userService
      .getAll()
      .then((list) => !cancelled && setUsers(list))
      .catch(() => !cancelled && setUsersError(true));
    return () => {
      cancelled = true;
    };
  }, [action, users, usersReload]);

  const holderId = equipment?.holder?._id;
  const userOptions = useMemo(
    () =>
      (users ?? [])
        .filter((u) => u.isActive && u._id !== holderId)
        .sort((a, b) => (a.name || a.username).localeCompare(b.name || b.username, 'vi'))
        .map((u) => ({ value: u._id, label: u.name || u.username, meta: u.username })),
    [users, holderId],
  );

  if (!equipment) return null;
  const holder = equipment.holder;
  // Theo trạng thái, không theo holder: người cầm có thể đã bị xoá (holder populate ra null)
  const inUse = equipment.status === 'in_use';
  const isTransfer = action === 'assign' && inUse;

  const submit = async () => {
    if (saving || !action) return;
    setSaving(true);
    try {
      let updated: Equipment;
      if (action === 'assign') {
        updated = await equipmentService.assign(equipment._id, userId, note.trim());
        const to = userOptions.find((o) => o.value === userId)?.label ?? '';
        toast.success(
          isTransfer
            ? `Đã chuyển ${equipment.name} từ ${userLabel(holder)} sang ${to}.`
            : `Đã giao ${equipment.name} cho ${to}.`,
        );
      } else if (action === 'return') {
        updated = await equipmentService.returnToStorage(equipment._id, note.trim());
        toast.success(`Đã nhận lại ${equipment.name} về kho.`);
      } else {
        if (!status) return;
        updated = await equipmentService.changeStatus(equipment._id, status, note.trim());
        toast.success(`${equipment.name}: ${EQUIPMENT_STATUS_LABEL[status]}.`);
      }
      onDone(updated);
      onOpenChange(false);
    } catch (err) {
      toast.error(errMessage(err, 'Không thực hiện được, vui lòng thử lại.'));
      // 409 = thiết bị đã đổi ở nơi khác: tải lại để dòng trong danh sách và chi tiết khớp thực tế
      if ((err as { response?: { status?: number } })?.response?.status === 409) {
        try {
          onDone(await equipmentService.getOne(equipment._id));
          onOpenChange(false);
        } catch {
          // Giữ hộp thoại mở; lỗi đã được báo ở trên
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const canSubmit =
    action === 'assign' ? !!userId : action === 'status' ? !!status : action === 'return';

  const title =
    action === 'assign'
      ? isTransfer
        ? 'Chuyển cho người khác'
        : 'Giao thiết bị'
      : action === 'return'
        ? 'Nhận lại về kho'
        : 'Đổi trạng thái';

  const confirmLabel =
    action === 'assign'
      ? isTransfer
        ? 'Chuyển'
        : 'Giao'
      : action === 'return'
        ? 'Nhận lại'
        : 'Lưu';

  const icon =
    action === 'assign' ? (
      isTransfer ? (
        <ArrowRightLeft />
      ) : (
        <UserRoundPlus />
      )
    ) : action === 'return' ? (
      <PackageCheck />
    ) : (
      <RefreshCcw />
    );

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !saving && onOpenChange(o)}
      title={title}
      description={equipment.name}
      size="sm"
      contentClassName="sm:max-w-[440px]"
      icon={icon}
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            Huỷ
          </Button>
          <Button type="button" onClick={() => void submit()} disabled={!canSubmit || saving}>
            {saving ? <Spinner size="sm" /> : <Check />}
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 max-sm:space-y-3.5">
        {action === 'assign' && (
          <>
            {inUse && (
              <p className="rounded-md bg-muted/60 px-3 py-2.5 text-[13px] text-muted-foreground">
                <span className="font-semibold text-foreground">{userLabel(holder)}</span> đang cầm.
                Giao cho người khác sẽ ghi nhận {userLabel(holder)} trả và người mới nhận luôn,
                không cần nhập kho trước.
              </p>
            )}
            <FormField label="Người nhận" required>
              {usersError ? (
                <p className="text-sm text-destructive">
                  Không tải được danh sách tài khoản.{' '}
                  <button
                    type="button"
                    className="underline underline-offset-4"
                    onClick={() => setUsersReload((n) => n + 1)}
                  >
                    Thử lại
                  </button>
                </p>
              ) : (
                <Combobox
                  options={userOptions}
                  value={userId}
                  onChange={setUserId}
                  disabled={!users}
                  placeholder={users ? 'Chọn tài khoản…' : 'Đang tải tài khoản…'}
                  searchPlaceholder="Tìm theo tên…"
                  emptyText="Không có tài khoản phù hợp."
                  className="h-10 bg-card max-sm:h-11"
                />
              )}
            </FormField>
            <p className="text-xs text-muted-foreground">
              Người nhận được báo qua Telegram nếu đã liên kết.
            </p>
          </>
        )}

        {action === 'return' && (
          <p className="text-sm text-muted-foreground">
            {inUse ? (
              <>
                Ghi nhận <span className="font-semibold text-foreground">{userLabel(holder)}</span>{' '}
                đã trả thiết bị. Trạng thái chuyển về “Trong kho”.
              </>
            ) : (
              'Thiết bị đang không có ai cầm.'
            )}
          </p>
        )}

        {action === 'status' && (
          <>
            <FormField label="Trạng thái mới" required htmlFor="equipment-status">
              <Select
                value={status}
                onValueChange={(v) => v && setStatus(v as SettableEquipmentStatus)}
              >
                <SelectTrigger id="equipment-status" className="h-10 max-sm:h-11">
                  <SelectValue placeholder="Chọn trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  {SETTABLE_STATUSES.filter((s) => s !== equipment.status).map((s) => (
                    <SelectItem key={s} value={s}>
                      <span className="inline-flex items-center gap-2">
                        <span
                          aria-hidden
                          className={cn(
                            'h-2 w-2 rounded-full',
                            badgeDotClass[EQUIPMENT_STATUS_VARIANT[s]],
                          )}
                        />
                        {EQUIPMENT_STATUS_LABEL[s]}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            {inUse && (
              <p className="rounded-md bg-muted/60 px-3 py-2.5 text-[13px] text-muted-foreground">
                Thiết bị sẽ được gỡ khỏi{' '}
                <span className="font-semibold text-foreground">{userLabel(holder)}</span>; lịch sử
                vẫn giữ người cầm cuối.
              </p>
            )}
          </>
        )}

        <FormField label="Ghi chú" htmlFor="equipment-action-note">
          <Textarea
            id="equipment-action-note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              action === 'status' ? 'VD: Rơi vỡ ống kính, gửi hãng bảo hành…' : 'Không bắt buộc'
            }
          />
        </FormField>
      </div>
    </Modal>
  );
};

export default EquipmentActionDialog;
