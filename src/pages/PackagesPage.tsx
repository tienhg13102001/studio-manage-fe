import { useEffect, useState } from 'react';
import { Clock, Eye, EyeOff, Pencil, Plus, Timer, Trash2, Users, Video, Wand2 } from 'lucide-react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'react-toastify';
import { packageService } from '../services/packageService';
import { costumeTypeService } from '../services/costumeTypeService';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchPackages } from '../store/slices/packagesSlice';
import type { CostumeType, Package } from '../types';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  CurrencyInput,
  FormField,
  Input,
  Label,
  Modal,
  MultiSelect,
  PageHeader,
  RowActions,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TableSkeleton,
  Textarea,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { formatCurrency } from '../utils/format';

const editingScopeLabel: Record<string, string> = {
  full: 'Toàn bộ',
  partial: 'Một phần',
};

const durationLabel: Record<string, string> = {
  full_day: '1 ngày',
  half_day: '1/2 ngày',
  two_thirds_day: '2/3 ngày',
};

const NO_DURATION = '__none__';

interface PackageFormValues {
  name: string;
  pricePerMember: number;
  duration?: 'full_day' | 'half_day' | 'two_thirds_day';
  costumes?: string[];
  crewRatio?: string;
  editingScope?: 'full' | 'partial';
  deliveryDays?: number;
  studentsPerCrew?: number;
  description?: string;
  isPopular?: boolean;
  hasMv?: boolean;
  hiddenOnPortfolio?: boolean;
}

