const DAY = 24 * 60 * 60 * 1000;
export const MAX_PLAN_DAYS = 30;

// Inclusive UTC calendar days: a deadline of today is 1, yesterday is 0.
export function planDays(deadline, now = new Date()) {
  return Math.round((new Date(deadline).setUTCHours(0, 0, 0, 0) - new Date(now).setUTCHours(0, 0, 0, 0)) / DAY) + 1;
}

export function planDaysError(days) {
  if (days <= 0) return "Study goal deadline has already passed";
  if (days > MAX_PLAN_DAYS) return `AI plans currently support up to ${MAX_PLAN_DAYS} days`;
}
