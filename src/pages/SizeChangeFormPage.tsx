import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Check, Lock, Send, Shirt, Users } from 'lucide-react';
import Logo from '../components/atoms/Logo';
import {
  sizeChangeService,
  type PublicSizeChangeData,
  type SizeChangeItem,
} from '../services/sizeChangeService';
import { getSchoolName } from '../types';
import { Button, Combobox, Input, Label, PageLoader } from '@/components/ui';
import { cn } from '@/lib/utils';

type Draft = Record<
  string,
  { checked: boolean; currentSize: string; newSize: string; note: string }
>;

interface Summary {
  name: string;
  items: { costume: string; currentSize: string; newSize: string; note?: string }[];
}

const SIZE_MAX_LENGTH = 20;
const NOTE_MAX_LENGTH = 200;

const getApiStatus = (err: unknown) =>
  (err as { response?: { status?: number } })?.response?.status;

const PageShell = ({ children, sheet }: { children: React.ReactNode; sheet?: boolean }) => (
  <div className="min-h-screen bg-[#FBFAF7] dark:bg-background">
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col">
      <div className="flex items-center gap-2.5 px-5 pb-3 pt-5">
        <Logo size={32} />
        <span className="font-display text-[15px] font-bold">Yume Studio</span>
      </div>
      {sheet ? (
        children
      ) : (
        <div className="flex flex-1 flex-col justify-center px-5 pb-20">{children}</div>
      )}
    </div>
  </div>
);

const inputCls = 'h-[46px] rounded-xl bg-card px-3.5 uppercase placeholder:normal-case';

