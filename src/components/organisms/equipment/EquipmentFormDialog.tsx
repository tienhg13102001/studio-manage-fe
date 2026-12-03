import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Camera, Check, ImagePlus, Settings2, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Button,
  CurrencyInput,
  DatePicker,
  FormField,
  Input,
  Modal,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
  Textarea,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { equipmentService } from '@/services/equipmentService';
import type { Equipment, EquipmentInput, EquipmentType } from '@/types';
import { errMessage } from './constants';
import { resizeEquipmentImage } from './image';

interface FormValues {
  name: string;
  type: string;
  serial: string;
  purchasePrice: number | '';
  purchaseDate?: string;
  note: string;
}

/** undefined = giữ ảnh cũ, null = xoá ảnh, object = ảnh mới */
type ImageChange = { image: string; thumbnail: string } | null | undefined;

const NO_TYPE = '__none__';

export interface EquipmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = thêm mới */
  editing: Equipment | null;
  types: EquipmentType[];
  onSaved: (equipment: Equipment) => void;
  onManageTypes: () => void;
}

const toDateInput = (iso?: string | null) => (iso ? iso.slice(0, 10) : undefined);

const EquipmentFormDialog = ({
  open,
  onOpenChange,
  editing,
  types,
  onSaved,
  onManageTypes,
}: EquipmentFormDialogProps) => {
  const [imageChange, setImageChange] = useState<ImageChange>(undefined);
  const [processing, setProcessing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { isSubmitting, errors },
  } = useForm<FormValues>();

  useEffect(() => {
    if (!open) return;
    reset({
      name: editing?.name ?? '',
      type: editing?.type?._id ?? NO_TYPE,
      serial: editing?.serial ?? '',
      purchasePrice: editing?.purchasePrice ?? '',
      purchaseDate: toDateInput(editing?.purchaseDate),
      note: editing?.note ?? '',
    });
    setImageChange(undefined);
  }, [open, editing, reset]);

  const preview =
    imageChange === null
      ? null
      : imageChange
        ? imageChange.thumbnail
        : (editing?.image ?? editing?.thumbnail ?? null);

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Chỉ chọn được tệp ảnh.');
      return;
    }
    setProcessing(true);
    try {
      setImageChange(await resizeEquipmentImage(file));
    } catch {
      toast.error('Không đọc được ảnh này, hãy chọn ảnh khác.');
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const save = async (values: FormValues) => {
    const payload: EquipmentInput = {
      name: values.name.trim(),
      type: values.type && values.type !== NO_TYPE ? values.type : null,
      serial: values.serial.trim(),
      purchasePrice: values.purchasePrice === '' ? null : Number(values.purchasePrice),
      purchaseDate: values.purchaseDate || null,
      note: values.note.trim(),
    };
    if (imageChange === null) payload.image = null;
    else if (imageChange) Object.assign(payload, imageChange);
    try {
      const saved = editing
        ? await equipmentService.update(editing._id, payload)
        : await equipmentService.create(payload);
      toast.success(editing ? 'Đã cập nhật thiết bị.' : 'Đã thêm thiết bị.');
      onSaved(saved);
      onOpenChange(false);
    } catch (err) {
      toast.error(errMessage(err, 'Không lưu được thiết bị. Kiểm tra kết nối rồi thử lại.'));
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Sửa ${editing.name}` : 'Thêm thiết bị'}
      size="sm"
      contentClassName="sm:max-w-[520px]"
      icon={<Camera />}
      footer={
        <>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button type="submit" form="equipment-form" disabled={isSubmitting || processing}>
            {isSubmitting ? <Spinner size="sm" /> : <Check />}
            {editing ? 'Lưu thay đổi' : 'Thêm thiết bị'}
          </Button>
        </>
      }
    >
      <form
        id="equipment-form"
        onSubmit={handleSubmit(save)}
        className="space-y-4 max-sm:space-y-3.5"
        noValidate
      >
        <div className="flex items-center gap-3.5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border bg-muted">
            {preview ? (
              <img src={preview} alt="Ảnh thiết bị" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-foreground/40">
                <Camera className="h-6 w-6" />
              </span>
            )}
            {processing && (
              <span className="absolute inset-0 flex items-center justify-center bg-card/70">
                <Spinner size="sm" />
              </span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-sm:h-10"
                onClick={() => fileRef.current?.click()}
                disabled={processing}
              >
                <ImagePlus />
                {preview ? 'Đổi ảnh' : 'Chọn ảnh'}
              </Button>
              {preview && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive max-sm:h-10"
                  onClick={() => setImageChange(null)}
                  disabled={processing}
                >
                  <Trash2 />
                  Xoá ảnh
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Chụp hoặc chọn ảnh, tự thu nhỏ khi lưu.</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void pickFile(e.target.files?.[0])}
          />
        </div>

        <FormField
          label="Tên thiết bị"
          required
          htmlFor="equipment-name"
          error={errors.name?.message}
        >
          <Input
            id="equipment-name"
            maxLength={200}
            autoComplete="off"
            placeholder="VD: Canon R6 Mark II"
            className="max-sm:h-11"
            aria-invalid={!!errors.name}
            {...register('name', {
              validate: (v) => v.trim() !== '' || 'Vui lòng nhập tên thiết bị',
            })}
          />
        </FormField>

        <div className="grid gap-4 sm:grid-cols-2 max-sm:gap-3.5">
          <FormField label="Loại" htmlFor="equipment-type">
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value || NO_TYPE}
                  onValueChange={(v) => {
                    // '' chỉ đến từ native select ẩn của Radix khi đồng bộ lại, không phải người dùng chọn
                    if (v) field.onChange(v);
                  }}
                >
                  <SelectTrigger
                    id="equipment-type"
                    className={cn(
                      'h-10 max-sm:h-11',
                      (!field.value || field.value === NO_TYPE) && 'text-muted-foreground',
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_TYPE} className="text-muted-foreground">
                      — Không phân loại —
                    </SelectItem>
                    {types.map((t) => (
                      <SelectItem key={t._id} value={t._id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <button
              type="button"
              onClick={onManageTypes}
              className="inline-flex min-h-8 items-center gap-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Thêm / sửa loại
            </button>
          </FormField>
          <FormField label="Số serial / mã nội bộ" htmlFor="equipment-serial">
            <Input
              id="equipment-serial"
              maxLength={200}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="VD: YM-CAM-01"
              className="max-sm:h-11"
              {...register('serial')}
            />
          </FormField>
          <FormField label="Giá mua" htmlFor="equipment-price">
            <Controller
              name="purchasePrice"
              control={control}
              render={({ field }) => (
                <CurrencyInput
                  id="equipment-price"
                  ref={field.ref}
                  placeholder="Bỏ trống nếu không rõ"
                  className="max-sm:h-11"
                  value={field.value}
                  onValueChange={(v) => field.onChange(v ?? '')}
                  onBlur={field.onBlur}
                />
              )}
            />
          </FormField>
          <FormField label="Ngày mua">
            <Controller
              name="purchaseDate"
              control={control}
              render={({ field }) => (
                <DatePicker
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Chọn ngày"
                  className="h-10 bg-card max-sm:h-11"
                />
              )}
            />
          </FormField>
        </div>

        <FormField label="Ghi chú" htmlFor="equipment-note">
          <Textarea
            id="equipment-note"
            maxLength={1000}
            rows={2}
            placeholder="Phụ kiện đi kèm, tình trạng, nơi bảo hành…"
            {...register('note')}
          />
        </FormField>
      </form>
    </Modal>
  );
};

export default EquipmentFormDialog;
