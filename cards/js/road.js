// C-024 delivery road: where the courier stands on the strip above the card. Screen only; scoring and schedules never read it.
// done = cards answered, left = cards still in the queue. A card that comes back makes the queue longer, so the share done can
// fall; the courier keeps the furthest point reached (never walks back). The last stretch (0.9 -> 1) is kept for a finished run.
export const ROAD_HOLD = 0.9;
export function roadProgress(done, left, prev = 0, arrived = false) {
  if (arrived) return 1;
  const total = Math.max(0, done) + Math.max(0, left);
  return Math.min(ROAD_HOLD, Math.max(prev, total ? Math.max(0, done) / total : 0));
}
