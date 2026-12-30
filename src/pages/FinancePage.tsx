import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, Download, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button, ConfirmDialog, Input, PageHeader, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';
import ClassSummaryTable from '../components/organisms/finance/ClassSummaryTable';
import FinanceFilterSheet from '../components/organisms/finance/FinanceFilterSheet';
import FinanceKpis from '../components/organisms/finance/FinanceKpis';
import FinanceToolbar, {
  FinanceTabs,
  TypeSegmented,
  type FinanceTab,
} from '../components/organisms/finance/FinanceToolbar';
import TransactionFormModal from '../components/organisms/finance/TransactionFormModal';
import TransactionMobileList from '../components/organisms/finance/TransactionMobileList';
import TransactionTable from '../components/organisms/finance/TransactionTable';
import { exportTransactions } from '../components/organisms/finance/exportTransactions';
import {
  DEFAULT_FINANCE_FILTERS,
  EXPENSE_TEXT,
  INCOME_TEXT,
  activeFilterCount,
  buildTxParams,
  kpiFromSummary,
  rangeLabel,
  shortMoney,
  signed,
  type FinanceFilters,
  type TxSort,
} from '../components/organisms/finance/financeHelpers';
import { useAuth } from '../context/AuthContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { transactionService } from '../services/transactionService';
import { useAppDispatch, useAppSelector } from '../store';
import { fetchCategories } from '../store/slices/categoriesSlice';
import { fetchCustomers } from '../store/slices/customersSlice';
import {
  fetchTransactions,
  fetchMoreTransactions,
  fetchTransactionSummary,
  summaryScopeKey,
  patchTransaction,
} from '../store/slices/transactionsSlice';
import { fetchUsers } from '../store/slices/usersSlice';
import type { TransactionResponse } from '../types';
import { getSchoolName } from '../types';
import { classLabel } from '../utils/format';
import { isAccountant, isIncomeLockedFor } from '../utils/permissions';

const SEARCH_DEBOUNCE_MS = 300;
const MOBILE_PAGE_SIZE = 20;
/** Backend `limit` cap (GET /transactions). */
const MAX_LIMIT = 500;

