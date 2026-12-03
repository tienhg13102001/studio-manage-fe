import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCcw,
  Search,
  Settings2,
  SlidersHorizontal,
  Tag,
  Trash2,
  UserRound,
  UserRoundPlus,
  X,
} from 'lucide-react';
import { toast } from 'react-toastify';
import {
  Button,
  Combobox,
  ConfirmDialog,
  DataTable,
  FilterChip,
  FilterSection,
  FilterSheet,
  Input,
  PageHeader,
  RowActions,
  SHEET_CONTROL_CLS,
  type Column,
} from '@/components/ui';
import { badgeDotClass } from '@/components/ui/badge';
import {
  EQUIPMENT_STATUS_LABEL,
  EQUIPMENT_STATUS_ORDER,
  EQUIPMENT_STATUS_VARIANT,
  EquipmentActionDialog,
  EquipmentDetailDialog,
  EquipmentFormDialog,
  EquipmentStatusBadge,
  EquipmentThumb,
  EquipmentTypeManagerModal,
  errMessage,
  isAssignable,
  normalizeTypeName,
  userLabel,
  type EquipmentAction,
} from '@/components/organisms/equipment';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { equipmentService } from '@/services/equipmentService';
import { equipmentTypeService } from '@/services/equipmentTypeService';
import { formatCurrency, formatDate } from '@/utils/format';
import { canManageEquipment } from '@/utils/permissions';
import type { Equipment, EquipmentStatus, EquipmentType } from '@/types';

/** Giá trị lọc "không có" (không loại / không ai cầm). */
const NONE = '__none__';

const ActiveFilter = ({
  label,
  dot,
  icon,
  onRemove,
}: {
  label: string;
  dot?: string;
  icon?: React.ReactNode;
  onRemove: () => void;
}) => (
  <button
    type="button"
    onClick={onRemove}
    aria-label={`Bỏ lọc ${label}`}
    className="inline-flex h-9 max-w-[240px] shrink-0 items-center gap-2 rounded-md border bg-card px-3 text-[13px] text-foreground [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
  >
    {dot && <span className={cn('h-2 w-2 shrink-0 rounded-full', dot)} aria-hidden />}
    {icon}
    <span className="truncate">{label}</span>
    <X className="h-3.5 w-3.5" />
  </button>
);

