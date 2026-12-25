import { VisuallyHidden } from "@mantine/core";
import type { Weekday } from "#shared/schedules.ts";
import { toDaysLabel, weekdayChoices } from "./schedule-labels";

/** 動かす曜日。1週間を並べ、動かす日だけを塗る。 */
export function ScheduleDays({ days }: { readonly days: readonly Weekday[] }) {
  return (
    <span className="schedule-week">
      <VisuallyHidden>{toDaysLabel(days)}</VisuallyHidden>
      {weekdayChoices.map(({ day, label }) => (
        <span key={day} aria-hidden="true" data-on={days.includes(day)}>
          {label}
        </span>
      ))}
    </span>
  );
}
