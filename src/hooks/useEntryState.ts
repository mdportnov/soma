import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MAX_JOURNAL_ENTRIES } from "@/app/nav-journal";

const entries = new Map<string, unknown>();

export function useEntryState<T>(profileId: number, initial: T) {
  const location = useLocation();
  const key = `${profileId}:${location.pathname}${location.search}:${location.key}`;
  const [state, setState] = useState<T>(() => (entries.get(key) as T | undefined) ?? initial);
  useEffect(() => {
    entries.delete(key);
    entries.set(key, state);
    if (entries.size > MAX_JOURNAL_ENTRIES) entries.delete(entries.keys().next().value!);
  }, [key, state]);
  return [state, setState] as const;
}
