'use client';

import { Star } from 'lucide-react';
import { useId } from 'react';
import s from './marketplace-content.module.css';
import { ScrollControls } from './scroll-controls';
import { useScrollRail } from './use-scroll-rail';

type Testimonial = {
  title: string;
  quote: string;
  name: string;
  service: string;
  location: string;
  rating: 1 | 2 | 3 | 4 | 5;
  sample?: boolean;
};

function ReviewRating({ rating, sample }: { rating: Testimonial['rating']; sample: boolean }) {
  return (
    <span
      className={s.reviewRating}
      role="img"
      aria-label={`${sample ? 'Example rating' : 'Rated'} ${rating} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={15}
          fill={star <= rating ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

function TestimonialCard({
  title,
  quote,
  name,
  service,
  location,
  rating,
  sample = false,
}: Testimonial) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');

  return (
    <figure className={s.quote}>
      <div className={s.reviewTop}>
        <ReviewRating rating={rating} sample={sample} />
        {sample && <span className={s.sampleReview}>Sample review</span>}
      </div>
      <h3>{title}</h3>
      <blockquote>
        <p>{quote}</p>
      </blockquote>
      <figcaption className={s.reviewer}>
        <span className={s.reviewerAvatar} aria-hidden="true">
          {initials}
        </span>
        <span>
          <strong>{name}</strong>
          <span className={s.reviewerMeta}>
            {service} · {location}
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

export function Testimonials({
  id,
  title,
  description,
  reviews,
}: {
  id: string;
  title: string;
  description: string;
  reviews: readonly Testimonial[];
}) {
  const headingId = useId();
  const trackId = useId();
  const rail = useScrollRail<HTMLUListElement>();

  return (
    <section className={s.section} id={id} aria-labelledby={headingId}>
      <div className={s.sectionHeading}>
        <div>
          <h2 id={headingId}>{title}</h2>
          <p>{description}</p>
        </div>
        {reviews.length > 1 && (
          <ScrollControls
            id={trackId}
            previousLabel="Previous testimonials"
            nextLabel="Next testimonials"
            canGoBack={rail.canGoBack}
            canGoForward={rail.canGoForward}
            onMove={rail.move}
          />
        )}
      </div>
      <ul
        className={s.quoteTrack}
        id={trackId}
        aria-label={title}
        ref={rail.ref}
        onScroll={rail.update}
      >
        {reviews.map((review) => (
          <li key={review.title}>
            <TestimonialCard {...review} />
          </li>
        ))}
      </ul>
    </section>
  );
}
