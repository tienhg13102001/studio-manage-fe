import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { DialogOverlay, DialogPortal } from '@/components/ui/dialog';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export interface ComboboxOption {
  value: string;
  label: string;
  meta?: string;
  /** Nhãn nhỏ màu xanh trước `meta`, vd. "Đã chụp". */
  tag?: string;
}

const OptionTag = ({ children }: { children: string }) => (
  <span className="ml-2 shrink-0 rounded-full bg-emerald-600/[0.12] px-1.5 py-px text-xs font-semibold text-emerald-800 dark:text-emerald-300">
    {children}
  </span>
);

interface ComboboxProps {
  options: ComboboxOption[];
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
  /** Mobile: ô đã chọn chỉ hiện `label` (ẩn tag/meta) khi trang đã hiện thông tin đó ở chỗ khác. */
  compactOnMobile?: boolean;
}

/**
 * Mobile: vùng nhìn thấy khi bàn phím bật (visualViewport) — để khung chọn ghim trên cùng
 * và co theo phần màn hình còn lại, không bị bàn phím che.
 */
const useVisibleViewport = (active: boolean) => {
  const [box, setBox] = React.useState<{ top: number; height: number } | null>(null);
  React.useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => setBox({ top: vv.offsetTop, height: vv.height });
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [active]);
  return box;
};

export const Combobox = ({
  options,
  value,
  onChange,
  placeholder = 'Chọn...',
  searchPlaceholder = 'Tìm kiếm...',
  emptyText = 'Không có kết quả.',
  disabled,
  className,
  compactOnMobile,
}: ComboboxProps) => {
  const [open, setOpen] = React.useState(false);
  const selected = options.find((o) => o.value === value);
  const mobile = useMediaQuery('(max-width: 639px)');
  const viewport = useVisibleViewport(mobile && open);

  const trigger = (
    <Button
      type="button"
      variant="outline"
      role="combobox"
      aria-expanded={open}
      disabled={disabled}
      className={cn('w-full justify-between font-normal', className)}
    >
      <span
        className={cn('min-w-0 flex-1 truncate text-left', !selected && 'text-muted-foreground')}
      >
        {selected?.label ?? placeholder}
      </span>
      {selected?.tag && (
        <span className={cn('contents', compactOnMobile && 'max-sm:hidden')}>
          <OptionTag>{selected.tag}</OptionTag>
        </span>
      )}
      {selected?.meta && (
        <span
          className={cn(
            'ml-2 shrink-0 text-xs font-normal tabular text-muted-foreground',
            compactOnMobile && 'max-sm:hidden',
          )}
        >
          {selected.meta}
        </span>
      )}
      <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
    </Button>
  );

  const command = (
    <Command className={cn(mobile && 'min-h-0 flex-1')}>
      <CommandInput placeholder={searchPlaceholder} className={cn(mobile && 'h-12 text-base')} />
      <CommandList className={cn(mobile && 'max-h-none flex-1 overscroll-contain')}>
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandGroup>
          {options.map((opt) => (
            <CommandItem
              key={opt.value}
              className={cn(mobile && 'py-2.5')}
              value={[opt.label, opt.tag, opt.meta].filter(Boolean).join(' ')}
              onSelect={() => {
                onChange?.(opt.value);
                setOpen(false);
              }}
            >
              <Check
                className={cn(
                  'h-4 w-4 shrink-0',
                  value === opt.value ? 'opacity-100' : 'opacity-0',
                )}
              />
              <span className="min-w-0 flex-1 truncate">{opt.label}</span>
              {opt.tag && <OptionTag>{opt.tag}</OptionTag>}
              {opt.meta && (
                <span className="ml-2 shrink-0 text-xs tabular text-muted-foreground">
                  {opt.meta}
                </span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </Command>
  );

  // Mobile: popover dưới ô chọn bị bàn phím đẩy lên che mất ô tìm kiếm → mở khung
  // ghim đầu màn hình, ô tìm kiếm trên cùng, danh sách co theo phần không bị bàn phím che.
  if (mobile) {
    return (
      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        <DialogPrimitive.Trigger asChild>{trigger}</DialogPrimitive.Trigger>
        <DialogPortal>
          <DialogOverlay />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            className="fixed inset-x-2 top-2 z-50 flex max-h-[70dvh] flex-col overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-2"
            style={
              viewport
                ? { top: viewport.top + 8, maxHeight: Math.min(viewport.height - 16, 560) }
                : undefined
            }
          >
            <DialogPrimitive.Title className="sr-only">{placeholder}</DialogPrimitive.Title>
            {command}
          </DialogPrimitive.Content>
        </DialogPortal>
      </DialogPrimitive.Root>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        className="p-0"
        align="start"
        style={{ width: 'var(--radix-popover-trigger-width)' }}
      >
        {command}
      </PopoverContent>
    </Popover>
  );
};
