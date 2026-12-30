import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  headerClassName?: string;
  /** Dưới breakpoint `sm` hiển thị dạng bottom sheet (mặc định bật; `false` để giữ hộp giữa màn hình) */
  mobileSheet?: boolean;
  /** Tiêu đề riêng cho bottom sheet (mặc định dùng `title`) */
  mobileTitle?: ReactNode;
  /** Mô tả riêng cho bottom sheet (mặc định dùng `description`; `null` để ẩn) */
  mobileDescription?: ReactNode;
  /** Icon trong tile 36px (amber) ở header desktop — bật layout header/body/footer theo design (opt-in) */
  icon?: ReactNode;
  /** Nội dung footer: desktop = dải nền muted + viền trên; mobile sheet = hàng nút full-width chia đều */
  footer?: ReactNode;
  /** Class bổ sung cho dải footer (vd. `max-md:hidden` khi mobile có thanh nút riêng) */
  footerClassName?: string;
  onEscapeKeyDown?: (event: KeyboardEvent) => void;
  /** id của ô nhận focus khi mở (mặc định Radix focus nút đóng) */
  initialFocus?: string;
}

const sizeClass: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-2xl',
  lg: 'sm:max-w-4xl',
  xl: 'sm:max-w-5xl',
};

/** Bottom sheet < sm (dùng chung cho dialog tự dựng): ghim đáy, full width, bo góc trên 24px, trượt lên từ dưới */
export const modalSheetClass =
  'max-sm:inset-x-0 max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:max-h-[calc(100dvh-env(safe-area-inset-top)-12px)] max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:border-0 max-sm:data-[state=closed]:slide-out-to-left-0 max-sm:data-[state=open]:slide-in-from-left-0 max-sm:data-[state=closed]:slide-out-to-bottom-full max-sm:data-[state=open]:slide-in-from-bottom-full max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:zoom-in-100';

/**
 * Dialog dùng chung của app — 1 khung cho mọi màn:
 * header cố định · body tự cuộn khi dài · footer (nút) ghim đáy.
 * Dưới `sm` là bottom sheet, footer chừa vùng an toàn (thanh Safari / home indicator).
 * Nút submit đặt trong `footer` thì gắn `form="<id form>"` để vẫn submit form trong body.
 */
export const Modal = ({
  open,
  onOpenChange,
  title,
  description,
  size = 'md',
  children,
  className,
  contentClassName,
  headerClassName,
  mobileSheet = true,
  mobileTitle,
  mobileDescription,
  icon,
  footer,
  footerClassName,
  onEscapeKeyDown,
  initialFocus,
}: ModalProps) => {
  const sheetTitle = mobileTitle ?? title;
  const sheetDescription = mobileDescription !== undefined ? mobileDescription : description;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onEscapeKeyDown={onEscapeKeyDown}
        onOpenAutoFocus={
          initialFocus
            ? (e) => {
                const el = document.getElementById(initialFocus);
                if (el) {
                  e.preventDefault();
                  el.focus();
                }
              }
            : undefined
        }
        aria-describedby={undefined}
        className={cn(
          sizeClass[size],
          'flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:rounded-lg [&>button:last-child]:hidden',
          mobileSheet && modalSheetClass,
          contentClassName,
        )}
      >
        {mobileSheet && (
          <div
            aria-hidden
            className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-sm bg-border sm:hidden"
          />
        )}
        <div
          className={cn(
            'flex min-w-0 shrink-0 items-center gap-3 border-b px-[22px] py-[18px]',
            mobileSheet && 'max-sm:gap-2.5 max-sm:px-4 max-sm:pb-3 max-sm:pt-2.5',
            headerClassName,
          )}
        >
          {icon && (
            <span
              className={cn(
                'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground [&_svg]:h-[18px] [&_svg]:w-[18px]',
                mobileSheet && 'max-sm:hidden',
              )}
            >
              {icon}
            </span>
          )}
          <DialogHeader className="min-w-0 flex-1 space-y-0.5 text-left">
            <DialogTitle className="text-[17px] leading-[22px] tracking-normal">
              {mobileSheet ? (
                <>
                  <span className="sm:hidden">{sheetTitle}</span>
                  <span className="hidden sm:inline">{title}</span>
                </>
              ) : (
                title
              )}
            </DialogTitle>
            {mobileSheet && sheetDescription && (
              <p className="text-xs leading-[15px] text-[var(--text-faint)] sm:hidden">
                {sheetDescription}
              </p>
            )}
            {description && (
              <p
                className={cn(
                  'text-xs leading-[15px] text-[var(--text-faint)]',
                  mobileSheet && 'hidden sm:block',
                )}
              >
                {description}
              </p>
            )}
          </DialogHeader>
          <DialogClose className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-faint)] transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:h-9 max-sm:w-9">
            <X className="h-[18px] w-[18px]" />
            <span className="sr-only">Đóng</span>
          </DialogClose>
        </div>
        <div
          className={cn(
            'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-[22px] py-[18px]',
            mobileSheet && 'max-sm:px-4 max-sm:py-4',
            // Không có footer: body là phần cuối → chừa vùng an toàn đáy
            mobileSheet && !footer && 'max-sm:pb-[max(20px,env(safe-area-inset-bottom))]',
            className,
          )}
        >
          {children}
        </div>
        {footer && (
          <div
            className={cn(
              'flex shrink-0 items-center justify-end gap-2.5 border-t bg-muted/40 px-[22px] py-3.5',
              mobileSheet &&
                'max-sm:grid max-sm:auto-cols-fr max-sm:grid-flow-col max-sm:bg-card max-sm:px-4 max-sm:pb-[max(14px,env(safe-area-inset-bottom))] max-sm:pt-3 max-sm:[&>*]:h-11 max-sm:[&>*]:w-full',
              footerClassName,
            )}
          >
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
