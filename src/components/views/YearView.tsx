import { useMemo, useRef } from 'react';
import { addDays, addMonths, startOfDay, startOfYear } from 'date-fns';
import { useCalendarMap, useOccurrences } from '@/hooks/useCalendarData';
import { useFormat } from '@/hooks/useFormat';
import { usePeriodTransition } from '@/hooks/usePeriodTransition';
import { eventColor } from '@/lib/color';
import { shownTitle } from '@/lib/hidden';
import { useT } from '@/i18n';
import type { Occurrence } from '@/lib/ical/types';
import { useUi } from '@/store/ui';

export function YearView() {
  const fmt = useFormat();
  const t = useT();
  const date = useUi((s) => s.date);
  const goTo = useUi((s) => s.goTo);
  const openPopover = useUi((s) => s.openPopover);
  const year = startOfYear(date);
  const scroller = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLTableElement>(null);
  usePeriodTransition([grid], year.getTime(), 'fade');

  const range = useMemo(() => ({ start: year, end: addMonths(year, 12) }), [year.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const occurrences = useOccurrences(range);
  const calendars = useCalendarMap();
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => addMonths(year, i)), [year.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const days = Array.from({ length: 31 }, (_, i) => i + 1);

  // An occurrence is included in every day it overlaps (end is exclusive).
  const eventsByDay = useMemo(() => {
    const map = new Map<string, Occurrence[]>();
    for (const occurrence of occurrences) {
      let day = startOfDay(occurrence.start < year ? year : occurrence.start);
      const end = occurrence.end < range.end ? occurrence.end : range.end;
      let guard = 0;
      while (day < end && guard++ < 367) {
        const key = `${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`;
        const list = map.get(key) ?? [];
        list.push(occurrence);
        map.set(key, list);
        day = addDays(day, 1);
      }
    }
    return map;
  }, [occurrences, year, range.end]);

  const today = new Date();
  const openEvent = (event: Occurrence, element: HTMLButtonElement) => {
    const rect = element.getBoundingClientRect();
    openPopover({ occurrence: event, anchor: { x: rect.left, y: rect.top, width: rect.width, height: rect.height } });
  };

  return (
    <div ref={scroller} className="h-full overflow-auto pb-20">
      <table ref={grid} data-year-grid className="min-w-max table-fixed border-separate border-spacing-0 text-xs">
        <thead>
          <tr>
            <th className="bg-bg sticky top-0 left-0 z-30 min-w-28 border-border-weak border-b border-r px-3 py-2 text-left font-semibold">
              {year.getFullYear()}
            </th>
            {days.map((day) => (
              <th key={day} className="bg-bg sticky top-0 z-20 w-10 min-w-10 border-border-weak border-b px-2 py-2 text-center font-semibold tabular-nums">
                {day}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {months.map((month) => {
            const monthIndex = month.getMonth();
            const daysInMonth = new Date(month.getFullYear(), monthIndex + 1, 0).getDate();
            return (
              <tr key={monthIndex} data-month={monthIndex}>
                <th className="bg-bg sticky left-0 z-10 min-w-28 border-border-weak border-b border-r px-3 py-2 text-left align-top font-semibold capitalize">
                  <button type="button" onClick={() => goTo(month, 'month')} className="hover:text-primary">
                    {fmt.monthLong(month)}
                  </button>
                </th>
                {days.map((day) => {
                  if (day > daysInMonth) {
                    return <td key={day} aria-hidden="true" className="border-border-weak border-b border-r bg-bg-weak/30" />;
                  }
                  const events = [...(eventsByDay.get(`${year.getFullYear()}-${monthIndex}-${day}`) ?? [])].sort((a, b) =>
                    (calendars.get(a.calendarId)?.name ?? '').localeCompare(
                      calendars.get(b.calendarId)?.name ?? '',
                      undefined,
                      { sensitivity: 'base' },
                    ),
                  );
                  const isToday = today.getFullYear() === year.getFullYear() && today.getMonth() === monthIndex && today.getDate() === day;
                  return (
                    <td key={day} className={`border-border-weak min-w-10 w-10 border-b border-r p-1 align-top ${isToday ? 'bg-primary/5' : ''}`}>
                      <div className="flex min-h-6 flex-col gap-0.5">
                        {events.map((event) => {
                          const color = eventColor(event.color, calendars.get(event.calendarId)?.color);
                          const title = shownTitle(event, t);
                          return (
                            <button
                              key={event.key}
                              type="button"
                              title={title}
                              aria-label={title}
                              onClick={(e) => openEvent(event, e.currentTarget)}
                              className="block w-full overflow-hidden rounded px-1 py-0.5 text-left text-[0.6875rem] leading-tight whitespace-nowrap"
                              style={{ backgroundColor: `${color}22`, borderLeft: `2px solid ${color}`, color }}
                            >
                              {title.slice(0, 3)}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
