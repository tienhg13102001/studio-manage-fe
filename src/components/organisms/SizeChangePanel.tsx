import { useState } from 'react';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  ClipboardCheck,
  Copy,
  Link2,
  Lock,
  Pencil,
  RefreshCw,
  Shirt,
  Trash2,
} from 'lucide-react';
import { Button, RowActions } from '@/components/ui';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { sizeChangeService, type SizeChangeRequest } from '../../services/sizeChangeService';
import type { SizeChangesState } from '../../hooks/useSizeChanges';
import SizeChangeEditDialog from './SizeChangeEditDialog';

interface SizeChangePanelProps {
  customerId: string;
  /** "12 Lý · THPT Chuyên Hà Giang" — dòng đầu của text gửi bên đồ. */
  classLine: string;
  /** Dữ liệu từ `useSizeChanges` (trang cha dùng chung cho nhãn trên danh sách học sinh). */
  state: SizeChangesState;
}

const getApiErrorMessage = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message ?? fallback;

/**
 * Tab "Đổi size": yêu cầu học sinh gửi qua link `/doi-size/:customer` sau buổi thử đồ.
 * Gửi lớp = link đổi size; gửi bên đồ = danh sách đổi size. Khoá link khi đã chốt.
 */
const SizeChangePanel = ({ customerId, classLine, state }: SizeChangePanelProps) => {
  const { requests, setRequests, locked, setLocked, loading, error, load, byStudent } = state;
  const [savingLock, setSavingLock] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  /** Đang hỏi xoá: 1 học sinh, hoặc `'all'` = cả lớp */
  const [confirmTarget, setConfirmTarget] = useState<SizeChangeRequest['student'] | 'all' | null>(
    null,
  );
  /** Đang hỏi xoá 1 món của 1 học sinh */
  const [confirmOne, setConfirmOne] = useState<SizeChangeRequest | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState<SizeChangeRequest | null>(null);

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

  const handleDeleteOne = async () => {
    if (!confirmOne) return;
    setDeleting(true);
    try {
      await sizeChangeService.removeOne(customerId, confirmOne._id);
      setRequests((prev) => prev.filter((r) => r._id !== confirmOne._id));
      toast.success(`Đã xoá ${confirmOne.costume.name} của ${confirmOne.student.name}`);
      setConfirmOne(null);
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
        `${r.student.name} - ${r.costume.name} - ${r.currentSize} -> ${r.newSize}${r.note ? ` (${r.note})` : ''}`,
    );
    const text = `Đổi size lớp ${classLine} (${requests.length} bộ):\n${lines.join('\n')}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const groups = [...byStudent.values()];
  const hasRequests = !loading && !error && requests.length > 0;

  return (
    <section aria-labelledby="size-change-title" className="space-y-3">
      <h2 id="size-change-title" className="sr-only">
        Yêu cầu đổi size
      </h2>

      {/* Link: gửi lớp / gửi bên đồ / khoá */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-lg border bg-card p-3.5 md:flex-nowrap md:px-5">
        <button
          type="button"
          role="switch"
          aria-checked={!locked}
          disabled={savingLock || loading || error}
          onClick={toggleLock}
          className="flex min-w-0 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 max-md:w-full max-md:bg-muted max-md:px-3 max-md:py-2 md:mr-auto"
        >
          <span
            aria-hidden
            className={cn(
              'relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors',
              locked ? 'bg-muted-foreground/30' : 'bg-emerald-600',
            )}
          >
            <span
              className={cn(
                'absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all',
                locked ? 'left-0.5' : 'left-[18px]',
              )}
            />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              {locked && <Lock className="h-3.5 w-3.5" />}
              {locked ? 'Đã khoá link đổi size' : 'Đang nhận yêu cầu đổi size'}
            </span>
            <span className="block text-xs text-muted-foreground">
              {locked
                ? 'Học sinh không gửi thêm được. Bật lại nếu cần sửa.'
                : 'Học sinh gửi qua link. Khoá khi đã chốt với bên đồ.'}
            </span>
          </span>
        </button>
        <div className="grid w-full grid-cols-2 gap-2 md:flex md:w-auto md:shrink-0">
          <Button
            variant="outline"
            onClick={handleCopyLink}
            title={`Gửi cho lớp: ${linkUrl}`}
            aria-label="Copy link đổi size gửi cho lớp"
            className="max-md:h-10 max-md:px-2"
          >
            {copiedLink ? <ClipboardCheck className="text-emerald-600" /> : <Link2 />}
            {copiedLink ? 'Đã copy link' : 'Copy link đổi size'}
          </Button>
          <Button
            variant="outline"
            onClick={handleCopy}
            disabled={!hasRequests}
            title="Gửi bên đồ: danh sách học sinh, món, size cũ → size mới"
            aria-label="Copy danh sách đổi size gửi bên đồ"
            className="max-md:h-10 max-md:px-2"
          >
            {copied ? <ClipboardCheck className="text-emerald-600" /> : <Copy />}
            {copied ? (
              'Đã copy'
            ) : (
              <>
                <span className="md:hidden">Copy danh sách</span>
                <span className="max-md:hidden">Copy danh sách đổi size</span>
              </>
            )}
          </Button>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {copiedLink ? 'Đã copy link đổi size' : copied ? 'Đã copy danh sách đổi size' : ''}
      </p>

      {/* Danh sách yêu cầu */}
      <div className="rounded-lg border bg-card">
        <div className="flex min-h-11 items-center gap-2 border-b px-3.5 py-2 md:px-5">
          <Shirt className="h-4 w-4 shrink-0 text-muted-foreground" />
          {loading ? (
            <Skeleton className="h-4 w-40" />
          ) : error ? (
            <span className="inline-flex items-center gap-2 text-sm text-destructive">
              Không tải được yêu cầu đổi size
              <Button variant="link" size="sm" className="h-auto px-0" onClick={() => load()}>
                <RefreshCw />
                Thử lại
              </Button>
            </span>
          ) : (
            <span className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground tabular">{groups.length}</span> học
              sinh · <span className="tabular">{requests.length}</span> món cần đổi
            </span>
          )}
          {hasRequests && (
            <RowActions
              subject="yêu cầu đổi size của cả lớp"
              className="-mr-2 ml-auto"
              actions={[
                {
                  label: 'Xoá tất cả yêu cầu',
                  icon: <Trash2 className="h-4 w-4" />,
                  onSelect: () => setConfirmTarget('all'),
                  destructive: true,
                },
              ]}
            />
          )}
        </div>

        {loading ? (
          <div className="space-y-3 p-3.5 md:px-5">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !error && requests.length === 0 ? (
          <div className="px-4 py-10 text-center">
            <p className="text-sm font-medium text-foreground">Chưa có học sinh nào gửi</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Sau buổi thử đồ, copy link đổi size gửi cho lớp.
            </p>
          </div>
        ) : (
          hasRequests && (
            <ul className="divide-y">
              {groups.map(({ student, items }) => (
                <li key={student._id} className="px-3.5 py-2.5 text-sm md:flex md:gap-3 md:px-5">
                  <div className="flex items-center gap-2 md:w-56 md:shrink-0 md:items-start">
                    <span className="min-w-0 flex-1 truncate font-semibold text-foreground md:py-2">
                      {student.name}
                    </span>
                    <RowActions
                      subject={`yêu cầu đổi size của ${student.name}`}
                      className={cn('-my-1 -mr-2 md:hidden', items.length < 2 && 'invisible')}
                      actions={[
                        {
                          label: `Xoá cả ${items.length} món của ${student.name}`,
                          icon: <Trash2 className="h-4 w-4" />,
                          onSelect: () => setConfirmTarget(student),
                          destructive: true,
                        },
                      ]}
                    />
                  </div>
                  <ul className="mt-1 space-y-1 md:mt-0 md:min-w-0 md:flex-1">
                    {items.map((r) => (
                      <li key={r._id} className="flex items-center gap-2">
                        <div className="min-w-0 flex-1 py-1">
                          <p className="text-foreground">{r.costume.name}</p>
                          {r.note && (
                            <p className="text-[13px] leading-snug text-muted-foreground">
                              {r.note}
                            </p>
                          )}
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-[13px] font-semibold tabular">
                          <span className="text-muted-foreground">{r.currentSize}</span>
                          <ArrowRight
                            className="h-3 w-3 text-muted-foreground"
                            aria-label="đổi sang"
                          />
                          <span className="text-foreground">{r.newSize}</span>
                        </span>
                        <RowActions
                          subject={`${r.costume.name} của ${student.name}`}
                          className="-mr-2 md:mr-0"
                          primary={{
                            label: 'Sửa',
                            icon: <Pencil className="h-4 w-4" />,
                            onSelect: () => setEditing(r),
                          }}
                          actions={[
                            {
                              label: `Xoá ${r.costume.name}`,
                              icon: <Trash2 className="h-4 w-4" />,
                              onSelect: () => setConfirmOne(r),
                              destructive: true,
                            },
                          ]}
                        />
                      </li>
                    ))}
                  </ul>
                  <RowActions
                    subject={`yêu cầu đổi size của ${student.name}`}
                    className={cn(
                      '-mr-2 hidden self-start md:flex',
                      items.length < 2 && 'md:invisible',
                    )}
                    actions={[
                      {
                        label: `Xoá cả ${items.length} món của ${student.name}`,
                        icon: <Trash2 className="h-4 w-4" />,
                        onSelect: () => setConfirmTarget(student),
                        destructive: true,
                      },
                    ]}
                  />
                </li>
              ))}
            </ul>
          )
        )}
      </div>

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
      <ConfirmDialog
        open={!!confirmOne}
        onOpenChange={(o) => !o && !deleting && setConfirmOne(null)}
        title="Xoá món đổi size?"
        message={
          confirmOne
            ? `Xoá ${confirmOne.costume.name} (${confirmOne.currentSize} → ${confirmOne.newSize}) của ${confirmOne.student.name}. Các món khác giữ nguyên.`
            : ''
        }
        confirmLabel={deleting ? 'Đang xoá…' : 'Xoá'}
        onConfirm={handleDeleteOne}
      />
    </section>
  );
};

export default SizeChangePanel;
