import { useState, type KeyboardEvent } from 'react';
import { Check, CircleAlert, Layers, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button, ConfirmDialog, FormField, Input, Modal, Textarea } from '@/components/ui';
import { cn } from '@/lib/utils';
import { equipmentTypeService } from '@/services/equipmentTypeService';
import type { EquipmentType, EquipmentTypeUsage } from '@/types';
import { errMessage, normalizeTypeName } from './constants';

const DUPLICATE_MSG = 'Loại thiết bị đã tồn tại';

type EditorState = { mode: 'add' } | { mode: 'edit'; id: string };
type ApiError = { response?: { status?: number; data?: { data?: unknown } } };

export interface EquipmentTypeManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  types: EquipmentType[];
  equipmentCounts: ReadonlyMap<string, number>;
  /** Tải lại loại + thiết bị sau khi thêm/sửa/xoá. */
  onChanged: () => void | Promise<void>;
}

const blockedText = (name: string, usage: EquipmentTypeUsage) => {
  const names = usage.equipmentNames.join(', ');
  const more = usage.equipmentCount > usage.equipmentNames.length ? '…' : '';
  return `Loại “${name}” đang dùng cho ${usage.equipmentCount} thiết bị (${names}${more}). Chuyển các thiết bị sang loại khác trước khi xoá.`;
};