const EquipmentPage = () => {
  const { user } = useAuth();
  const canManage = canManageEquipment(user);

  const [items, setItems] = useState<Equipment[]>([]);
  const [types, setTypes] = useState<EquipmentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [query, setQuery] = useState('');
  /** '' = mọi trạng thái trừ Ngừng sử dụng */
  const [statusFilter, setStatusFilter] = useState<EquipmentStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState('');
  const [holderFilter, setHolderFilter] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Equipment | null>(null);
  const [detail, setDetail] = useState<Equipment | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [pendingAction, setPendingAction] = useState<{
    action: EquipmentAction;
    equipment: Equipment;
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Equipment | null>(null);
  const [typeManagerOpen, setTypeManagerOpen] = useState(false);

  const reload = useCallback(() => {
    setLoadError(false);
    return Promise.all([equipmentService.getAll(), equipmentTypeService.getAll()])
      .then(([eq, t]) => {
        setItems(eq);
        setTypes(t);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Cập nhật một dòng sau khi sửa / giao / nhận, và làm mới chi tiết đang mở. */
  const applyUpdated = (updated: Equipment) => {
    setItems((prev) => {
      const exists = prev.some((e) => e._id === updated._id);
      return exists
        ? prev.map((e) => (e._id === updated._id ? updated : e))
        : [...prev, updated].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    });
    setDetail((d) => (d && d._id === updated._id ? updated : d));
    setReloadKey((k) => k + 1);
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (eq: Equipment) => {
    setEditing(eq);
    setFormOpen(true);
  };

  const doDelete = async () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    try {
      await equipmentService.remove(target._id);
      toast.success(`Đã xoá ${target.name}.`);
      setItems((prev) => prev.filter((e) => e._id !== target._id));
      setDetail((d) => (d?._id === target._id ? null : d));
    } catch (err) {
      toast.error(errMessage(err, 'Xoá thất bại, vui lòng thử lại.'));
    }
  };

  const statusCounts = useMemo(() => {
    const counts = Object.fromEntries(EQUIPMENT_STATUS_ORDER.map((s) => [s, 0])) as Record<
      EquipmentStatus,
      number
    >;
    items.forEach((e) => counts[e.status]++);
    return counts;
  }, [items]);
  const activeCount = items.length - statusCounts.retired;

  const typeCounts = useMemo(() => {
    const m = new Map<string, number>();
    items.forEach((e) => e.type && m.set(e.type._id, (m.get(e.type._id) ?? 0) + 1));
    return m;
  }, [items]);

  const typeOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả loại' },
      ...types.map((t) => ({
        value: t._id,
        label: t.name,
        meta: String(typeCounts.get(t._id) ?? 0),
      })),
      { value: NONE, label: 'Không phân loại' },
    ],
    [types, typeCounts],
  );

  /** Người cầm lấy từ chính danh sách: ai cũng lọc được, không cần quyền xem tài khoản. */
  const holderOptions = useMemo(() => {
    const m = new Map<string, { label: string; count: number }>();
    items.forEach((e) => {
      if (!e.holder) return;
      const cur = m.get(e.holder._id);
      m.set(e.holder._id, { label: userLabel(e.holder), count: (cur?.count ?? 0) + 1 });
    });
    return [
      { value: '', label: 'Tất cả người cầm' },
      { value: NONE, label: 'Không ai cầm' },
      ...[...m.entries()]
        .sort((a, b) => a[1].label.localeCompare(b[1].label, 'vi'))
        .map(([value, { label, count }]) => ({ value, label, meta: String(count) })),
    ];
  }, [items]);

  // Bỏ lọc người cầm khi người đó không còn cầm gì (sau khi nhận lại)
  useEffect(() => {
    if (holderFilter && !holderOptions.some((o) => o.value === holderFilter)) setHolderFilter('');
  }, [holderFilter, holderOptions]);

  const filtered = useMemo(() => {
    const q = normalizeTypeName(query);
    return items.filter((e) => {
      if (statusFilter ? e.status !== statusFilter : e.status === 'retired') return false;
      if (typeFilter && (typeFilter === NONE ? !!e.type : e.type?._id !== typeFilter)) return false;
      if (
        holderFilter &&
        (holderFilter === NONE ? e.status === 'in_use' : e.holder?._id !== holderFilter)
      ) {
        return false;
      }
      return !q || normalizeTypeName(`${e.name} ${e.serial ?? ''}`).includes(q);
    });
  }, [items, query, statusFilter, typeFilter, holderFilter]);

  const anyFilter = !!statusFilter || !!typeFilter || !!holderFilter;
  const resetFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setHolderFilter('');
  };

  const typeLabel = typeOptions.find((o) => o.value === typeFilter)?.label;
  const holderLabel = holderOptions.find((o) => o.value === holderFilter)?.label;

  const statusChips = (
    <>
      <FilterChip active={!statusFilter} onClick={() => setStatusFilter('')}>
        Tất cả
        <span className="tabular">{loading ? '–' : activeCount}</span>
      </FilterChip>
      {/* Ẩn trạng thái 0 thiết bị cho gọn; trạng thái đang chọn luôn hiện */}
      {EQUIPMENT_STATUS_ORDER.filter(
        (s) => loading || statusCounts[s] > 0 || statusFilter === s,
      ).map((s) => (
        <FilterChip
          key={s}
          active={statusFilter === s}
          dot={badgeDotClass[EQUIPMENT_STATUS_VARIANT[s]]}
          onClick={() => setStatusFilter(statusFilter === s ? '' : s)}
        >
          {EQUIPMENT_STATUS_LABEL[s]}
          <span className="tabular">{loading ? '–' : statusCounts[s]}</span>
        </FilterChip>
      ))}
    </>
  );

  const actionsFor = (e: Equipment) =>
    canManage ? (
      <RowActions
        subject={e.name}
        primary={{
          label: 'Sửa',
          icon: <Pencil className="h-4 w-4" />,
          onSelect: () => openEdit(e),
        }}
        actions={[
          {
            label: e.status === 'in_use' ? 'Chuyển cho…' : 'Giao cho…',
            icon:
              e.status === 'in_use' ? (
                <ArrowRightLeft className="h-4 w-4" />
              ) : (
                <UserRoundPlus className="h-4 w-4" />
              ),
            onSelect: () => setPendingAction({ action: 'assign', equipment: e }),
            disabled: !isAssignable(e.status),
          },
          {
            label: 'Nhận lại',
            icon: <PackageCheck className="h-4 w-4" />,
            onSelect: () => setPendingAction({ action: 'return', equipment: e }),
            hidden: e.status !== 'in_use',
          },
          {
            label: 'Đổi trạng thái',
            icon: <RefreshCcw className="h-4 w-4" />,
            onSelect: () => setPendingAction({ action: 'status', equipment: e }),
          },
          {
            label: 'Xoá thiết bị',
            icon: <Trash2 className="h-4 w-4" />,
            onSelect: () => setConfirmDelete(e),
            destructive: true,
          },
        ]}
      />
    ) : null;

  // Theo trạng thái: người cầm có thể đã bị xoá (holder null) → hiện "Không rõ"
  const holderCell = (e: Equipment) =>
    e.status === 'in_use' ? (
      <div className="min-w-0">
        <div className="truncate font-medium text-foreground">{userLabel(e.holder)}</div>
        {e.heldSince && (
          <div className="tabular text-xs text-muted-foreground">từ {formatDate(e.heldSince)}</div>
        )}
      </div>
    ) : (
      <span className="text-muted-foreground">—</span>
    );

  const columns: Column<Equipment>[] = [
    {
      key: 'name',
      header: 'Thiết bị',
      render: (e) => (
        <div className="flex min-w-0 items-center gap-3">
          <EquipmentThumb src={e.thumbnail} name={e.name} />
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">{e.name}</div>
            <div className="truncate text-[13px] text-muted-foreground">
              {[e.serial, e.note].filter(Boolean).join(' · ') || '—'}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Loại',
      className: 'whitespace-nowrap',
      render: (e) => (
        <span className={e.type ? 'text-foreground' : 'text-muted-foreground'}>
          {e.type?.name ?? 'Không phân loại'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Trạng thái',
      render: (e) => <EquipmentStatusBadge status={e.status} />,
    },
    { key: 'holder', header: 'Người cầm', render: holderCell },
    // Giá mua chỉ Superadmin/Admin xem được (server cũng không trả giá cho vai trò khác)
    ...(canManage
      ? [
          {
            key: 'price',
            header: 'Giá mua',
            align: 'right' as const,
            className: 'whitespace-nowrap max-2xl:hidden',
            render: (e: Equipment) =>
              e.purchasePrice != null ? (
                <span className="tabular">{formatCurrency(e.purchasePrice)}</span>
              ) : (
                <span className="text-muted-foreground">—</span>
              ),
          },
          {
            key: 'actions',
            header: <span className="sr-only">Thao tác</span>,
            align: 'right' as const,
            className: 'w-24',
            render: (e: Equipment) => actionsFor(e),
          },
        ]
      : []),
  ];

  const description = loading
    ? 'Đang tải thiết bị…'
    : loadError
      ? 'Máy ảnh, ống kính, đèn… và ai đang cầm.'
      : `${activeCount} thiết bị · ${statusCounts.in_use} đang có người cầm${
          statusCounts.retired ? ` · ${statusCounts.retired} ngừng sử dụng (ẩn)` : ''
        }`;

  const emptyTitle = query.trim()
    ? `Không có thiết bị khớp "${query.trim()}"`
    : anyFilter
      ? 'Không có thiết bị phù hợp bộ lọc'
      : 'Chưa có thiết bị nào';

  return (
    <div className="flex flex-col md:min-h-0 md:flex-1">
      <PageHeader
        title="Thiết bị"
        description={description}
        action={
          canManage ? (
            <>
              <Button
                variant="outline"
                onClick={() => setTypeManagerOpen(true)}
                className="max-md:flex-1"
              >
                <Settings2 />
                Loại thiết bị
              </Button>
              <Button onClick={openCreate} className="max-md:flex-1">
                <Plus />
                Thêm thiết bị
              </Button>
            </>
          ) : undefined
        }
      />

      {/* Trạng thái (desktop) — kiêm tổng số theo trạng thái */}
      <div
        role="group"
        aria-label="Lọc theo trạng thái"
        className="mb-3 hidden flex-wrap gap-1.5 md:flex"
      >
        {statusChips}
      </div>

      {/* Tìm + lọc */}
      <div className="mb-3 space-y-3 md:mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc số serial"
              aria-label="Tìm thiết bị"
              className="h-10 pl-9 pr-9 max-md:h-11 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xoá tìm kiếm"
                className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="relative h-11 w-11 shrink-0 md:hidden"
            aria-label={anyFilter ? 'Bộ lọc (đang lọc)' : 'Bộ lọc'}
            onClick={() => setFilterOpen(true)}
          >
            <SlidersHorizontal />
            {anyFilter && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary" />
            )}
          </Button>
          <div className="hidden items-center gap-2 md:flex">
            <Combobox
              options={typeOptions}
              value={typeFilter}
              onChange={setTypeFilter}
              placeholder="Tất cả loại"
              searchPlaceholder="Tìm loại…"
              className="h-10 w-[200px] rounded-md border-input bg-card shadow-none"
            />
            <Combobox
              options={holderOptions}
              value={holderFilter}
              onChange={setHolderFilter}
              placeholder="Tất cả người cầm"
              searchPlaceholder="Tìm người cầm…"
              className="h-10 w-[220px] rounded-md border-input bg-card shadow-none"
            />
            {anyFilter && (
              <Button variant="link" className="px-2" onClick={resetFilters}>
                Xoá bộ lọc
              </Button>
            )}
          </div>
        </div>
        {anyFilter && (
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] md:hidden">
            {statusFilter && (
              <ActiveFilter
                label={EQUIPMENT_STATUS_LABEL[statusFilter]}
                dot={badgeDotClass[EQUIPMENT_STATUS_VARIANT[statusFilter]]}
                onRemove={() => setStatusFilter('')}
              />
            )}
            {typeFilter && typeLabel && (
              <ActiveFilter
                label={typeLabel}
                icon={<Tag className="h-4 w-4" />}
                onRemove={() => setTypeFilter('')}
              />
            )}
            {holderFilter && holderLabel && (
              <ActiveFilter
                label={holderLabel}
                icon={<UserRound className="h-4 w-4" />}
                onRemove={() => setHolderFilter('')}
              />
            )}
          </div>
        )}
      </div>

      <DataTable<Equipment>
        fill
        className="md:flex-1"
        columns={columns}
        data={filtered}
        keyExtractor={(e) => e._id}
        loading={loading}
        error={loadError ? 'Kiểm tra kết nối mạng rồi thử lại.' : undefined}
        onRetry={() => {
          setLoading(true);
          reload();
        }}
        emptyTitle={emptyTitle}
        emptyDescription={
          !query && !anyFilter && canManage
            ? 'Thêm máy ảnh, ống kính, đèn… để theo dõi ai đang cầm.'
            : undefined
        }
        emptyAction={
          query || anyFilter ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery('');
                resetFilters();
              }}
            >
              Xoá bộ lọc
            </Button>
          ) : canManage ? (
            <Button size="sm" onClick={openCreate}>
              <Plus /> Thêm thiết bị
            </Button>
          ) : undefined
        }
        onRowClick={(e) => setDetail(e)}
        mobileCard={(e) => (
          <div className="flex items-start gap-3">
            <EquipmentThumb src={e.thumbnail} name={e.name} className="h-12 w-12" />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="break-words font-semibold text-foreground">{e.name}</div>
              <div className="text-[13px] text-muted-foreground">
                {[e.type?.name, e.serial].filter(Boolean).join(' · ') || 'Không phân loại'}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <EquipmentStatusBadge status={e.status} />
                {e.status === 'in_use' && (
                  <span className="inline-flex min-w-0 items-center gap-1 text-[13px] text-foreground">
                    <UserRound className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{userLabel(e.holder)}</span>
                  </span>
                )}
              </div>
            </div>
            {canManage && <div className="-mr-2 -mt-1">{actionsFor(e)}</div>}
          </div>
        )}
      />

      <FilterSheet
        open={filterOpen}
        onOpenChange={setFilterOpen}
        onReset={resetFilters}
        canReset={anyFilter}
        total={filtered.length}
        unit="thiết bị"
      >
        <FilterSection label="Trạng thái">
          <div role="group" aria-label="Trạng thái" className="flex flex-wrap gap-2">
            {statusChips}
          </div>
        </FilterSection>
        <FilterSection label="Loại">
          <Combobox
            options={typeOptions}
            value={typeFilter}
            onChange={setTypeFilter}
            placeholder="Tất cả loại"
            searchPlaceholder="Tìm loại…"
            className={SHEET_CONTROL_CLS}
          />
        </FilterSection>
        <FilterSection label="Người cầm">
          <Combobox
            options={holderOptions}
            value={holderFilter}
            onChange={setHolderFilter}
            placeholder="Tất cả người cầm"
            searchPlaceholder="Tìm người cầm…"
            className={SHEET_CONTROL_CLS}
          />
        </FilterSection>
      </FilterSheet>

      <EquipmentDetailDialog
        equipment={detail}
        onOpenChange={(o) => !o && setDetail(null)}
        canManage={canManage}
        reloadKey={reloadKey}
        onAction={(action, equipment) => setPendingAction({ action, equipment })}
        onEdit={openEdit}
        onDelete={setConfirmDelete}
      />

      {canManage && (
        <>
          <EquipmentFormDialog
            open={formOpen}
            onOpenChange={setFormOpen}
            editing={editing}
            types={types}
            onSaved={applyUpdated}
            onManageTypes={() => setTypeManagerOpen(true)}
          />
          <EquipmentActionDialog
            action={pendingAction?.action ?? null}
            equipment={pendingAction?.equipment ?? null}
            onOpenChange={(o) => !o && setPendingAction(null)}
            onDone={applyUpdated}
          />
          <EquipmentTypeManagerModal
            open={typeManagerOpen}
            onOpenChange={setTypeManagerOpen}
            types={types}
            equipmentCounts={typeCounts}
            onChanged={reload}
          />
          <ConfirmDialog
            open={!!confirmDelete}
            onOpenChange={(o) => !o && setConfirmDelete(null)}
            title="Xoá thiết bị?"
            message={`Xoá “${confirmDelete?.name ?? ''}” cùng toàn bộ lịch sử giao nhận? Hành động này không thể hoàn tác.`}
            contentClassName="max-sm:max-w-[calc(100%-32px)] max-sm:rounded-lg"
            onConfirm={() => void doDelete()}
          />
        </>
      )}
    </div>
  );
};

export default EquipmentPage;
