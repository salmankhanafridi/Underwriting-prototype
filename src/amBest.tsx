// ============================================================================
// AM BEST FINANCIAL STRENGTH RATINGS
// SAMPLE DATA: the carriers are made up, so are their ratings. A real system
// must take them from AM Best and record the date they were checked.
// ============================================================================
import React from 'react';

// Strongest first
export const AM_BEST_SCALE = ['A++', 'A+', 'A', 'A-', 'B++', 'B+', 'B', 'B-', 'C++', 'C+', 'C', 'C-', 'D', 'NR'];

/** Ratings below this are flagged for the underwriter. */
export const MINIMUM_RATING = 'A-';

const VERIDEX_RATINGS: Record<string, string> = {
  northstar: 'A',
  copperline: 'A-',
  tidewell: 'B++',
  'alder & finch': 'A+',
  'granite bay': 'A-',
  heartland: 'B++'
};



export const veridexRating = (carrier: string) => {
  const name = (carrier || '').toLowerCase();
  const found = Object.keys(VERIDEX_RATINGS).find((k) => name.startsWith(k));
  return found ? VERIDEX_RATINGS[found] : 'NR';
};

export const ratingRank = (rating: string) => {
  const i = AM_BEST_SCALE.indexOf(rating);
  return i < 0 ? AM_BEST_SCALE.length - 1 : i;
};

export const belowMinimum = (rating: string) => ratingRank(rating) > ratingRank(MINIMUM_RATING);

export const strength = (rating: string) =>
  ['Superior', 'Superior', 'Excellent', 'Excellent', 'Good', 'Good', 'Fair', 'Fair', 'Marginal', 'Marginal', 'Weak', 'Weak', 'Poor', 'Not rated'][ratingRank(rating)];

export function RatingBadge({ rating }: { rating: string }) {
  const value = AM_BEST_SCALE.includes(rating) ? rating : 'NR';
  const tone = value === 'NR' ? 'bg-stone-100 text-stone-700' : belowMinimum(value) ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800';
  return (
    <span className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${tone}`} title={belowMinimum(value) ? `Below the ${MINIMUM_RATING} minimum` : 'AM Best financial strength rating (sample)'}>
      AM Best {value === 'NR' ? '' : `${value} · `}{strength(value)}
    </span>
  );
}
