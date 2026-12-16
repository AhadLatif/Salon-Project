import s from './booking-preview.module.css';
import { marketplaceTimeLabel } from './marketplace-locale';
import type { PreviewDay } from './booking-preview-data';

type Props = {
  days: PreviewDay[];
  dateKey: string | null;
  selectedTime: string | null;
  previousTime: string | null;
  onDateChange: (key: string) => void;
  onTimeChange: (time: string) => void;
};

export function BookingSlotPicker({
  days,
  dateKey,
  selectedTime,
  previousTime,
  onDateChange,
  onTimeChange,
}: Props) {
  const day = days.find((item) => item.key === dateKey);

  return (
    <div className={s.picker}>
      <fieldset>
        <legend>Preview dates</legend>
        <div className={s.days}>
          {days.map((item) => (
            <label className={s.option} key={item.key}>
              <input
                type="radio"
                name="preview-date"
                value={item.key}
                checked={item.key === dateKey}
                onChange={() => onDateChange(item.key)}
                aria-label={item.label}
              />
              <span aria-hidden="true">
                <small>{item.weekday}</small>
                <strong>{item.day}</strong>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Preview times</legend>
        <p className={s.help}>All times are shown in {marketplaceTimeLabel}.</p>
        {!day ? (
          <p className={s.empty} role="status">
            Choose a date to see sample times.
          </p>
        ) : day.times.length === 0 ? (
          <p className={s.empty} role="status">
            No sample times on this date. Choose another date to continue.
          </p>
        ) : (
          <div className={s.times}>
            {day.times.map((time) => (
              <label className={s.option} key={time}>
                <input
                  type="radio"
                  name="preview-time"
                  value={time}
                  checked={time === selectedTime}
                  onChange={() => onTimeChange(time)}
                />
                <span>
                  {time}
                  {time === previousTime && (
                    <small className={s.sameTime}>Same time as sample visit</small>
                  )}
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}
