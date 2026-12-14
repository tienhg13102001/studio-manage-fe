import { useEffect, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button, Modal, Skeleton } from '@/components/ui';
import ShootDayClassPicker from './ShootDayClassPicker';
import { fetchShootClasses, type ShootClass } from './shootDays';

interface FeedbackLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const origin = () => window.location.origin;

/** Tạo link gửi phản hồi: chọn ngày chụp + lớp → link riêng của lớp (kèm ngày), hoặc link chung. */
const FeedbackLinkDialog = ({ open, onOpenChange }: FeedbackLinkDialogProps) => {
  const [classes, setClasses] = useState<ShootClass[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [day, setDay] = useState<string>();
  const [customer, setCustomer] = useState('');
  const [copied, setCopied] = useState<'class' | 'general' | null>(null);

  useEffect(() => {
    if (!open || classes) return;
    let cancelled = false;
    setLoadError(false);
    fetchShootClasses()
      .then((data) => !cancelled && setClasses(data))
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [open, classes]);

  const classLink = customer ? `${origin()}/feedback/${customer}${day ? `?date=${day}` : ''}` : '';

  const copy = async (kind: 'class' | 'general') => {
    try {
      await navigator.clipboard.writeText(kind === 'class' ? classLink : `${origin()}/feedback`);
      setCopied(kind);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error('Không thể sao chép.');
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Link gửi phản hồi"
      description="Chọn ngày chụp và lớp để tạo link riêng — người gửi không cần chọn lại lớp."
      icon={<Link2 className="h-4 w-4" />}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={() => copy('general')}>
            {copied === 'general' ? <Check /> : <Link2 />}
            {copied === 'general' ? 'Đã sao chép' : 'Link chung'}
          </Button>
          <Button disabled={!classLink} onClick={() => copy('class')}>
            {copied === 'class' ? <Check /> : <Link2 />}
            {copied === 'class' ? 'Đã sao chép' : 'Sao chép link lớp'}
          </Button>
        </>
      }
    >
      {loadError ? (
        <p className="text-sm text-destructive">Không tải được danh sách lớp.</p>
      ) : !classes ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        <>
          <ShootDayClassPicker
            classes={classes}
            day={day}
            customer={customer}
            onChange={(next) => {
              setDay(next.day);
              setCustomer(next.customer);
            }}
          />
          {classLink && (
            <p className="mt-4 break-all rounded-md bg-muted px-3 py-2 font-mono text-xs text-muted-foreground">
              {classLink}
            </p>
          )}
        </>
      )}
    </Modal>
  );
};

export default FeedbackLinkDialog;
