import { useCallback } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { streakApi, type StreakActivity } from "../api/services";

/**
 * Touch the streak after a meaningful activity and keep React Query in sync.
 * Idempotent per day (backend enforces it), so it is safe to call liberally.
 */
export async function touchStreak(qc: QueryClient, activityType: StreakActivity = "app_open") {
  try {
    const data = await streakApi.touch(activityType);
    qc.setQueryData(["streak"], data);
    qc.invalidateQueries({ queryKey: ["streak"] });
    qc.invalidateQueries({ queryKey: ["scheduler-overview"] });
    qc.invalidateQueries({ queryKey: ["analytics"] });
    return data;
  } catch (err) {
    // Don't crash the app over a streak update, but don't swallow it silently either.
    console.warn("[streak] touch failed:", err);
    return null;
  }
}

export function useTouchStreak() {
  const qc = useQueryClient();
  return useCallback((activityType: StreakActivity = "app_open") => touchStreak(qc, activityType), [qc]);
}