const FinancePage = () => {
  const { user } = useAuth();
  const isAdmin = user?.roles.some((r) => r === 0 || r === 1) ?? false;
  /** Kế toán: confirms expenses (refunded) and income (received). */
  const canConfirm = isAccountant(user);
  /** Privileged users (admin / accountant) see everyone's transactions. */
  const privileged = isAdmin || canConfirm;
  // The dense table needs ~1024px; narrower screens (incl. tablets with the sidebar) get the list
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  /** Five KPI cards fit full amounts only from 2xl; below that use compact amounts. */
  const isWide = useMediaQuery('(min-width: 1536px)');

  const dispatch = useAppDispatch();
  const {
    list: transactions,
    total,
    totals,
    summary,
    summaryLoading,
    summaryError,
    summaryKey,
    loading,
    loadingMore,
  } = useAppSelector((s) => s.transactions);
  const { list: customers } = useAppSelector((s) => s.customers);
  const { list: categories } = useAppSelector((s) => s.categories);
  const { list: users } = useAppSelector((s) => s.users);
  const { list: seasons, selectedSeasonId } = useAppSelector((s) => s.seasons);
  const season = seasons.find((s) => s._id === selectedSeasonId) ?? null;

  const [filters, setFilters] = useState<FinanceFilters>(DEFAULT_FINANCE_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  /** "Tổng hợp theo lớp" search (client-side over class / school). */
  const [summarySearch, setSummarySearch] = useState('');
  const [sort, setSort] = useState<TxSort>('date_desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  /** Mobile pages loaded so far ("Tải thêm 20" appends the next one). */
  const [mobilePages, setMobilePages] = useState(1);
  const [tab, setTab] = useState<FinanceTab>('list');
  const [filterOpen, setFilterOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [formSession, setFormSession] = useState(0);
  const [editing, setEditing] = useState<TransactionResponse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransactionResponse | null>(null);
  const [exporting, setExporting] = useState(false);
  /** Pending income selected for "Duyệt đã nhận" (accountant only). */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  /** Background refresh (after a mutation / load more): no loading overlay. */
  const [softReload, setSoftReload] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRequest = useRef<{ abort: () => void } | null>(null);
  const summaryRequest = useRef<{ abort: () => void } | null>(null);
  const moreRequest = useRef<{ abort: () => void } | null>(null);

  /** Mobile: first page, or every loaded page when refreshing after a mutation. */
  const listParams = (mobileCount = 1) =>
    buildTxParams(
      filters,
      selectedSeasonId,
      isDesktop
        ? { page, limit: pageSize, sort }
        : { page: 1, limit: Math.min(MOBILE_PAGE_SIZE * mobileCount, MAX_LIMIT), sort },
    );

  const fetchList = (mobileCount = 1) => {
    // Abort previous requests so a slow, stale response can't overwrite newer results
    listRequest.current?.abort();
    moreRequest.current?.abort();
    const request = dispatch(fetchTransactions(listParams(mobileCount)));
    listRequest.current = request;
    return request;
  };

  /** KPIs + per-class summary follow only the season / date range. */
  const fetchSummary = () => {
    summaryRequest.current?.abort();
    const request = dispatch(
      fetchTransactionSummary({
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        season: selectedSeasonId || undefined,
      }),
    );
    summaryRequest.current = request;
    return request;
  };

  const reload = () => {
    setSoftReload(true);
    fetchList(mobilePages);
    fetchSummary();
  };

  const loadMore = () => {
    moreRequest.current?.abort();
    const next = mobilePages + 1;
    moreRequest.current = dispatch(
      fetchMoreTransactions(
        buildTxParams(filters, selectedSeasonId, { page: next, limit: MOBILE_PAGE_SIZE, sort }),
      ),
    );
    setMobilePages(next);
  };

  useEffect(() => {
    const request = fetchList();
    return () => request.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, filters, page, pageSize, sort, isDesktop, selectedSeasonId]);

  useEffect(() => {
    const request = fetchSummary();
    return () => request.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, filters.dateFrom, filters.dateTo, selectedSeasonId]);

  useEffect(() => {
    if (!loading) setSoftReload(false);
  }, [loading]);

  // Keep only selections that are still visible pending income (after reload / filter / page change)
  useEffect(() => {
    setSelected((prev) => {
      if (prev.size === 0) return prev;
      const visible = new Set(
        transactions.filter((t) => t.type === 'income' && !t.accountantConfirmed).map((t) => t._id),
      );
      const next = new Set([...prev].filter((id) => visible.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [transactions]);

  // A new season starts from the first page
  useEffect(() => {
    setPage(1);
    setMobilePages(1);
  }, [selectedSeasonId]);

  useEffect(() => {
    dispatch(
      fetchCustomers({
        limit: 200,
        // Chọn lớp trong form: sắp theo ngày chụp gần nhất, kèm ngày + nhãn "Đã chụp"
        sort: 'nearestShoot',
        ...(selectedSeasonId ? { season: selectedSeasonId } : {}),
      }),
    );
    dispatch(fetchCategories());
    if (privileged) dispatch(fetchUsers());
  }, [dispatch, privileged, selectedSeasonId]);

  const changeFilters = (patch: Partial<FinanceFilters>) => {
    setPage(1);
    setMobilePages(1);
    setSoftReload(false);
    setFilters((f) => {
      const next = { ...f, ...patch };
      // Refund status only exists on expenses, receipt status only on income: keep them consistent
      if (patch.type === 'income') next.refund = '';
      else if (patch.refund && next.type === 'income') next.type = '';
      if (patch.type === 'expense') next.incomeStatus = '';
      else if (patch.incomeStatus && next.type === 'expense') next.type = '';
      if (patch.refund) next.incomeStatus = '';
      else if (patch.incomeStatus) next.refund = '';
      // Keep the category only if it matches the selected type
      if (patch.type !== undefined && next.categoryId && next.type) {
        const cat = categories.find((c) => c._id === next.categoryId);
        if (cat && cat.type !== next.type) next.categoryId = '';
      }
      if (next.dateFrom && next.dateTo && next.dateFrom > next.dateTo) {
        [next.dateFrom, next.dateTo] = [next.dateTo, next.dateFrom];
      }
      return next;
    });
  };

  const resetFilters = () => {
    setSearchInput('');
    changeFilters(DEFAULT_FINANCE_FILTERS);
  };

  // Debounced server-side search on the description
  useEffect(() => {
    if (searchInput === filters.search) return;
    const timer = setTimeout(() => changeFilters({ search: searchInput }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // "/" focuses the search box (unless typing somewhere else)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) {
        return;
      }
      // Not while a dialog / sheet / popover is open
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      if (!isDesktop) setMobileSearchOpen(true);
      setTimeout(() => searchRef.current?.focus(), 0);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDesktop]);

  const openCreate = () => {
    setEditing(null);
    setFormSession((n) => n + 1);
    setModalOpen(true);
  };

  const openEdit = (t: TransactionResponse) => {
    setEditing(t);
    setFormSession((n) => n + 1);
    setModalOpen(true);
  };

  /** Accountant toggles "KT đã xác nhận": expense = refunded, income = received. */
  const toggleConfirm = async (t: TransactionResponse, value: boolean) => {
    dispatch(patchTransaction({ id: t._id, changes: { accountantConfirmed: value } }));
    try {
      if (t.type === 'income') {
        await transactionService.confirmIncome(t._id, value);
        toast.success(value ? 'Đã xác nhận đã nhận tiền.' : 'Đã chuyển khoản thu về chờ duyệt.');
      } else {
        await transactionService.update(t._id, { accountantConfirmed: value });
      }
      reload();
    } catch {
      dispatch(patchTransaction({ id: t._id, changes: { accountantConfirmed: !value } }));
      toast.error(
        t.type === 'income'
          ? 'Không thể cập nhật trạng thái khoản thu.'
          : 'Không thể cập nhật trạng thái hoàn tiền.',
      );
    }
  };

  const selectTx = (t: TransactionResponse, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(t._id);
      else next.delete(t._id);
      return next;
    });

  const selectAllPending = (checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const t of transactions) {
        if (t.type !== 'income' || t.accountantConfirmed) continue;
        if (checked) next.add(t._id);
        else next.delete(t._id);
      }
      return next;
    });

  const confirmSelected = async () => {
    const ids = [...selected];
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      const res = await transactionService.confirmIncomeBulk(ids, true);
      const skipped = res.skipped?.length ?? 0;
      // Khoản đã được duyệt / bị xoá / không còn là khoản thu trong lúc chọn → bỏ qua, không lỗi cả lô
      if (skipped > 0) {
        toast.warn(
          `Đã duyệt ${res.updated} khoản thu, bỏ qua ${skipped} khoản (đã được duyệt, đã xoá hoặc không còn là khoản thu).`,
        );
      } else {
        toast.success(`Đã duyệt ${res.updated} khoản thu.`);
      }
    } catch (err) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Duyệt thất bại, vui lòng thử lại.',
      );
    } finally {
      // Thành công hay lỗi đều tải lại để danh sách / tổng khớp với máy chủ
      setSelected(new Set());
      reload();
      setBulkBusy(false);
    }
  };

  const isLocked = (t: TransactionResponse) => isIncomeLockedFor(t, user);

  const doDelete = async () => {
    if (!deleteTarget) return;
    try {
      await transactionService.remove(deleteTarget._id);
      toast.success('Đã xoá giao dịch.');
      setModalOpen(false);
      reload();
    } catch (err) {
      toast.error(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
          'Xoá thất bại, vui lòng thử lại.',
      );
    }
    setDeleteTarget(null);
  };

  const doExport = async () => {
    setExporting(true);
    try {
      const params =
        tab === 'list'
          ? buildTxParams(filters, selectedSeasonId, { sort })
          : buildTxParams(
              {
                ...DEFAULT_FINANCE_FILTERS,
                customer: filters.customer,
                dateFrom: filters.dateFrom,
                dateTo: filters.dateTo,
              },
              selectedSeasonId,
              { sort },
            );
      await exportTransactions(params, `Thu chi${season ? ` - ${season.name}` : ''}.xlsx`);
    } catch {
      toast.error('Xuất Excel thất bại, vui lòng thử lại.');
    } finally {
      setExporting(false);
    }
  };

  const kpi = useMemo(() => kpiFromSummary(summary), [summary]);
  const pendingActive = filters.refund === 'pending';
  const togglePending = () => {
    setTab('list');
    if (pendingActive) {
      changeFilters({ refund: '' });
      return;
    }
    // Match the KPI: all pending expenses of the season / date range
    setSearchInput('');
    changeFilters({
      refund: 'pending',
      type: '',
      customer: '',
      categoryId: '',
      createdBy: '',
      search: '',
    });
  };
  const pendingIncomeActive = filters.incomeStatus === 'pending';
  const togglePendingIncome = () => {
    setTab('list');
    if (pendingIncomeActive) {
      changeFilters({ incomeStatus: '' });
      return;
    }
    // Match the KPI: all income waiting for the accountant in the season / date range
    setSearchInput('');
    changeFilters({
      incomeStatus: 'pending',
      type: '',
      customer: '',
      categoryId: '',
      createdBy: '',
      search: '',
    });
  };

  const customerOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả lớp' },
      ...customers.map((c) => ({ value: c._id, label: classLabel(c, ' - ') })),
    ],
    [customers],
  );
  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả danh mục' },
      ...categories
        .filter((c) => !filters.type || c.type === filters.type)
        .map((c) => ({ value: c._id, label: c.name })),
    ],
    [categories, filters.type],
  );
  const userOptions = useMemo(
    () =>
      privileged && users.length > 0
        ? [
            { value: '', label: 'Tất cả người thực hiện' },
            ...users.map((u) => ({ value: u._id, label: u.name ?? u.username })),
          ]
        : undefined,
    [privileged, users],
  );

  const summaryRows = useMemo(() => {
    const q = summarySearch.trim().toLowerCase();
    return summary.filter((r) => {
      if (filters.customer && r._id !== filters.customer) return false;
      if (!q) return true;
      return `${r.customer?.className ?? ''} ${getSchoolName(r.customer)}`
        .toLowerCase()
        .includes(q);
    });
  }, [summary, filters.customer, summarySearch]);

  const filterCount = activeFilterCount(filters);
  const canReset = filterCount > 0 || !!filters.search;
  const seasonLabel = season?.name ?? 'Tất cả mùa';
  const datePlaceholder = season
    ? rangeLabel(season.startDate.slice(0, 10), season.endDate.slice(0, 10))
    : 'Khoảng ngày';
  const txCount = kpi.incomeCount + kpi.pendingIncomeCount + kpi.expenseCount;
  /** Số tổng hợp chưa thuộc phạm vi đang xem (mới vào / vừa đổi mùa, khoảng ngày): hiện khung chờ. */
  const summaryStale =
    !summaryError &&
    summaryKey !==
      summaryScopeKey({
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        season: selectedSeasonId || undefined,
      });
  const listLoading = loading && !softReload;

  const searchBox = (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={searchRef}
        type="search"
        value={tab === 'list' ? searchInput : summarySearch}
        onChange={(e) =>
          tab === 'list' ? setSearchInput(e.target.value) : setSummarySearch(e.target.value)
        }
        onKeyDown={(e) => {
          if (e.key === 'Escape') (e.target as HTMLInputElement).blur();
        }}
        placeholder={tab === 'list' ? 'Tìm mô tả…' : 'Tìm lớp, trường…'}
        aria-label={tab === 'list' ? 'Tìm theo mô tả' : 'Tìm lớp, trường'}
        className="h-[34px] w-full rounded-md bg-card pl-8 pr-8 text-base shadow-none md:w-[240px] md:text-[13px] [&::-webkit-search-cancel-button]:hidden"
      />
      {isDesktop && (
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border px-1 text-xs text-muted-foreground">
          /
        </kbd>
      )}
    </div>
  );

  /** Mobile chips for active filters (each removable). */
  const chips: { key: string; label: string; clear: Partial<FinanceFilters> }[] = [];
  if (filters.type) {
    chips.push({
      key: 'type',
      label: filters.type === 'income' ? 'Thu' : 'Chi',
      clear: { type: '' },
    });
  }
  if (filters.refund) {
    chips.push({
      key: 'refund',
      label: filters.refund === 'pending' ? 'Chưa hoàn' : 'Đã hoàn',
      clear: { refund: '' },
    });
  }
  if (filters.incomeStatus) {
    chips.push({
      key: 'incomeStatus',
      label: filters.incomeStatus === 'pending' ? 'Thu chờ duyệt' : 'Thu đã nhận',
      clear: { incomeStatus: '' },
    });
  }
  if (filters.customer) {
    chips.push({
      key: 'customer',
      label: customers.find((c) => c._id === filters.customer)?.className ?? 'Lớp',
      clear: { customer: '' },
    });
  }
  if (filters.categoryId) {
    chips.push({
      key: 'category',
      label: categories.find((c) => c._id === filters.categoryId)?.name ?? 'Danh mục',
      clear: { categoryId: '' },
    });
  }
  if (filters.createdBy) {
    const u = users.find((x) => x._id === filters.createdBy);
    chips.push({
      key: 'user',
      label: u?.name ?? u?.username ?? 'Người thực hiện',
      clear: { createdBy: '' },
    });
  }
  if (filters.dateFrom || filters.dateTo) {
    chips.push({
      key: 'date',
      label: rangeLabel(filters.dateFrom, filters.dateTo),
      clear: { dateFrom: '', dateTo: '' },
    });
  }

  return (
    <div className="flex flex-col gap-3 md:min-h-0 md:flex-1">
      <PageHeader
        title="Tài chính"
        description={
          summaryError || summaryStale ? seasonLabel : `${seasonLabel} · ${txCount} giao dịch`
        }
        className="mb-1 md:mb-2"
        action={
          isDesktop ? (
            <>
              {searchBox}
              <Button variant="outline" onClick={doExport} disabled={exporting}>
                {exporting ? <Spinner size="sm" /> : <Download />}
                Xuất Excel
              </Button>
              <Button onClick={openCreate}>
                <Plus /> Thêm giao dịch
              </Button>
            </>
          ) : (
            <Button onClick={openCreate} className="w-full">
              <Plus /> Thêm giao dịch
            </Button>
          )
        }
      />

      <FinanceKpis
        kpi={kpi}
        compact={!isWide}
        mobile={!isDesktop}
        pendingActive={pendingActive}
        onPendingClick={togglePending}
        pendingIncomeActive={pendingIncomeActive}
        onPendingIncomeClick={togglePendingIncome}
        loading={summaryStale}
        error={!!summaryError}
        onRetry={fetchSummary}
      />

      {/* Toolbar */}
      {isDesktop ? (
        <FinanceToolbar
          tab={tab}
          onTabChange={setTab}
          filters={filters}
          onChange={changeFilters}
          onReset={resetFilters}
          canReset={canReset}
          customerOptions={customerOptions}
          categoryOptions={categoryOptions}
          userOptions={userOptions}
          datePlaceholder={datePlaceholder}
        />
      ) : (
        <div className="space-y-2.5">
          <FinanceTabs tab={tab} onChange={setTab} className="flex w-full" />
          {tab === 'list' && (
            <>
              <div className="flex items-center gap-2">
                {mobileSearchOpen ? (
                  <div className="flex flex-1 items-center gap-2">
                    <div className="flex-1">{searchBox}</div>
                    <button
                      type="button"
                      aria-label="Đóng tìm kiếm"
                      className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md text-muted-foreground"
                      onClick={() => {
                        setMobileSearchOpen(false);
                        setSearchInput('');
                      }}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <TypeSegmented
                      value={filters.type}
                      onChange={(type) => changeFilters({ type })}
                      className="flex-1"
                    />
                    <Button
                      variant="outline"
                      size="icon"
                      className={cn(
                        'h-[34px] w-[34px] shrink-0 shadow-none',
                        filters.search && 'border-primary text-primary-700 dark:text-primary',
                      )}
                      aria-label="Tìm kiếm"
                      onClick={() => {
                        setMobileSearchOpen(true);
                        setTimeout(() => searchRef.current?.focus(), 0);
                      }}
                    >
                      <Search />
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  size="icon"
                  className="relative h-[34px] w-[34px] shrink-0 text-muted-foreground shadow-none"
                  aria-label="Bộ lọc"
                  onClick={() => setFilterOpen(true)}
                >
                  <SlidersHorizontal />
                  {filterCount > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground tabular">
                      {filterCount}
                    </span>
                  )}
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto [scrollbar-width:none]">
                  {chips.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => changeFilters(c.clear)}
                      aria-label={`Bỏ lọc ${c.label}`}
                      className="inline-flex h-[26px] shrink-0 items-center gap-1 rounded-full bg-primary-100 px-2.5 text-xs font-semibold text-primary-700 dark:bg-primary/15 dark:text-primary"
                    >
                      <span className="tabular">{c.label}</span>
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground tabular">
                  <span className={INCOME_TEXT}>
                    Thu {signed(totals?.income ?? 0, '+', shortMoney)}
                  </span>
                  {(totals?.pendingIncome ?? 0) > 0 && (
                    <>
                      {' · '}
                      <span className="text-amber-800 dark:text-amber-300">
                        Chờ +{shortMoney(totals?.pendingIncome ?? 0)}
                      </span>
                    </>
                  )}
                  {' · '}
                  <span className={EXPENSE_TEXT}>
                    Chi {signed(totals?.expense ?? 0, '−', shortMoney)}
                  </span>
                </span>
              </div>
            </>
          )}
          {tab === 'summary' && searchBox}
        </div>
      )}

      {/* Accountant bulk confirm of the selected pending income */}
      {canConfirm && tab === 'list' && selected.size > 0 && (
        <div
          role="region"
          aria-label="Duyệt khoản thu đã chọn"
          className="flex flex-wrap items-center gap-2 rounded-lg border border-foreground/20 bg-card px-3 py-2 text-sm"
        >
          <span className="min-w-0 basis-full text-foreground sm:flex-1 sm:basis-auto">
            Đã chọn <b className="tabular">{selected.size}</b> khoản thu chờ duyệt ·{' '}
            <span className="font-semibold tabular">
              +
              {shortMoney(
                transactions
                  .filter((t) => selected.has(t._id))
                  .reduce((sum, t) => sum + t.amount, 0),
              )}{' '}
              ₫
            </span>
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={() => setSelected(new Set())}
          >
            Bỏ chọn
          </Button>
          <Button size="sm" onClick={confirmSelected} disabled={bulkBusy}>
            {bulkBusy ? <Spinner size="sm" /> : <CheckCheck />}
            Duyệt đã nhận ({selected.size})
          </Button>
        </div>
      )}

      {/* Content */}
      {tab === 'list' ? (
        isDesktop ? (
          <TransactionTable
            rows={transactions}
            loading={listLoading}
            season={season}
            sort={sort}
            onSortToggle={() => {
              setPage(1);
              setSort((s) => (s === 'date_desc' ? 'date_asc' : 'date_desc'));
            }}
            canConfirm={canConfirm}
            onToggleConfirm={toggleConfirm}
            isLocked={isLocked}
            selected={selected}
            onSelect={selectTx}
            onSelectAll={selectAllPending}
            onEdit={openEdit}
            onDelete={setDeleteTarget}
            totals={totals}
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        ) : listLoading && transactions.length === 0 ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : (
          <div className="relative" aria-busy={listLoading}>
            <div
              className={cn('transition-opacity', listLoading && 'pointer-events-none opacity-50')}
            >
              <TransactionMobileList
                rows={transactions}
                total={total}
                season={season}
                canConfirm={canConfirm}
                onToggleConfirm={toggleConfirm}
                selected={selected}
                onSelect={selectTx}
                onOpen={openEdit}
                hasMore={!listLoading && transactions.length < total}
                loadingMore={loadingMore}
                onLoadMore={loadMore}
              />
            </div>
            {listLoading && (
              <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center">
                <Spinner />
              </div>
            )}
          </div>
        )
      ) : (
        <ClassSummaryTable
          rows={summaryStale ? [] : summaryRows}
          loading={summaryLoading}
          error={!!summaryError}
          onRetry={fetchSummary}
          compact={!isDesktop}
        />
      )}

      <FinanceFilterSheet
        open={filterOpen && !isDesktop}
        onOpenChange={setFilterOpen}
        filters={filters}
        onChange={changeFilters}
        onReset={resetFilters}
        canReset={canReset}
        customerOptions={customerOptions}
        categoryOptions={categoryOptions}
        userOptions={userOptions}
        total={total}
        loading={loading}
      />

      <TransactionFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        editing={editing}
        sessionKey={formSession}
        customers={customers}
        categories={categories}
        users={users}
        seasons={seasons}
        selectedSeasonId={selectedSeasonId}
        isAdmin={isAdmin}
        canConfirm={canConfirm}
        locked={!!editing && isLocked(editing)}
        onSaved={reload}
        onDelete={isDesktop ? undefined : setDeleteTarget}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Xác nhận xoá"
        message="Bạn có chắc muốn xoá giao dịch này?"
        onConfirm={doDelete}
      />
    </div>
  );
};

export default FinancePage;
