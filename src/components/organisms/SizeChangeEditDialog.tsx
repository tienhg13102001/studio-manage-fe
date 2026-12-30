import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Pencil } from 'lucide-react';
import { Button, FormField, Input, LoadingButton, Modal, Textarea } from '@/components/ui';
import { sizeChangeService, type SizeChangeRequest } from '../../services/sizeChangeService';

interface SizeChangeEditDialogProps {
  customerId: string;
  /** Yêu cầu đang sửa; `null` = đóng. */
  request: SizeChangeRequest | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (updated: SizeChangeRequest) => void;
}

const getApiErrorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** Nhân viên sửa size hiện tại / size đổi / ghi chú của 1 yêu cầu đổi size. */
const SizeChangeEditDialog = ({
  customerId,
  request,
  onOpenChange,
  onSaved,
}: SizeChangeEditDialogProps) => {
  const [currentSize, setCurrentSize] = useState('');
  const [newSize, setNewSize] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!request) return;
    setCurrentSize(request.currentSize);
    setNewSize(request.newSize);
    setNote(request.note ?? '');
  }, [request]);

  const valid = currentSize.trim() !== '' && newSize.trim() !== '';

  const handleSave = async () => {
    if (!request || !valid) return;
    setSaving(true);
    try {
      const d = await sizeChangeService.update(customerId, request._id, {
        currentSize: currentSize.trim(),
        newSize: newSize.trim(),
        note: note.trim(),
      });
      onSaved({ ...request, ...d });
      toast.success(`Đã cập nhật yêu cầu của ${request.student.name}`);
      onOpenChange(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không cập nhật được yêu cầu đổi size'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!request}
      onOpenChange={(o) => !saving && onOpenChange(o)}
      title="Sửa yêu cầu đổi size"
      description={request ? `${request.student.name} · ${request.costume.name}` : undefined}
      icon={<Pencil className="h-4 w-4" />}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Huỷ
          </Button>
          <LoadingButton loading={saving} disabled={!valid} onClick={handleSave}>
            Lưu
          </LoadingButton>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          handleSave();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Size hiện tại" htmlFor="sc-current" required>
            <Input
              id="sc-current"
              value={currentSize}
              maxLength={20}
              onChange={(e) => setCurrentSize(e.target.value)}
            />
          </FormField>
          <FormField label="Size đổi" htmlFor="sc-new" required>
            <Input
              id="sc-new"
              value={newSize}
              maxLength={20}
              onChange={(e) => setNewSize(e.target.value)}
            />
          </FormField>
        </div>
        <FormField label="Ghi chú" htmlFor="sc-note">
          <Textarea
            id="sc-note"
            value={note}
            maxLength={200}
            rows={3}
            placeholder="Vd: đổi vest 4 cúc hoặc 6 cúc"
            onChange={(e) => setNote(e.target.value)}
          />
        </FormField>
        {/* Enter trong ô size gửi form */}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
};

export default SizeChangeEditDialog;
