'use client';

import { Button, Card } from '@salon/ui';
import { ArrowLeft, CheckCircle2, Info } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { SampleVisit } from './book-again-data';
import { marketplaceTimeLabel } from './marketplace-locale';
import s from './booking-preview.module.css';
import type { PreviewDay } from './booking-preview-data';
import { BookingPreviewSummary } from './booking-preview-summary';
import { BookingSlotPicker } from './booking-slot-picker';
import type { Studio } from './catalogue';
import home from './home.module.css';
import { Wordmark } from './wordmark';

type Phase = 'schedule' | 'review' | 'complete';

export function BookingPreview({
  studio,
  service,
  days,
  fromSaved,
  repeatVisit,
}: {
  studio: Pick<Studio, 'slug' | 'name' | 'area' | 'city' | 'image' | 'menu'>;
  service: string;
  days: PreviewDay[];
  fromSaved: boolean;
  repeatVisit: SampleVisit | null;
}) {
  const [phase, setPhase] = useState<Phase>('schedule');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousPhase = useRef<Phase>('schedule');
  const day = days.find(({ key }) => key === selectedDate);
  const time = selectedTime && day?.times.includes(selectedTime) ? selectedTime : null;
  const ready = day !== undefined && time !== null;
  const studioHref = `/studios/${studio.slug}?service=${encodeURIComponent(service)}${fromSaved ? '&from=saved' : ''}#studio-services-heading`;

  function goTo(next: Phase) {
    setPhase(next);
  }

  useEffect(() => {
    if (previousPhase.current !== phase) {
      heading.current?.focus();
      previousPhase.current = phase;
    }
  }, [phase]);

  function selectDate(key: string) {
    if (key === selectedDate) return;
    setSelectedDate(key);
    setSelectedTime(null);
  }

  return (
    <div className={home.home}>
      <header className={home.header}>
        <div className={home.bar}>
          <Wordmark />
        </div>
      </header>
      <main className={s.page}>
        <Link href={repeatVisit ? '/book-again' : studioHref} className={s.back}>
          <ArrowLeft size={16} aria-hidden="true" />{' '}
          {repeatVisit ? 'Back to Book again' : 'Back to studio'}
        </Link>
        <div className={s.notice}>
          <Info size={18} aria-hidden="true" />
          <p>
            <strong>Booking preview.</strong> Dates and times are examples. No appointment or
            payment will be made.
          </p>
        </div>
        <ol className={s.steps} aria-label="Booking preview progress">
          <li data-complete="true">1. Service</li>
          <li
            aria-current={phase === 'schedule' ? 'step' : undefined}
            data-complete={phase !== 'schedule'}
          >
            2. Date &amp; time
          </li>
          <li
            aria-current={phase === 'review' ? 'step' : undefined}
            data-complete={phase === 'complete'}
          >
            3. Review
          </li>
        </ol>
        <div className={s.columns} data-phase={phase}>
          <Card className={s.content}>
            <h1 ref={heading} tabIndex={-1}>
              {phase === 'schedule'
                ? 'Choose a date and time'
                : phase === 'review'
                  ? 'Review your visit'
                  : 'Preview complete'}
            </h1>

            {phase === 'schedule' && (
              <>
                {repeatVisit && (
                  <p className={s.repeatHint}>
                    Last sample visit: {repeatVisit.dateLabel}, {repeatVisit.time} {marketplaceTimeLabel}.
                    Your service is already selected.
                  </p>
                )}
                <BookingSlotPicker
                  days={days}
                  dateKey={selectedDate}
                  selectedTime={time}
                  previousTime={repeatVisit?.time ?? null}
                  onDateChange={selectDate}
                  onTimeChange={setSelectedTime}
                />
                <div className={s.actions}>
                  {day && (
                    <p className={s.mobileSelection} role="status">
                      {day.label} · {time ?? 'Choose a time'}
                    </p>
                  )}
                  <Button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      if (ready) goTo('review');
                    }}
                  >
                    Review visit
                  </Button>
                </div>
              </>
            )}
            {phase === 'review' && (
              <>
                <p className={s.help}>
                  Check your selection in the visit summary. Finishing this preview won’t reserve a
                  time.
                </p>
                <div className={s.reviewSummary}>
                  <aside aria-label="Visit summary">
                    <BookingPreviewSummary
                      studio={studio}
                      service={service}
                      date={day?.label ?? null}
                      time={time}
                    />
                  </aside>
                </div>
                <div className={s.actions}>
                  <Button type="button" variant="outline" onClick={() => goTo('schedule')}>
                    Edit date and time
                  </Button>
                  <Button type="button" onClick={() => goTo('complete')}>
                    Finish preview
                  </Button>
                </div>
              </>
            )}
            {phase === 'complete' && (
              <>
                <p className={s.complete}>
                  <CheckCircle2 size={20} aria-hidden="true" /> No appointment was booked.
                </p>
                <div className={s.actions}>
                  <Button asChild>
                    <Link href={repeatVisit ? '/book-again' : fromSaved ? '/saved' : '/#studios'}>
                      {repeatVisit
                        ? 'Back to Book again'
                        : fromSaved
                          ? 'Back to saved studios'
                          : 'Browse studios'}
                    </Link>
                  </Button>
                </div>
              </>
            )}
          </Card>
          {phase !== 'review' && (
            <aside aria-label="Visit summary">
              <BookingPreviewSummary
                studio={studio}
                service={service}
                date={day?.label ?? null}
                time={time}
              />
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