const EquipmentTypeManagerModal = ({
  open,
  onOpenChange,
  types,
  equipmentCounts,
  onChanged,
}: EquipmentTypeManagerModalProps) => {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [confirmType, setConfirmType] = useState<EquipmentType | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);

  const busy = saving || checkingId !== null;

  const openEditor = (next: EditorState, initial?: EquipmentType) => {
    if (busy) return;
    setEditor(next);
    setName(initial?.name ?? '');
    setDescription(initial?.description ?? '');
    setNameError(null);
  };

  const closeEditor = () => {
    setEditor(null);
    setNameError(null);
  };

  const refresh = async () => {
    try {
      await onChanged();
    } catch {
      toast.error('Không tải lại được danh sách');
    }
  };

  const save = async () => {
    if (!editor || saving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Nhập tên loại');
      return;
    }
    const editingId = editor.mode === 'edit' ? editor.id : null;
    const key = normalizeTypeName(trimmed);
    if (types.some((t) => t._id !== editingId && normalizeTypeName(t.name) === key)) {
      setNameError(DUPLICATE_MSG);
      return;
    }
    setSaving(true);
    let ok = false;
    try {
      const payload = { name: trimmed, description: description.trim() };
      if (editingId) await equipmentTypeService.update(editingId, payload);
      else await equipmentTypeService.create(payload);
      toast.success(editingId ? 'Đã cập nhật loại.' : 'Đã thêm loại.');
      closeEditor();
      ok = true;
    } catch (err) {
      if ((err as ApiError)?.response?.status === 409) setNameError(errMessage(err, DUPLICATE_MSG));
      else toast.error(errMessage(err, 'Có lỗi xảy ra, vui lòng thử lại.'));
    }
    if (ok) await refresh();
    setSaving(false);
  };

  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void save();
    }
  };

  const requestDelete = async (t: EquipmentType) => {
    if (busy) return;
    setCheckingId(t._id);
    try {
      const usage = await equipmentTypeService.getUsage(t._id);
      if (usage.equipmentCount > 0) setBlocked(blockedText(t.name, usage));
      else setConfirmType(t);
    } catch (err) {
      toast.error(errMessage(err, 'Có lỗi xảy ra, vui lòng thử lại.'));
    } finally {
      setCheckingId(null);
    }
  };

  const doDelete = async () => {
    if (!confirmType) return;
    const target = confirmType;
    setConfirmType(null);
    try {
      await equipmentTypeService.remove(target._id);
      toast.success('Đã xoá loại thiết bị.');
      if (editor?.mode === 'edit' && editor.id === target._id) closeEditor();
      await refresh();
    } catch (err) {
      const res = (err as ApiError)?.response;
      if (res?.status === 409 && res.data?.data) {
        setBlocked(blockedText(target.name, res.data.data as EquipmentTypeUsage));
      } else {
        toast.error(errMessage(err, 'Xoá thất bại, vui lòng thử lại.'));
      }
    }
  };

  const renderEditor = () => (
    <div className="space-y-3 rounded-lg border border-primary bg-muted/40 p-3.5">
      <FormField label="Tên loại" required htmlFor="equipment-type-name">
        <Input
          id="equipment-type-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (nameError) setNameError(null);
          }}
          onKeyDown={onNameKeyDown}
          autoFocus
          disabled={saving}
          placeholder="VD: Máy ảnh, Ống kính, Đèn flash…"
          aria-invalid={!!nameError}
          className={cn('max-sm:h-11', nameError && 'border-destructive')}
        />
        {nameError && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
            <CircleAlert className="h-3.5 w-3.5 shrink-0" />
            {nameError}
          </p>
        )}
      </FormField>
      <FormField label="Mô tả" htmlFor="equipment-type-description">
        <Textarea
          id="equipment-type-description"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={saving}
          className="resize-none"
        />
      </FormField>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="max-sm:h-11"
          onClick={closeEditor}
          disabled={saving}
        >
          Huỷ
        </Button>
        <Button type="button" className="max-sm:h-11" onClick={() => void save()} disabled={saving}>
          <Check />
          Lưu
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={open}
        onOpenChange={(o) => {
          if (!o) {
            closeEditor();
            setBlocked(null);
          }
          onOpenChange(o);
        }}
        title="Loại thiết bị"
        description="Phân nhóm để lọc thiết bị (máy ảnh, ống kính, đèn…)."
        size="sm"
        contentClassName="sm:max-w-[520px]"
        className="space-y-3"
        icon={<Layers />}
      >
        {blocked && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md bg-amber-500/[0.12] px-3 py-2.5 text-[13px] text-amber-900 dark:text-amber-200"
          >
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">{blocked}</span>
            <button
              type="button"
              className="shrink-0 font-semibold underline underline-offset-4"
              onClick={() => setBlocked(null)}
            >
              Đã hiểu
            </button>
          </div>
        )}
        <div className="divide-y overflow-hidden rounded-lg border bg-card">
          {types.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Chưa có loại thiết bị nào
            </p>
          ) : (
            types.map((t) => {
              if (editor?.mode === 'edit' && editor.id === t._id) {
                return (
                  <div key={t._id} className="p-2">
                    {renderEditor()}
                  </div>
                );
              }
              const count = equipmentCounts.get(t._id) ?? 0;
              return (
                <div key={t._id} className="flex items-center gap-3 py-2.5 pl-3.5 pr-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="tabular">{count}</span> thiết bị
                      {t.description ? ` · ${t.description}` : ''}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9"
                    onClick={() => openEditor({ mode: 'edit', id: t._id }, t)}
                    disabled={busy}
                    aria-label={`Sửa loại ${t.name}`}
                    title="Sửa"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => void requestDelete(t)}
                    disabled={busy}
                    aria-label={`Xoá loại ${t.name}`}
                    title="Xoá"
                  >
                    <Trash2 className={cn('h-4 w-4', checkingId === t._id && 'animate-pulse')} />
                  </Button>
                </div>
              );
            })
          )}
        </div>
        {editor?.mode === 'add' ? (
          renderEditor()
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full max-sm:h-11"
            onClick={() => openEditor({ mode: 'add' })}
            disabled={busy}
          >
            <Plus />
            Thêm loại
          </Button>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmType}
        onOpenChange={(o) => !o && setConfirmType(null)}
        title="Xoá loại thiết bị?"
        message={`Xoá loại “${confirmType?.name ?? ''}”? Hành động này không thể hoàn tác.`}
        contentClassName="max-sm:max-w-[calc(100%-32px)] max-sm:rounded-lg"
        onConfirm={() => void doDelete()}
      />
    </>
  );
};

export default EquipmentTypeManagerModal;
