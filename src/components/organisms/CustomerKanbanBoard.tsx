import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CircleSlash,
  GripVertical,
  Pencil,
  Trash2,
  UserRound,
  Users,
  Wallet,
} from 'lucide-react';
import {
  Badge,
  badgeDotClass,
  Button,
  EmptyState,
  RowActions,
  Skeleton,
  type RowAction,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import {
  CUSTOMER_LOSABLE_STATUSES,
  CUSTOMER_STATUS_LABELS,
  CUSTOMER_STATUS_ORDER,
  CUSTOMER_STATUS_VARIANT,
  getCustomerStatus,
  getSchoolName,
  getUserRefId,
  getUserRefName,
  type Customer,
  type CustomerStatus,
} from '../../types';
import { formatCompactCurrency, formatDate } from '../../utils/format';

type MainPipelineStatus = (typeof CUSTOMER_STATUS_ORDER)[number];

const SCHEDULE_BADGE_STAGES = new Set<MainPipelineStatus>([
  'new',
  'contacting',
  'contacted',
  'deposited',
]);

interface CustomerKanbanBoardProps {
  customers: Customer[];
  total: number;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  userId: string | null;
  isAdmin: boolean;
  isSaleRole: boolean;
  onRequestStatusChange: (customer: Customer, target: CustomerStatus) => void;
  onEdit: (customer: Customer) => void;
  onDelete: (customerId: string) => void;
  lostCount?: number;
  onShowLost?: () => void;
  hasFilters?: boolean;
  onResetFilters?: () => void;
}

const getTransitionAccess = (
  customer: Customer,
  userId: string | null,
  isAdmin: boolean,
  isSaleRole: boolean,
) => {
  const current = getCustomerStatus(customer);
  const assignedId = getUserRefId(customer.assignedSale);
  const isAssigned = !!userId && assignedId === userId;
  const canClaim = isSaleRole && !assignedId && CUSTOMER_LOSABLE_STATUSES.includes(current);
  const idx = CUSTOMER_STATUS_ORDER.indexOf(current as MainPipelineStatus);
  const nextStep: MainPipelineStatus | null =
    idx >= 0 && idx < CUSTOMER_STATUS_ORDER.length - 1 ? CUSTOMER_STATUS_ORDER[idx + 1] : null;

  let allowedTargets: MainPipelineStatus[] = [];
  if (isAdmin) {
    allowedTargets = CUSTOMER_STATUS_ORDER.filter((st) => st !== current);
  } else if (nextStep && (isAssigned || canClaim)) {
    allowedTargets = [nextStep];
  }

  const canMarkLost =
    CUSTOMER_LOSABLE_STATUSES.includes(current) && (isAdmin || isAssigned || canClaim);

  return {
    current,
    nextStep: isAdmin || isAssigned || canClaim ? nextStep : null,
    allowedTargets,
    canMarkLost,
  };
};

const CustomerKanbanBoard = ({
  customers,
  total,
  loading,
  error,
  onRetry,
  userId,
  isAdmin,
  isSaleRole,
  onRequestStatusChange,
  onEdit,
  onDelete,
  lostCount = 0,
  onShowLost,
  hasFilters = false,
  onResetFilters,
}: CustomerKanbanBoardProps) => {
  const navigate = useNavigate();
  const columnRefs = useRef<Partial<Record<MainPipelineStatus, HTMLElement | null>>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<MainPipelineStatus | null>(null);

  const grouped = useMemo(() => {
    const map = Object.fromEntries(
      CUSTOMER_STATUS_ORDER.map((st) => [st, [] as Customer[]]),
    ) as Record<MainPipelineStatus, Customer[]>;

    for (const c of customers) {
      const st = getCustomerStatus(c);
      if (st !== 'lost' && st in map) {
        map[st].push(c);
      }
    }
    return map;
  }, [customers]);

  const draggingCustomer = useMemo(
    () => (draggingId ? (customers.find((c) => c._id === draggingId) ?? null) : null),
    [customers, draggingId],
  );

  const draggingAccess = useMemo(
    () =>
      draggingCustomer ? getTransitionAccess(draggingCustomer, userId, isAdmin, isSaleRole) : null,
    [draggingCustomer, userId, isAdmin, isSaleRole],
  );

  const scrollToColumn = (st: MainPipelineStatus) => {
    columnRefs.current[st]?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  };

  const handleDragOver = (e: DragEvent<HTMLElement>, st: MainPipelineStatus) => {
    if (!draggingAccess || !draggingAccess.allowedTargets.includes(st)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== st) setDragOverCol(st);
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>, st: MainPipelineStatus) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null) && dragOverCol === st) {
      setDragOverCol(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>, targetStatus: MainPipelineStatus) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggingId;
    setDraggingId(null);
    setDragOverCol(null);
    if (!droppedId) return;
    const customer = customers.find((c) => c._id === droppedId);
    if (!customer) return;
    const access = getTransitionAccess(customer, userId, isAdmin, isSaleRole);
    if (!access.allowedTargets.includes(targetStatus)) return;
    onRequestStatusChange(customer, targetStatus);
  };

  if (loading && customers.length === 0) {
    return (
      <div className="flex flex-col gap-3 md:min-h-0 md:flex-1">
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          {CUSTOMER_STATUS_ORDER.map((st) => (
            <Skeleton key={st} className="h-8 w-32 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-3 max-md:-mx-4 max-md:px-4">
          {CUSTOMER_STATUS_ORDER.map((st, idx) => (
            <div
              key={st}
              className="flex w-[84vw] max-w-[320px] shrink-0 flex-col rounded-lg border bg-muted/45 p-3 md:w-[280px]"
            >
              <div className="mb-3 flex items-center justify-between">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-5 w-7" />
              </div>
              <div className="space-y-2.5">
                {Array.from({ length: idx % 2 === 0 ? 3 : 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-28 w-full rounded-lg bg-card" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-lg border bg-card px-6 py-12 text-center"
      >
        <p className="text-sm font-semibold text-foreground">Không tải được bảng lớp học</p>
        <p className="text-sm text-muted-foreground">Kiểm tra kết nối mạng rồi thử lại.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 md:min-h-0 md:flex-1">
      {/* Dải nhảy nhanh 8 bước quy trình */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="navigation"
          aria-label="Các bước quy trình chăm sóc"
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]"
        >
          {CUSTOMER_STATUS_ORDER.map((st, index) => {
            const count = grouped[st].length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => scrollToColumn(st)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="tabular font-semibold text-muted-foreground">{index + 1}.</span>
                <span
                  className={cn(
                    'h-2 w-2 shrink-0 rounded-full',
                    badgeDotClass[CUSTOMER_STATUS_VARIANT[st]],
                  )}
                  aria-hidden
                />
                <span className="whitespace-nowrap">{CUSTOMER_STATUS_LABELS[st]}</span>
                <span className="tabular rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                  {count}
                </span>
              </button>
            );
          })}
          {lostCount > 0 && onShowLost && (
            <button
              type="button"
              onClick={onShowLost}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-dashed bg-card px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              title="Xem các lớp không chốt ở dạng danh sách"
            >
              <span className={cn('h-2 w-2 shrink-0 rounded-full', badgeDotClass.danger)} />
              <span>{CUSTOMER_STATUS_LABELS.lost}</span>
              <span className="tabular font-semibold">{lostCount}</span>
            </button>
          )}
        </div>
        {total > customers.length && (
          <p className="tabular shrink-0 text-xs text-muted-foreground">
            Hiển thị {customers.length}/{total} lớp mới nhất
          </p>
        )}
      </div>

      {hasFilters && customers.length === 0 && onResetFilters ? (
        <EmptyState
          className="rounded-lg border bg-card"
          title="Không có lớp nào khớp"
          action={
            <Button variant="outline" size="sm" onClick={onResetFilters}>
              Xoá bộ lọc
            </Button>
          }
        />
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-3 max-md:-mx-4 max-md:snap-x max-md:snap-mandatory max-md:px-4">
          {CUSTOMER_STATUS_ORDER.map((st, index) => {
            const items = grouped[st];
            const isDragging = !!draggingCustomer;
            const isSourceCol = draggingAccess?.current === st;
            const isValidTarget = !!draggingAccess?.allowedTargets.includes(st);
            const isDragOver = dragOverCol === st && isValidTarget;

            return (
              <section
                key={st}
                ref={(el) => {
                  columnRefs.current[st] = el;
                }}
                aria-label={`${index + 1}. ${CUSTOMER_STATUS_LABELS[st]}`}
                onDragOver={(e) => handleDragOver(e, st)}
                onDragLeave={(e) => handleDragLeave(e, st)}
                onDrop={(e) => handleDrop(e, st)}
                className={cn(
                  'flex w-[84vw] max-w-[320px] shrink-0 flex-col rounded-lg border bg-muted/45 transition-colors max-md:max-h-[68dvh] max-md:snap-center md:max-h-full md:w-[280px] dark:bg-muted/30',
                  isDragging && isValidTarget && !isDragOver && 'border-dashed border-primary/60',
                  isDragOver && 'border-primary bg-primary/5 ring-1 ring-primary/30',
                  isDragging && !isValidTarget && !isSourceCol && 'opacity-60',
                )}
              >
                <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border/80 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="tabular flex h-5 w-5 shrink-0 items-center justify-center rounded-full border bg-card text-xs font-semibold text-muted-foreground">
                      {index + 1}
                    </span>
                    <span
                      className={cn(
                        'h-2 w-2 shrink-0 rounded-full',
                        badgeDotClass[CUSTOMER_STATUS_VARIANT[st]],
                      )}
                      aria-hidden
                    />
                    <h2 className="truncate text-sm font-semibold text-foreground">
                      {CUSTOMER_STATUS_LABELS[st]}
                    </h2>
                  </div>
                  <span className="tabular shrink-0 rounded border bg-card px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                    {items.length}
                  </span>
                </header>

                <div className="min-h-[120px] flex-1 space-y-2 overflow-y-auto p-2.5">
                  {isDragOver && (
                    <div className="rounded-md border border-dashed border-primary/70 bg-primary/10 px-3 py-2 text-center text-xs font-medium text-foreground">
                      Thả để chuyển sang “{CUSTOMER_STATUS_LABELS[st]}”
                    </div>
                  )}

                  {items.length === 0
                    ? !isDragOver && (
                        <div className="rounded-md border border-dashed border-border/80 px-3 py-6 text-center text-xs text-muted-foreground">
                          Chưa có lớp
                        </div>
                      )
                    : items.map((c) => {
                        const access = getTransitionAccess(c, userId, isAdmin, isSaleRole);
                        const canDrag = access.allowedTargets.length > 0;
                        const school = getSchoolName(c);
                        const saleName = getUserRefName(c.assignedSale);
                        const actions: RowAction[] = [
                          ...(access.nextStep
                            ? [
                                {
                                  label: `Chuyển sang: ${CUSTOMER_STATUS_LABELS[access.nextStep]}`,
                                  icon: <ArrowRight className="h-4 w-4" />,
                                  onSelect: () => onRequestStatusChange(c, access.nextStep!),
                                } satisfies RowAction,
                              ]
                            : []),
                          {
                            label: 'Mở chi tiết',
                            icon: <ArrowUpRight className="h-4 w-4" />,
                            onSelect: () => navigate(`/customers/${c._id}`),
                          },
                          {
                            label: 'Sửa thông tin',
                            icon: <Pencil className="h-4 w-4" />,
                            onSelect: () => onEdit(c),
                          },
                          ...(access.canMarkLost
                            ? [
                                {
                                  label: 'Đánh dấu không chốt',
                                  icon: <CircleSlash className="h-4 w-4" />,
                                  onSelect: () => onRequestStatusChange(c, 'lost'),
                                } satisfies RowAction,
                              ]
                            : []),
                          {
                            label: 'Xoá lớp',
                            icon: <Trash2 className="h-4 w-4" />,
                            onSelect: () => onDelete(c._id),
                            destructive: true,
                          },
                        ];

                        return (
                          <article
                            key={c._id}
                            draggable={canDrag}
                            onDragStart={(e) => {
                              if (!canDrag) return;
                              e.dataTransfer.setData('text/plain', c._id);
                              e.dataTransfer.effectAllowed = 'move';
                              setDraggingId(c._id);
                            }}
                            onDragEnd={() => {
                              setDraggingId(null);
                              setDragOverCol(null);
                            }}
                            className={cn(
                              'group relative rounded-lg border bg-card p-3 transition-colors hover:border-foreground/25',
                              canDrag && 'cursor-grab active:cursor-grabbing',
                              draggingId === c._id && 'opacity-50',
                            )}
                          >
                            <div className="flex items-start gap-1.5">
                              {canDrag && (
                                <GripVertical
                                  className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/45 transition-colors group-hover:text-muted-foreground"
                                  aria-hidden
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <Link
                                  to={`/customers/${c._id}`}
                                  draggable={false}
                                  className="block truncate font-display text-base font-bold leading-snug text-foreground hover:underline hover:decoration-primary hover:decoration-2 hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  {c.className}
                                </Link>
                                {school && (
                                  <p className="mt-0.5 truncate text-xs font-medium uppercase tracking-[0.05em] text-muted-foreground">
                                    {school}
                                  </p>
                                )}
                              </div>
                              <div className="-mr-1.5 -mt-1 shrink-0">
                                <RowActions subject={`lớp ${c.className}`} actions={actions} />
                              </div>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              <span className="tabular inline-flex items-center gap-1 font-medium text-foreground">
                                <Users className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
                                {c.total ?? 0} HS
                              </span>
                              {c.expectedShootDate && (
                                <span
                                  className="tabular inline-flex items-center gap-1"
                                  title="Ngày dự kiến chụp"
                                >
                                  <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                  {formatDate(c.expectedShootDate)}
                                </span>
                              )}
                              {c.deposit && c.deposit.amount > 0 && (
                                <span className="tabular inline-flex items-center gap-1 text-foreground">
                                  <Wallet
                                    className="h-3.5 w-3.5 text-muted-foreground"
                                    aria-hidden
                                  />
                                  {formatCompactCurrency(c.deposit.amount)}
                                </span>
                              )}
                              {c.hasActiveSchedule && SCHEDULE_BADGE_STAGES.has(st) && (
                                <Badge variant="info" className="px-2 py-0 text-xs font-medium">
                                  <CalendarCheck2 className="h-3 w-3" aria-hidden />
                                  Đã có lịch
                                </Badge>
                              )}
                            </div>

                            {(c.contactName || c.contactPhone || saleName) && (
                              <div className="mt-2 flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                                <div className="flex min-w-0 items-center gap-1.5">
                                  <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                  <span className="truncate">{c.contactName || '—'}</span>
                                  {c.contactPhone && (
                                    <a
                                      href={`tel:${c.contactPhone}`}
                                      draggable={false}
                                      className="tabular shrink-0 text-foreground underline decoration-border underline-offset-4 hover:decoration-primary"
                                    >
                                      {c.contactPhone}
                                    </a>
                                  )}
                                </div>
                                {saleName && (
                                  <span
                                    className="max-w-[100px] shrink-0 truncate text-muted-foreground"
                                    title={`Sale: ${saleName}`}
                                  >
                                    {saleName}
                                  </span>
                                )}
                              </div>
                            )}

                            {c.notes && (
                              <p
                                className="mt-1.5 line-clamp-1 text-xs text-muted-foreground"
                                title={c.notes}
                              >
                                {c.notes}
                              </p>
                            )}
                          </article>
                        );
                      })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CustomerKanbanBoard;
