import { Camera } from 'lucide-react';
import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { EquipmentStatus } from '@/types';
import { EQUIPMENT_STATUS_LABEL, EQUIPMENT_STATUS_VARIANT } from './constants';

export const EquipmentStatusBadge = ({
  status,
  className,
}: {
  status: EquipmentStatus;
  className?: string;
}) => (
  <Badge
    variant={EQUIPMENT_STATUS_VARIANT[status]}
    dot
    className={cn(status === 'retired' && 'line-through decoration-1', className)}
  >
    {EQUIPMENT_STATUS_LABEL[status]}
  </Badge>
);

/** Ảnh nhỏ của thiết bị; chưa có ảnh thì hiện ô xám có icon máy ảnh. */
export const EquipmentThumb = ({
  src,
  name,
  className,
}: {
  src?: string | null;
  name: string;
  className?: string;
}) =>
  src ? (
    <img
      src={src}
      alt={name}
      loading="lazy"
      className={cn('h-10 w-10 shrink-0 rounded-md border bg-muted object-cover', className)}
    />
  ) : (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border bg-muted text-foreground/50',
        className,
      )}
    >
      <Camera className="h-4 w-4" />
    </span>
  );