const PackagesPage = () => {
  const dispatch = useAppDispatch();
  const { list: packages, loading } = useAppSelector((s) => s.packages);
  const [allCostumes, setAllCostumes] = useState<CostumeType[]>([]);
  const [selectedCostumes, setSelectedCostumes] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Package | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { isSubmitting, errors },
  } = useForm<PackageFormValues>();

  useEffect(() => {
    dispatch(fetchPackages());
    costumeTypeService.getAll().then(setAllCostumes);
  }, [dispatch]);

  const openCreate = () => {
    setEditing(null);
    setSelectedCostumes([]);
    reset({ editingScope: 'full', isPopular: false, hasMv: false, hiddenOnPortfolio: false });
    setModalOpen(true);
  };

  const openEdit = (pkg: Package) => {
    setEditing(pkg);
    const costumeIds = (pkg.costumes ?? []).map((c) => c._id);
    setSelectedCostumes(costumeIds);
    reset({
      name: pkg.name,
      pricePerMember: pkg.pricePerMember,
      duration: pkg.duration,
      costumes: costumeIds,
      crewRatio: pkg.crewRatio,
      editingScope: pkg.editingScope ?? 'full',
      deliveryDays: pkg.deliveryDays,
      studentsPerCrew: pkg.studentsPerCrew,
      description: pkg.description,
      isPopular: pkg.isPopular ?? false,
      hasMv: pkg.hasMv ?? false,
      hiddenOnPortfolio: pkg.hiddenOnPortfolio ?? false,
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: PackageFormValues) => {
    try {
      const payload = { ...data, costumes: selectedCostumes };
      if (editing) {
        await packageService.update(editing._id, payload);
        toast.success('Cập nhật gói chụp thành công!');
      } else {
        await packageService.create(payload);
        toast.success('Thêm gói chụp thành công!');
      }
      setModalOpen(false);
      dispatch(fetchPackages());
    } catch {
      toast.error('Có lỗi xảy ra, vui lòng thử lại.');
    }
  };

  const togglePortfolio = async (pkg: Package) => {
    const hidden = !pkg.hiddenOnPortfolio;
    try {
      await packageService.update(pkg._id, { hiddenOnPortfolio: hidden });
      toast.success(
        hidden ? `Đã ẩn ${pkg.name} khỏi trang chủ.` : `${pkg.name} đã hiện lại trên trang chủ.`,
      );
      dispatch(fetchPackages());
    } catch {
      toast.error('Có lỗi xảy ra, vui lòng thử lại.');
    }
  };

  const doDelete = async () => {
    if (!confirmId) return;
    try {
      await packageService.remove(confirmId);
      toast.success('Đã xoá gói chụp.');
      dispatch(fetchPackages());
    } catch {
      toast.error('Xoá thất bại, vui lòng thử lại.');
    }
    setConfirmId(null);
  };

  return (
    <div>
      <PageHeader
        title="Gói chụp"
        description={
          loading && !packages.length
            ? 'Đang tải gói chụp…'
            : packages.length
              ? `${packages.length} gói · giá tính theo mỗi thành viên.`
              : 'Giá tính theo mỗi thành viên.'
        }
        action={
          <Button onClick={openCreate} className="max-md:w-full">
            <Plus />
            Thêm gói
          </Button>
        }
      />

      {loading ? (
        <TableSkeleton cols={8} />
      ) : packages.length === 0 ? (
        <div className="rounded-lg border bg-card py-10 text-center text-muted-foreground">
          Chưa có gói chụp nào
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packages.map((pkg) => {
            const attrs = [
              {
                icon: Clock,
                label: 'Thời gian',
                value: pkg.duration ? durationLabel[pkg.duration] : null,
              },
              {
                icon: Users,
                label: 'Ekip',
                value: pkg.studentsPerCrew != null ? `${pkg.studentsPerCrew} hs/thợ` : null,
              },
              {
                icon: Video,
                label: 'Quay MV kỷ yếu',
                value: pkg.hasMv ? '1 thợ quay' : null,
                highlight: true,
              },
              {
                icon: Wand2,
                label: 'Chỉnh sửa',
                value: pkg.editingScope ? editingScopeLabel[pkg.editingScope] : null,
              },
              {
                icon: Timer,
                label: 'Trả file tối đa',
                value: pkg.deliveryDays != null ? `${pkg.deliveryDays} ngày` : null,
              },
            ].filter((a) => a.value);
            return (
              <div
                key={pkg._id}
                className={cn(
                  'flex flex-col rounded-lg border bg-card p-5',
                  pkg.isPopular && 'border-foreground ring-1 ring-foreground',
                  pkg.hiddenOnPortfolio && 'border-dashed',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold">{pkg.name}</h3>
                    {pkg.isPopular && (
                      <span className="rounded bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background">
                        Phổ biến
                      </span>
                    )}
                    {pkg.hiddenOnPortfolio && (
                      <Badge variant="neutral" className="gap-1">
                        <EyeOff className="h-3 w-3" />
                        Ẩn trên trang chủ
                      </Badge>
                    )}
                  </div>
                  <div className="-mr-2 -mt-1.5 shrink-0">
                    <RowActions
                      subject={`gói ${pkg.name}`}
                      primary={{
                        label: 'Sửa',
                        icon: <Pencil className="h-4 w-4" />,
                        onSelect: () => openEdit(pkg),
                      }}
                      actions={[
                        {
                          label: pkg.hiddenOnPortfolio
                            ? 'Hiện trên trang chủ'
                            : 'Ẩn trên trang chủ',
                          icon: pkg.hiddenOnPortfolio ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          ),
                          onSelect: () => togglePortfolio(pkg),
                        },
                        {
                          label: 'Xoá gói',
                          icon: <Trash2 className="h-4 w-4" />,
                          onSelect: () => setConfirmId(pkg._id),
                          destructive: true,
                        },
                      ]}
                    />
                  </div>
                </div>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-[30px] font-bold leading-none tracking-tight tabular">
                    {formatCurrency(pkg.pricePerMember)}
                  </span>
                  <span className="text-sm text-muted-foreground">/ thành viên</span>
                </div>

                {pkg.description && (
                  <p className="mt-4 text-sm text-muted-foreground">{pkg.description}</p>
                )}

                {attrs.length > 0 && (
                  <div className="mt-4 space-y-2.5 border-t pt-4">
                    {attrs.map(({ icon: Icon, label, value, highlight }) => (
                      <div key={label} className="flex items-center justify-between gap-3 text-sm">
                        <span className="inline-flex items-center gap-2.5 text-muted-foreground">
                          <Icon className="h-4 w-4" />
                          {label}
                        </span>
                        <span
                          className={cn(
                            'font-semibold text-foreground',
                            highlight &&
                              'underline decoration-primary decoration-2 underline-offset-4',
                          )}
                        >
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {pkg.costumes && pkg.costumes.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-2 text-[13px] font-semibold text-muted-foreground">
                      Trang phục
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {pkg.costumes.map((c) => (
                        <Badge
                          key={c._id}
                          variant="neutral"
                          className="max-w-full whitespace-normal break-words rounded-md px-2.5 font-medium"
                        >
                          {c.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Sửa gói chụp' : 'Thêm gói chụp'}
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Huỷ
            </Button>
            <Button type="submit" form="packagespage-form" disabled={isSubmitting}>
              Lưu
            </Button>
          </>
        }
      >
        <form id="packagespage-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Tên gói" required htmlFor="pkgName" className="sm:col-span-2">
              <Input
                id="pkgName"
                placeholder="VD: Gói cơ bản, Gói nâng cao..."
                {...register('name', { required: true })}
              />
            </FormField>
            <FormField
              label="Giá/thành viên (₫)"
              required
              htmlFor="price"
              error={errors.pricePerMember?.message}
            >
              <Controller
                name="pricePerMember"
                control={control}
                rules={{
                  validate: (v) =>
                    (typeof v === 'number' && Number.isFinite(v) && v >= 0) ||
                    'Vui lòng nhập giá hợp lệ',
                }}
                render={({ field }) => (
                  <CurrencyInput
                    id="price"
                    ref={field.ref}
                    placeholder="VD: 150.000đ"
                    value={field.value}
                    onValueChange={(v) => field.onChange(v ?? '')}
                    onBlur={field.onBlur}
                    aria-invalid={!!errors.pricePerMember}
                  />
                )}
              />
            </FormField>
            <FormField label="Thời gian">
              <Controller
                name="duration"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value || NO_DURATION}
                    onValueChange={(v) => field.onChange(v === NO_DURATION ? undefined : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="-- Không xác định --" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_DURATION}>-- Không xác định --</SelectItem>
                      <SelectItem value="half_day">1/2 ngày</SelectItem>
                      <SelectItem value="two_thirds_day">2/3 ngày</SelectItem>
                      <SelectItem value="full_day">1 ngày</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Ekip (số học sinh / 1 thợ)" htmlFor="studentsPerCrew">
              <Input
                id="studentsPerCrew"
                type="number"
                min={1}
                placeholder="Ví dụ: 20"
                {...register('studentsPerCrew', { valueAsNumber: true })}
              />
            </FormField>
            <FormField label="Trang phục">
              <MultiSelect
                options={allCostumes.map((c) => ({
                  value: c._id,
                  label: c.name + (c.description ? ` — ${c.description}` : ''),
                }))}
                value={selectedCostumes}
                onChange={setSelectedCostumes}
                placeholder={
                  allCostumes.length === 0
                    ? 'Chưa có loại trang phục nào'
                    : 'Chọn loại trang phục...'
                }
                disabled={allCostumes.length === 0}
              />
            </FormField>
            <FormField label="Chỉnh sửa ảnh">
              <Controller
                name="editingScope"
                control={control}
                render={({ field }) => (
                  <Select value={field.value ?? 'full'} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="full">Toàn bộ file</SelectItem>
                      <SelectItem value="partial">Một phần</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </FormField>
            <FormField label="Trả file sau tối đa (ngày)" htmlFor="deliveryDays">
              <Input
                id="deliveryDays"
                type="number"
                min={1}
                placeholder="VD: 7"
                {...register('deliveryDays', { valueAsNumber: true })}
              />
            </FormField>
            <FormField label="Mô tả thêm" htmlFor="pkgDesc" className="sm:col-span-2">
              <Textarea
                id="pkgDesc"
                rows={2}
                placeholder="Thông tin bổ sung..."
                {...register('description')}
              />
            </FormField>
            <div className="sm:col-span-2">
              <Controller
                name="isPopular"
                control={control}
                render={({ field }) => (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                      checked={!!field.value}
                      onCheckedChange={(v) => field.onChange(!!v)}
                    />
                    <Label className="cursor-pointer">
                      Đánh dấu là gói <strong>phổ biến</strong> (hiển thị nổi bật trên trang giới
                      thiệu)
                    </Label>
                  </label>
                )}
              />
            </div>
            <div className="sm:col-span-2">
              <Controller
                name="hasMv"
                control={control}
                render={({ field }) => (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                      checked={!!field.value}
                      onCheckedChange={(v) => field.onChange(!!v)}
                    />
                    <Label className="cursor-pointer">
                      Có <strong>quay MV kỷ yếu</strong> (1 thợ quay/lớp)
                    </Label>
                  </label>
                )}
              />
            </div>
            <div className="sm:col-span-2">
              <Controller
                name="hiddenOnPortfolio"
                control={control}
                render={({ field }) => (
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <Checkbox
                      checked={!!field.value}
                      onCheckedChange={(v) => field.onChange(!!v)}
                    />
                    <Label className="cursor-pointer">
                      <strong>Ẩn trên trang chủ</strong> (không hiện trong bảng giá trang giới
                      thiệu)
                    </Label>
                  </label>
                )}
              />
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!confirmId}
        onOpenChange={(o) => !o && setConfirmId(null)}
        title="Xác nhận xoá"
        message="Bạn có chắc muốn xoá gói chụp này?"
        onConfirm={doDelete}
      />
    </div>
  );
};

export default PackagesPage;