/** Link đổi size gửi lớp sau khi thử đồ: học sinh chọn tên → món cần đổi → size hiện tại / size đổi. */
const SizeChangeFormPage = () => {
  const { customer } = useParams<{ customer: string }>();
  const [data, setData] = useState<PublicSizeChangeData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    if (!customer) return;
    sizeChangeService
      .getPublic(customer)
      .then(setData)
      .catch(() => setLoadError(true));
  }, [customer]);

  const classLine = data
    ? [data.customer.className, getSchoolName(data.customer)].filter(Boolean).join(' · ')
    : '';

  useEffect(() => {
    if (classLine) document.title = `Đổi size trang phục — ${classLine} | Yume Studio`;
  }, [classLine]);

  const student = data?.students.find((s) => s._id === studentId);
  const existing = useMemo(
    () => (data?.requests ?? []).filter((r) => r.student === studentId),
    [data, studentId],
  );

  // Chọn học sinh → nạp lại yêu cầu đã gửi để sửa/huỷ
  useEffect(() => {
    if (!student) {
      setDraft({});
      return;
    }
    const next: Draft = {};
    student.costumes.forEach((c) => {
      const r = existing.find((e) => e.costume === c._id);
      next[c._id] = {
        checked: !!r,
        currentSize: r?.currentSize ?? '',
        newSize: r?.newSize ?? '',
        note: r?.note ?? '',
      };
    });
    setDraft(next);
    setShowErrors(false);
    setSubmitError(false);
  }, [student, existing]);

  const patch = (costume: string, p: Partial<Draft[string]>) =>
    setDraft((d) => ({ ...d, [costume]: { ...d[costume], ...p } }));

  const checkedIds = Object.keys(draft).filter((id) => draft[id].checked);
  const missing = (id: string) => ({
    current: !draft[id].currentSize.trim(),
    next: !draft[id].newSize.trim(),
  });
  const isCancel = checkedIds.length === 0 && existing.length > 0;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customer || !student) return;
    if (checkedIds.some((id) => missing(id).current || missing(id).next)) {
      setShowErrors(true);
      return;
    }
    const items: SizeChangeItem[] = checkedIds.map((id) => ({
      costume: id,
      currentSize: draft[id].currentSize.trim().toUpperCase(),
      newSize: draft[id].newSize.trim().toUpperCase(),
      note: draft[id].note.trim(),
    }));
    setSubmitting(true);
    setSubmitError(false);
    try {
      await sizeChangeService.savePublic(customer, student._id, items);
      setData(
        (d) =>
          d && {
            ...d,
            requests: [
              ...d.requests.filter((r) => r.student !== student._id),
              ...items.map((it) => ({ ...it, student: student._id })),
            ],
          },
      );
      setSummary({
        name: student.name,
        items: items.map((it) => ({
          ...it,
          costume: student.costumes.find((c) => c._id === it.costume)?.name ?? '',
        })),
      });
    } catch (err) {
      if (getApiStatus(err) === 403) setData((d) => d && { ...d, locked: true });
      else setSubmitError(true);
    } finally {
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <PageShell>
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15">
            <AlertCircle className="h-8 w-8 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="font-display text-xl font-bold">Không tìm thấy lớp học</p>
          <p className="mt-1.5 text-sm text-muted-foreground">Link có thể không còn hợp lệ</p>
        </div>
      </PageShell>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FBFAF7] dark:bg-background">
        <PageLoader />
      </div>
    );
  }

  if (data.locked) {
    return (
      <PageShell>
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="font-display text-xl font-bold">Đã chốt danh sách đổi size</p>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Lớp {classLine} không nhận thêm yêu cầu. Cần đổi gấp, bạn nhắn trực tiếp cho studio nhé.
          </p>
        </div>
      </PageShell>
    );
  }

  if (summary) {
    return (
      <PageShell>
        <div className="text-center">
          <div className="mx-auto mb-6 flex h-[88px] w-[88px] items-center justify-center rounded-full bg-emerald-500/15">
            <div className="flex h-[60px] w-[60px] items-center justify-center rounded-full bg-emerald-600 text-white">
              <Check className="h-7 w-7" strokeWidth={2.5} />
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold">
            {summary.items.length > 0 ? 'Đã ghi nhận!' : 'Đã huỷ yêu cầu'}
          </h2>
          <p className="mt-2 text-[15px] text-muted-foreground">
            {summary.items.length > 0
              ? 'Studio sẽ đổi size theo danh sách dưới đây.'
              : `${summary.name} không còn yêu cầu đổi size nào.`}
          </p>
        </div>
        {summary.items.length > 0 && (
          <div className="mt-6 rounded-2xl border bg-card p-4 text-sm">
            <p className="mb-2.5 font-semibold">{summary.name}</p>
            <div className="space-y-2">
              {summary.items.map((it) => (
                <div key={it.costume}>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-muted-foreground">{it.costume}</span>
                    <span className="inline-flex items-center gap-1.5 font-semibold tabular">
                      {it.currentSize}
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      {it.newSize}
                    </span>
                  </div>
                  {it.note && <p className="mt-0.5 text-xs text-muted-foreground">{it.note}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
        <Button
          variant="outline"
          className="mt-4 h-12 w-full rounded-xl font-semibold"
          onClick={() => {
            setSummary(null);
            setStudentId('');
          }}
        >
          <Users className="mr-2 h-4 w-4" />
          Gửi cho học sinh khác
        </Button>
        <button
          type="button"
          className="mt-3 w-full text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
          onClick={() => setSummary(null)}
        >
          Sửa lại yêu cầu của {summary.name}
        </button>
      </PageShell>
    );
  }

  return (
    <PageShell sheet>
      <div className="px-5 pb-6 pt-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary-700 dark:text-primary">
          Đổi size trang phục
        </p>
        <h1 className="mt-1.5 font-display text-[28px] font-bold leading-tight">
          {data.customer.className}
        </h1>
        {getSchoolName(data.customer) && (
          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4" />
            <span>{getSchoolName(data.customer)}</span>
          </p>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          Sau khi thử đồ, chọn tên bạn và những món cần đổi. Size xem trên nhãn của đồ.
        </p>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Gửi rồi vẫn sửa được: mở lại link này và chọn đúng tên của bạn.
        </p>
      </div>

      <form
        onSubmit={onSubmit}
        className="flex-1 space-y-5 rounded-t-[28px] border-t bg-card px-5 pb-10 pt-6 shadow-[0_-4px_24px_rgba(0,0,0,0.03)]"
      >
        <div className="space-y-1.5">
          <Label>
            Họ và tên <span className="text-destructive">*</span>
          </Label>
          <Combobox
            className="h-[46px] rounded-xl bg-card px-3.5"
            options={data.students.map((s) => ({ value: s._id, label: s.name }))}
            value={studentId}
            onChange={setStudentId}
            placeholder="Chọn tên của bạn"
            searchPlaceholder="Tìm tên…"
            emptyText="Không thấy tên — nhắn studio để được thêm"
          />
          {existing.length > 0 && (
            <p className="rounded-lg bg-amber-500/[0.12] px-3 py-2 text-[13px] text-amber-900 dark:text-amber-200">
              Bạn đã gửi {existing.length} món trước đó. Sửa size, bỏ tích hoặc tích thêm món rồi
              bấm <span className="font-semibold">Cập nhật</span>.
            </p>
          )}
        </div>

        {student && student.costumes.length === 0 && (
          <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
            Bạn chưa có trang phục nào trong danh sách. Nhắn studio để được hỗ trợ.
          </p>
        )}

        {student && student.costumes.length > 0 && (
          <div className="space-y-2.5">
            <Label>Món cần đổi size</Label>
            {student.costumes.map((c) => {
              const d = draft[c._id];
              if (!d) return null;
              const err = showErrors && d.checked ? missing(c._id) : null;
              return (
                <div
                  key={c._id}
                  className={cn(
                    'rounded-xl border bg-card transition-colors',
                    d.checked && 'border-primary',
                  )}
                >
                  <label className="flex min-h-[52px] cursor-pointer items-center gap-3 px-3.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring rounded-xl">
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={d.checked}
                      onChange={(e) => patch(c._id, { checked: e.target.checked })}
                    />
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border',
                        d.checked && 'border-primary bg-primary text-primary-foreground',
                      )}
                    >
                      {d.checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </span>
                    <Shirt className="h-4 w-4 text-muted-foreground" />
                    <span className="text-[15px] font-semibold">{c.name}</span>
                  </label>
                  {d.checked && (
                    <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-3.5 pb-3.5">
                      <div className="space-y-1">
                        <Input
                          aria-label={`Size hiện tại — ${c.name}`}
                          placeholder="VD: L"
                          maxLength={SIZE_MAX_LENGTH}
                          className={cn(inputCls, err?.current && 'border-destructive')}
                          value={d.currentSize}
                          onChange={(e) => patch(c._id, { currentSize: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">Hiện tại</p>
                      </div>
                      <ArrowRight className="mt-3.5 h-4 w-4 text-muted-foreground" />
                      <div className="space-y-1">
                        <Input
                          aria-label={`Size muốn đổi — ${c.name}`}
                          placeholder="VD: XL"
                          maxLength={SIZE_MAX_LENGTH}
                          className={cn(inputCls, err?.next && 'border-destructive')}
                          value={d.newSize}
                          onChange={(e) => patch(c._id, { newSize: e.target.value })}
                        />
                        <p className="text-xs text-muted-foreground">Muốn đổi</p>
                      </div>
                      {err && (err.current || err.next) && (
                        <p className="col-span-3 text-xs text-destructive">
                          Nhập đủ size hiện tại và size muốn đổi
                        </p>
                      )}
                      <Input
                        aria-label={`Ghi chú — ${c.name}`}
                        placeholder="Ghi chú (nếu có), VD: chỉ đổi chân váy"
                        maxLength={NOTE_MAX_LENGTH}
                        className="col-span-3 mt-1 h-[46px] rounded-xl bg-card px-3.5"
                        value={d.note}
                        onChange={(e) => patch(c._id, { note: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {submitError && (
          <p className="text-sm text-destructive">Có lỗi xảy ra, vui lòng thử lại.</p>
        )}

        <Button
          type="submit"
          variant={isCancel ? 'outline' : 'gradient'}
          disabled={submitting || !student || (checkedIds.length === 0 && !isCancel)}
          className={cn(
            'h-[50px] w-full rounded-xl text-[15px] font-semibold',
            !isCancel && 'shadow-[0_6px_16px_rgba(245,158,11,0.3)]',
          )}
        >
          <Send className="mr-2 h-4 w-4" />
          {submitting
            ? 'Đang gửi…'
            : isCancel
              ? 'Huỷ yêu cầu đổi size'
              : existing.length > 0
                ? 'Cập nhật yêu cầu đổi size'
                : 'Gửi yêu cầu đổi size'}
        </Button>
      </form>
    </PageShell>
  );
};

export default SizeChangeFormPage;
