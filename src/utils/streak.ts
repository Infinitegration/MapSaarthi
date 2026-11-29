/**
 * Weekly streak utility with 1-rest-week tolerance.
 * ISO week key format: "YYYY-Www" (e.g., "2026-W47").
 */

export function getIsoWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function isoWeekToSerial(weekKey: string): number | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(weekKey);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  // Find Thursday of that ISO week to compute an exact monotonic week index
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const week1Monday = new Date(Date.UTC(year, 0, 4 - (jan4Day - 1)));
  const targetMonday = week1Monday.getTime() + (week - 1) * 7 * 86400000;
  return Math.round(targetMonday / (7 * 86400000));
}

export function serialToIsoWeek(serial: number): string {
  const mondayMs = serial * 7 * 86400000;
  // Add 3 days to land on Thursday for unambiguous ISO week key
  return getIsoWeekKey(new Date(mondayMs + 3 * 86400000));
}

export interface StreakStatus {
  streakCount: number;
  activeThisWeek: boolean;
  restWeekUsed: boolean;
  restWeekAvailable: boolean;
  currentWeekKey: string;
}

/**
 * Computes weekly streak allowing up to ONE rest week (a 1-week missed gap)
 * without breaking the streak.
 */
export function computeWeeklyStreak(
  activeWeeksInput: string[] = [],
  now: Date = new Date()
): StreakStatus {
  const currentWeekKey = getIsoWeekKey(now);
  const currentSerial = isoWeekToSerial(currentWeekKey);
  if (currentSerial === null) {
    return {
      streakCount: 0,
      activeThisWeek: false,
      restWeekUsed: false,
      restWeekAvailable: true,
      currentWeekKey,
    };
  }

  const serials = Array.from(
    new Set(
      activeWeeksInput
        .map((w) => isoWeekToSerial(w))
        .filter((s): s is number => s !== null && s <= currentSerial)
    )
  ).sort((a, b) => b - a); // newest first

  if (serials.length === 0) {
    return {
      streakCount: 0,
      activeThisWeek: false,
      restWeekUsed: false,
      restWeekAvailable: true,
      currentWeekKey,
    };
  }

  const activeThisWeek = serials[0] === currentSerial;
  const gapFromNow = currentSerial - serials[0];

  // Gap 0 = active this week; gap 1 = last week active (this week still open);
  // gap 2 = 1 rest week missed (streak still alive using the 1-rest-week shield!);
  // gap >= 3 = 2+ consecutive weeks missed -> streak broken.
  if (gapFromNow > 2) {
    return {
      streakCount: 0,
      activeThisWeek: false,
      restWeekUsed: false,
      restWeekAvailable: true,
      currentWeekKey,
    };
  }

  let restWeeksUsed = gapFromNow === 2 ? 1 : 0;
  let streakCount = 1;

  for (let i = 1; i < serials.length; i++) {
    const diff = serials[i - 1] - serials[i];
    if (diff === 1) {
      streakCount += 1;
    } else if (diff === 2 && restWeeksUsed === 0) {
      // One rest week absorbed without breaking the streak
      restWeeksUsed += 1;
      streakCount += 1;
    } else {
      break;
    }
  }

  return {
    streakCount,
    activeThisWeek,
    restWeekUsed: restWeeksUsed > 0,
    restWeekAvailable: restWeeksUsed === 0,
    currentWeekKey,
  };
}

/**
 * Adds the current ISO week into the bounded activeWeeks array (max 52)
 * and returns updated streak fields ready for Firestore or Demo state.
 */
export function recordActiveWeek(
  existingActiveWeeks: string[] = [],
  now: Date = new Date()
): { activeWeeks: string[]; lastActiveWeek: string; streakCount: number } {
  const currentWeek = getIsoWeekKey(now);
  const nextSet = new Set(existingActiveWeeks.filter((w) => /^(\d{4})-W(\d{2})$/.test(w)));
  nextSet.add(currentWeek);
  const sorted = Array.from(nextSet).sort().slice(-52);
  const status = computeWeeklyStreak(sorted, now);
  return {
    activeWeeks: sorted,
    lastActiveWeek: currentWeek,
    streakCount: status.streakCount,
  };
}

/**
 * Generates realistic recent ISO weeks for Demo Mode (e.g., 3-week streak with 1 rest week available).
 */
export function getDemoActiveWeeks(now: Date = new Date()): string[] {
  const cur = isoWeekToSerial(getIsoWeekKey(now));
  if (cur === null) return [];
  // Active 3 weeks ago, 2 weeks ago, and last week -> 3-week streak, 1 rest week available!
  return [serialToIsoWeek(cur - 3), serialToIsoWeek(cur - 2), serialToIsoWeek(cur - 1)];
}
