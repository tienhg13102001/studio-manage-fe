import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Calendar, Combobox } from '@/components/ui';
import { classLabel, dayKey, parseDayKey, type ShootClass } from './shootDays';

/** Default calendar month: latest shoot day up to today, else the nearest upcoming one. */
const pickDefaultMonth = (days: Date[]) => {
  const today = new Date();
  const past = days.filter((d) => d <= today);
  return past.length ? past[past.length - 1] : (days[0] ?? today);
};

const linkCls =
  'mt-3 text-xs font-semibold text-primary-700 underline-offset-2 hover:underline dark:text-primary';

interface ShootDayClassPickerProps {
  classes: ShootClass[];
  day?: string;
  customer: string;
  /** Selected shoot day (YYYY-MM-DD) and class; day is undefined in "all classes" mode. */
  onChange: (next: { day?: string; customer: string }) => void;
}

/**
 * Chọn ngày chụp trước (chỉ bấm được ngày có lịch), rồi chọn lớp chụp ngày đó.
 * "Không nhớ ngày chụp?" chuyển sang chọn trong tất cả lớp.
 */
const ShootDayClassPicker = ({ classes, day, customer, onChange }: ShootDayClassPickerProps) => {
  const [showAll, setShowAll] = useState(false);
  const [month, setMonth] = useState<Date>();

  const classesByDay = useMemo(() => {
    const map = new Map<string, ShootClass[]>();
    for (const c of classes) {
      const keys = new Set((c.shootDates ?? []).map((iso) => dayKey(new Date(iso))));
      for (const k of keys) map.set(k, [...(map.get(k) ?? []), c]);
    }
    return map;
  }, [classes]);

  const scheduledDays = useMemo(
    () => [...classesByDay.keys()].sort().map(parseDayKey),
    [classesByDay],
  );

  if (showAll || scheduledDays.length === 0) {
    return (
      <>
        <label className="mb-2 block font-display text-[15px] font-bold">
          Lớp <span className="text-rose-500">*</span>
        </label>
        <Combobox
          options={classes.map((c) => ({ value: c._id, label: classLabel(c) }))}
          value={customer}
          onChange={(v) => onChange({ customer: v })}
          placeholder="Chọn lớp…"
        />
        {scheduledDays.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setShowAll(false);
              onChange({ customer: '' });
            }}
            className={linkCls}
          >
            Chọn theo ngày chụp
          </button>
        )}
      </>
    );
  }

  const dayClasses = day ? (classesByDay.get(day) ?? []) : [];

  const selectDay = (d: Date | undefined) => {
    const key = d ? dayKey(d) : undefined;
    const list = key ? (classesByDay.get(key) ?? []) : [];
    // Ngày chỉ có 1 lớp → chọn luôn; lớp đang chọn không thuộc ngày mới → bỏ chọn
    const next =
      list.length === 1 ? list[0]._id : list.some((c) => c._id === customer) ? customer : '';
    onChange({ day: key, customer: next });
  };

  return (
    <>
      <p className="mb-2 font-display text-[15px] font-bold">
        Ngày chụp <span className="text-rose-500">*</span>
        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
          · ngày tô màu là ngày có lịch
        </span>
      </p>
      <div className="flex justify-center">
        <Calendar
          mode="single"
          locale={vi}
          selected={day ? parseDayKey(day) : undefined}
          onSelect={selectDay}
          month={month ?? (day ? parseDayKey(day) : pickDefaultMonth(scheduledDays))}
          onMonthChange={setMonth}
          startMonth={scheduledDays[0]}
          endMonth={scheduledDays[scheduledDays.length - 1]}
          disabled={(d) => !classesByDay.has(dayKey(d))}
          // Ngày đang chọn dùng style "selected" của Calendar, không tô nền "có lịch" đè lên
          modifiers={{ scheduled: scheduledDays.filter((d) => dayKey(d) !== day) }}
          modifiersClassNames={{
            selected:
              '[&>button]:bg-primary [&>button]:font-bold [&>button]:text-primary-foreground [&>button]:hover:bg-primary',
            scheduled:
              '[&>button]:bg-primary/15 [&>button]:font-semibold [&>button]:text-foreground',
          }}
          className="relative p-0"
          classNames={{
            nav: 'absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-between px-1',
          }}
        />
      </div>

      {day && (
        <div className="mt-4 border-t pt-4">
          <label className="mb-2 block font-display text-[15px] font-bold">
            Lớp <span className="text-rose-500">*</span>
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              · {dayClasses.length} lớp chụp ngày {format(parseDayKey(day), 'dd/MM/yyyy')}
            </span>
          </label>
          <Combobox
            options={dayClasses.map((c) => ({ value: c._id, label: classLabel(c) }))}
            value={customer}
            onChange={(v) => onChange({ day, customer: v })}
            placeholder="Chọn lớp…"
          />
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          setShowAll(true);
          onChange({ customer });
        }}
        className={linkCls}
      >
        Không nhớ ngày chụp? Chọn trong tất cả lớp
      </button>
    </>
  );
};

export default ShootDayClassPicker;
