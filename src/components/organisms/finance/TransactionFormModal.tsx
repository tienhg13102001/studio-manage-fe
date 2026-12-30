import { useEffect } from 'react';
import { Lock, Trash2 } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { toast } from 'react-toastify';
import {
  Button,
  Checkbox,
  Combobox,
  CurrencyInput,
  DatePicker,
  FormField,
  Label,
  Modal,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from '@/components/ui';
import { transactionService } from '../../../services/transactionService';
import type {
  Category,
  Customer,
  Season,
  Transaction,
  TransactionResponse,
  User,
} from '../../../types';
import { classShootOption } from '../../../utils/format';

interface TransactionFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Transaction being edited; `null` → create. */
  editing: TransactionResponse | null;
  /** Bumped on every open so the form re-initialises. */
  sessionKey: number;
  customers: Customer[];
  categories: Category[];
  users: User[];
  seasons: Season[];
  selectedSeasonId: string;
  isAdmin: boolean;
  /** Kế toán: may set "KT đã xác nhận" and edit confirmed income. */
  canConfirm: boolean;
  /** Confirmed income being edited by a non-accountant: only the description can change. */
  locked?: boolean;
  onSaved: () => void;
  /** Mobile rows have no inline actions — deleting happens from the edit modal. */
  onDelete?: (tx: TransactionResponse) => void;
}

const apiMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** Create / edit transaction modal (unchanged fields & permissions from the old page). */
const TransactionFormModal = ({
  open,
  onOpenChange,
  editing,
  sessionKey,
  customers,
  categories,
  users,
  seasons,
  selectedSeasonId,
  isAdmin,
  canConfirm,
  locked = false,
  onSaved,
  onDelete,
}: TransactionFormModalProps) => {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    control,
    formState: { isSubmitting, errors },
  } = useForm<Partial<Transaction>>();

  const selectedType = watch('type');

  useEffect(() => {
    if (!open) return;
    if (editing) {
      reset({
        ...editing,
        customer: editing.customer?._id ?? '',
        categoryId: editing.categoryId._id,
        date: editing.date.slice(0, 10),
        createdBy: editing.createdBy?._id ?? '',
      });
    } else {
      reset({
        type: 'income',
        date: new Date().toISOString().slice(0, 10),
        season: selectedSeasonId || undefined,
      });
    }
    // Re-initialise only when a new form session starts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sessionKey]);

  const onSubmit = async (data: Partial<Transaction>) => {
    const payload = { ...data, customer: data.customer || null };
    try {
      if (editing) {
        await transactionService.update(editing._id, payload);
        toast.success('Cập nhật giao dịch thành công!');
      } else {
        await transactionService.create(payload);
        toast.success('Thêm giao dịch thành công!');
      }
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(apiMessage(err, 'Có lỗi xảy ra, vui lòng thử lại.'));
    }
  };

  const filteredCategories = categories.filter((c) => !selectedType || c.type === selectedType);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? 'Sửa giao dịch' : 'Thêm giao dịch'}
      size="lg"
      footer={
        <>
          {editing && onDelete && !locked && (
            <Button
              type="button"
              variant="ghost"
              className="mr-auto px-2 text-red-600 hover:bg-red-500/10 hover:text-red-600"
              onClick={() => onDelete(editing)}
            >
              <Trash2 /> Xoá
            </Button>
          )}
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button
            type="submit"
            form="transactionformmodal-form"
            variant="gradient"
            disabled={isSubmitting}
          >
            Lưu
          </Button>
        </>
      }
    >
      <form id="transactionformmodal-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        {locked && (
          <p className="flex items-start gap-2 rounded-md bg-emerald-600/[0.08] px-3 py-2.5 text-sm text-emerald-900 dark:text-emerald-200">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Kế toán đã xác nhận đã nhận khoản thu này. Chỉ sửa được mô tả và người thực hiện; số
            tiền, ngày, lớp, loại, danh mục và mùa đã khoá.
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Loại" required>
            <Controller
              name="type"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Select
                  value={field.value ?? 'income'}
                  onValueChange={field.onChange}
                  disabled={locked}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Thu</SelectItem>
                    <SelectItem value="expense">Chi</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField label="Danh mục" required>
            <Controller
              name="categoryId"
              control={control}
              rules={{ required: true }}
              render={({ field }) => {
                const value =
                  typeof field.value === 'object' && field.value !== null
                    ? (field.value as { _id: string })._id
                    : ((field.value as string | undefined) ?? '');
                return (
                  <Combobox
                    options={filteredCategories.map((c) => ({ value: c._id, label: c.name }))}
                    value={value}
                    onChange={field.onChange}
                    placeholder="-- Chọn danh mục --"
                    disabled={locked}
                  />
                );
              }}
            />
          </FormField>
          <FormField label="Số tiền" required htmlFor="amount" error={errors.amount?.message}>
            <Controller
              name="amount"
              control={control}
              rules={{
                validate: (v) =>
                  (typeof v === 'number' && Number.isFinite(v) && v >= 0) ||
                  'Vui lòng nhập số tiền',
              }}
              render={({ field }) => (
                <CurrencyInput
                  id="amount"
                  ref={field.ref}
                  value={field.value}
                  onValueChange={(v) => field.onChange(v ?? '')}
                  onBlur={field.onBlur}
                  aria-invalid={!!errors.amount}
                  disabled={locked}
                />
              )}
            />
          </FormField>
          <FormField label="Ngày" required htmlFor="date">
            <Controller
              name="date"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <DatePicker
                  value={field.value}
                  onChange={field.onChange}
                  placeholder="Chọn ngày"
                  disabled={locked}
                />
              )}
            />
          </FormField>
          <FormField label="Lớp (tuỳ chọn)" className="sm:col-span-2">
            <Controller
              name="customer"
              control={control}
              render={({ field }) => {
                const value =
                  typeof field.value === 'object' && field.value !== null
                    ? (field.value as { _id: string })._id
                    : ((field.value as string | undefined) ?? '');
                return (
                  <Combobox
                    options={customers.map((c) => classShootOption(c))}
                    value={value}
                    onChange={(v) => field.onChange(v || undefined)}
                    placeholder="-- Không có lớp --"
                    disabled={locked}
                  />
                );
              }}
            />
          </FormField>
          {isAdmin && (
            <FormField label="Người thực hiện" className="sm:col-span-2">
              <Controller
                name="createdBy"
                control={control}
                render={({ field }) => {
                  const value =
                    typeof field.value === 'object' && field.value !== null
                      ? (field.value as { _id: string })._id
                      : ((field.value as string | undefined) ?? '');
                  return (
                    <Combobox
                      options={users.map((u) => ({
                        value: u._id,
                        label: u.name ?? u.username,
                      }))}
                      value={value}
                      onChange={(v) => field.onChange(v || undefined)}
                      placeholder="-- Mặc định (tôi) --"
                    />
                  );
                }}
              />
            </FormField>
          )}
          <FormField label="Mùa chụp">
            <Controller
              name="season"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value ?? ''}
                  onValueChange={(v) => field.onChange(v || null)}
                  disabled={locked}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="-- Chọn mùa --" />
                  </SelectTrigger>
                  <SelectContent>
                    {seasons.map((s) => (
                      <SelectItem key={s._id} value={s._id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <FormField label="Mô tả" htmlFor="description" className="sm:col-span-2">
            <Textarea id="description" rows={2} {...register('description')} />
          </FormField>
          {/* New income from the accountant is confirmed automatically → checkbox only when editing */}
          {canConfirm && (selectedType !== 'income' || (editing && editing.type === 'income')) && (
            <div className="sm:col-span-2">
              <Controller
                name="accountantConfirmed"
                control={control}
                render={({ field }) => (
                  <label className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={!!field.value}
                      onCheckedChange={(c) => field.onChange(!!c)}
                    />
                    <Label className="cursor-pointer">
                      {selectedType === 'income' ? 'Kế toán đã nhận tiền' : 'Kế toán đã hoàn tiền'}
                    </Label>
                  </label>
                )}
              />
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};

export default TransactionFormModal;
