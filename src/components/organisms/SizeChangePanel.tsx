import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  ChevronDown,
  ClipboardCheck,
  Copy,
  Link2,
  Lock,
  Pencil,
  RefreshCw,
  Shirt,
  Trash2,
} from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { sizeChangeService, type SizeChangeRequest } from '../../services/sizeChangeService';
import SizeChangeEditDialog from './SizeChangeEditDialog';

interface SizeChangePanelProps {
  customerId: string;
  /** "12 Lý · THPT Chuyên Hà Giang" — dòng đầu của text gửi bên đồ. */
  classLine: string;
  /** Đổi giá trị (vd. danh sách học sinh vừa tải lại) → tải lại yêu cầu. */
  refreshKey?: unknown;
}

const getApiErrorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/** Yêu cầu đổi size học sinh gửi qua link `/doi-size/:customer`: xem, copy gửi bên đồ, khoá link. */
const SizeChangePanel = ({ customerId, classLine, refreshKey }: SizeChangePanelProps) => {
  const [requests, setRequests] = useState<SizeChangeRequest[]>([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [savingLock, setSavingLock] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const listId = useId();
  /** Đang hỏi xoá: 1 học sinh, hoặc `'all'` = cả lớp */
  const [confirmTarget, setConfirmTarget] = useState<SizeChangeRequest['student'] | 'all' | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState<SizeChangeRequest | null>(null);

  const load = useCallback(() => {
    setError(false);
    return sizeChangeService
      .getForCustomer(customerId)
      .then((d) => {
        setRequests(d.requests);
        setLocked(d.locked);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [customerId]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load, refreshKey]);

  // Học sinh gửi trong lúc nhân viên đang mở trang → quay lại tab là thấy ngay
  useEffect(() => {
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const toggleLock = async () => {
    setSavingLock(true);
    try {
      const d = await sizeChangeService.setLock(customerId, !locked);
      setLocked(d.locked);
      toast.success(d.locked ? 'Đã khoá link đổi size' : 'Đã mở lại link đổi size');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không cập nhật được trạng thái link'));
    } finally {
      setSavingLock(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmTarget) return;
    const student = confirmTarget === 'all' ? undefined : confirmTarget._id;
    setDeleting(true);
    try {
      await sizeChangeService.remove(customerId, student);
      setRequests((prev) => (student ? prev.filter((r) => r.student._id !== student) : []));
      toast.success(
        confirmTarget === 'all'
          ? 'Đã xoá tất cả yêu cầu đổi size'
          : `Đã xoá yêu cầu của ${confirmTarget.name}`,
      );
      setConfirmTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không xoá được yêu cầu đổi size'));
    } finally {
      setDeleting(false);
    }
  };

  const confirmCount =
    confirmTarget === 'all'
      ? requests.length
      : requests.filter((r) => r.student._id === confirmTarget?._id).length;

  const linkUrl = `${window.location.origin}/doi-size/${customerId}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(linkUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleCopy = () => {
    const lines = requests.map(
      (r) =>
        `${r.student.name} - ${r.costume.name} - ${r.currentSize} - ${r.newSize}${r.note ? ` (${r.note})` : ''}`,
    );
    const text = `Đổi size lớp ${classLine} (${requests.length} bộ):\n${lines.join('\n')}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const hasRequests = !loading && !error && requests.length > 0;

  // 1 học sinh đổi nhiều món → gộp 1 dòng (requests đã sắp theo tên học sinh)
  const byStudent = useMemo(() => {
    const groups = new Map<
      string,
      { student: SizeChangeRequest['student']; items: SizeChangeRequest[] }
    >();
    for (const r of requests) {
      const g = groups.get(r.student._id);
      if (g) g.items.push(r);
      else groups.set(r.student._id, { student: r.student, items: [r] });
    }
    return [...groups.values()];
  }, [requests]);

  return (
    <section className="mb-4 rounded-lg border bg-card max-md:mb-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3.5 py-2 md:flex-nowrap md:px-5">
        <div className="flex min-w-0 items-center gap-2 md:flex-1">
          <Shirt className="h-4 w-4 shrink-0 text-muted-foreground" />
          <h3 className="whitespace-nowrap font-display text-base font-bold text-foreground">
            Yêu cầu đổi size
          </h3>
          {loading ? (
            <Skeleton className="h-5 w-7" />
          ) : error ? (
            <span className="inline-flex items-center gap-2 text-sm text-destructive">
              Không tải được
              <Button variant="link" size="sm" className="h-auto px-0" onClick={() => load()}>
                <RefreshCw />
                Thử lại
              </Button>
            </span>
          ) : (
            <>
              <Badge
                variant={requests.length > 0 ? 'warning' : 'neutral'}
                className="shrink-0 tabular"
                title={`${byStudent.length} học sinh · ${requests.length} món cần đổi`}
              >
                {byStudent.length}
              </Badge>
              {requests.length === 0 && (
                <span
                  className="truncate text-sm text-muted-foreground max-md:hidden"
                  title="Chưa có học sinh nào gửi — gửi link cho lớp sau khi thử đồ"
                >
                  Chưa có học sinh nào gửi — gửi link cho lớp sau khi thử đồ
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-1.5 sm:ml-auto md:shrink-0 max-md:w-full">
          <button
            type="button"
            role="switch"
            aria-checked={!locked}
            disabled={savingLock || loading || error}
            onClick={toggleLock}
            className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-sm text-muted-foreground hover:bg-muted disabled:opacity-50 max-md:h-9 max-md:shrink-0 max-md:gap-1.5 max-md:bg-muted max-md:px-2 max-md:text-[13px]"
          >
            <span className="inline-flex items-center gap-1.5">
              {locked && <Lock className="h-3.5 w-3.5" />}
              <span className="max-md:hidden">{locked ? 'Đã khoá link' : 'Đang nhận yêu cầu'}</span>
              <span className="md:hidden">{locked ? 'Đã khoá' : 'Đang mở'}</span>
            </span>
            <span
              className={cn(
                'relative inline-flex h-4 w-7 rounded-full transition-colors',
                locked ? 'bg-muted-foreground/30' : 'bg-emerald-500',
              )}
            >
              <span
                className={cn(
                  'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all',
                  locked ? 'left-0.5' : 'left-3.5',
                )}
              />
            </span>
          </button>
          <div className="flex gap-1.5 max-md:min-w-0 max-md:flex-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopyLink}
              title={linkUrl}
              className="max-md:h-9 max-md:flex-1 max-md:px-2 max-md:text-[13px]"
            >
              {copiedLink ? <ClipboardCheck className="text-emerald-500" /> : <Link2 />}
              <span className="max-md:hidden">
                {copiedLink ? 'Đã copy link!' : 'Copy link đổi size'}
              </span>
              <span className="md:hidden">{copiedLink ? 'Đã copy' : 'Link'}</span>
            </Button>
            {hasRequests && (
              <Button
                variant="ghost"
                size="sm"
                aria-expanded={expanded}
                aria-controls={listId}
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? 'Ẩn danh sách' : 'Xem danh sách'}
                className="max-md:order-last max-md:h-9 max-md:w-9 max-md:shrink-0 max-md:px-0"
              >
                <ChevronDown
                  className={cn('transition-transform duration-200', expanded && 'rotate-180')}
                />
                <span className="max-md:hidden">{expanded ? 'Ẩn danh sách' : 'Xem danh sách'}</span>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={handleCopy}
              disabled={!hasRequests}
              className="max-md:h-9 max-md:flex-1 max-md:px-2 max-md:text-[13px]"
            >
              {copied ? <ClipboardCheck className="text-emerald-500" /> : <Copy />}
              <span className="max-md:hidden">
                {copied ? 'Đã copy!' : 'Copy danh sách đổi size'}
              </span>
              <span className="md:hidden">{copied ? 'Đã copy' : 'Copy DS'}</span>
            </Button>
          </div>
        </div>
      </div>

      {hasRequests && expanded && (
        <ul id={listId} className="divide-y border-t md:max-h-72 md:overflow-y-auto">
          {byStudent.map(({ student, items }) => {
            const deleteButton = (className: string) => (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Xoá yêu cầu của ${student.name}`}
                title={
                  items.length > 1
                    ? `Xoá cả ${items.length} yêu cầu của học sinh này`
                    : 'Xoá yêu cầu của học sinh này'
                }
                onClick={() => setConfirmTarget(student)}
                className={cn(
                  'h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive',
                  className,
                )}
              >
                <Trash2 />
              </Button>
            );
            return (
              <li key={student._id} className="px-3.5 py-2.5 text-sm md:flex md:gap-3 md:px-5">
                <div className="flex items-center gap-2 md:w-56 md:shrink-0 md:items-start">
                  <span className="min-w-0 flex-1 truncate font-semibold text-foreground md:py-0.5">
                    {student.name}
                  </span>
                  {deleteButton('-my-1 -mr-2 md:hidden')}
                </div>
                <ul className="mt-1.5 space-y-2 md:mt-0 md:min-w-0 md:flex-1 md:space-y-1.5">
                  {items.map((r) => (
                    <li key={r._id} className="flex items-start gap-2">
                      <div className="min-w-0 flex-1 md:py-0.5">
                        <p className="text-foreground">{r.costume.name}</p>
                        {r.note && (
                          <p className="text-[13px] leading-snug text-muted-foreground">{r.note}</p>
                        )}
                      </div>
                      <span className="mt-px inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[13px] font-semibold tabular">
                        <span className="text-muted-foreground">{r.currentSize}</span>
                        <ArrowRight className="h-3 w-3 text-muted-foreground" />
                        <span className="text-foreground">{r.newSize}</span>
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Sửa yêu cầu ${r.costume.name} của ${student.name}`}
                        title="Sửa size / ghi chú"
                        onClick={() => setEditing(r)}
                        className="-my-1 -mr-2 h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground md:mr-0"
                      >
                        <Pencil />
                      </Button>
                    </li>
                  ))}
                </ul>
                {deleteButton('-my-1 -mr-2 hidden md:inline-flex')}
              </li>
            );
          })}
        </ul>
      )}
      {hasRequests && expanded && (
        <div className="flex justify-end border-t px-3.5 py-1.5 md:px-5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmTarget('all')}
            className="-mr-2.5 text-muted-foreground hover:text-destructive"
          >
            <Trash2 />
            Xoá tất cả
          </Button>
        </div>
      )}

      <SizeChangeEditDialog
        customerId={customerId}
        request={editing}
        onOpenChange={(o) => !o && setEditing(null)}
        onSaved={(u) => setRequests((prev) => prev.map((r) => (r._id === u._id ? u : r)))}
      />
      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(o) => !o && !deleting && setConfirmTarget(null)}
        title={confirmTarget === 'all' ? 'Xoá tất cả yêu cầu đổi size?' : 'Xoá yêu cầu đổi size?'}
        message={
          confirmTarget === 'all'
            ? `Xoá ${confirmCount} yêu cầu của cả lớp. Không hoàn tác được.`
            : `Xoá ${confirmCount} yêu cầu của ${confirmTarget?.name ?? ''}. Học sinh có thể gửi lại qua link nếu link còn mở.`
        }
        confirmLabel={deleting ? 'Đang xoá…' : 'Xoá'}
        onConfirm={handleDelete}
      />
    </section>
  );
};

export default SizeChangePanel;
