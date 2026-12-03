import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { ArrowRight, ClipboardCheck, Copy, Lock, RefreshCw, Shirt } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { sizeChangeService, type SizeChangeRequest } from '../../services/sizeChangeService';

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

  const handleCopy = () => {
    const lines = requests.map(
      (r) => `${r.student.name} - ${r.costume.name} - ${r.currentSize} - ${r.newSize}`,
    );
    const text = `Đổi size lớp ${classLine} (${requests.length} bộ):\n${lines.join('\n')}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <section className="mb-6 rounded-lg border bg-card max-md:mb-3.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-b p-3.5 md:px-5">
        <div className="flex items-center gap-2">
          <Shirt className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-display text-lg font-bold text-foreground max-md:text-base">
            Yêu cầu đổi size
          </h3>
          {!loading && !error && (
            <Badge variant={requests.length > 0 ? 'warning' : 'neutral'} className="tabular">
              {requests.length}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 sm:ml-auto max-md:w-full max-md:flex-col max-md:items-stretch">
          <button
            type="button"
            role="switch"
            aria-checked={!locked}
            disabled={savingLock || loading || error}
            onClick={toggleLock}
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-md px-2.5 text-sm text-muted-foreground hover:bg-muted disabled:opacity-50 max-md:justify-between max-md:bg-muted"
          >
            <span className="inline-flex items-center gap-1.5">
              {locked && <Lock className="h-3.5 w-3.5" />}
              {locked ? 'Đã khoá link' : 'Đang nhận yêu cầu'}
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
          <Button variant="outline" size="sm" onClick={handleCopy} disabled={requests.length === 0}>
            {copied ? <ClipboardCheck className="text-emerald-500" /> : <Copy />}
            {copied ? 'Đã copy!' : 'Copy danh sách đổi size'}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2 p-3.5 md:px-5">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 p-3.5 text-sm md:px-5">
          <span className="text-destructive">Không tải được yêu cầu đổi size.</span>
          <Button variant="outline" size="sm" onClick={() => load()}>
            <RefreshCw />
            Thử lại
          </Button>
        </div>
      ) : requests.length === 0 ? (
        <p className="p-3.5 text-sm text-muted-foreground md:px-5">
          Chưa có học sinh nào gửi yêu cầu. Gửi lớp “Copy link đổi size” sau khi các em thử đồ.
        </p>
      ) : (
        <ul className="divide-y">
          {requests.map((r) => (
            <li
              key={r._id}
              className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3.5 py-2.5 text-sm md:px-5"
            >
              <span className="min-w-0 font-semibold text-foreground md:w-56 md:truncate">
                {r.student.name}
              </span>
              <span className="min-w-0 flex-1 text-muted-foreground max-md:basis-full max-md:order-last">
                {r.costume.name}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold tabular max-md:ml-auto">
                <span className="text-muted-foreground">{r.currentSize}</span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-foreground">{r.newSize}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default SizeChangePanel;
