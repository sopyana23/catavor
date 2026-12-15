import { useEffect, useMemo, useState } from 'react';
import { buildTimezoneSelectOptions, detectBrowserTimezone, prepareTimezoneOptions, type TimezoneOption } from './timezoneHelpers';

export const ZONES_PER_PAGE = 20;

/** Show pinned zones immediately. Yield to input and painting while Intl builds the world index. */
export function useTimezoneOptions(open: boolean, value: string, browserTimezone?: string) {
  const initial = useMemo(() => {
    if (!open) return null;
    const detected = browserTimezone || detectBrowserTimezone();
    return { detected, popular: buildTimezoneSelectOptions(value, detected, undefined, true) };
  }, [open, value, browserTimezone]);
  const [ready, setReady] = useState<{ source: typeof initial; options: TimezoneOption[] } | null>(null);

  useEffect(() => {
    if (!initial) return;
    const catalog = prepareTimezoneOptions(value, initial.detected);
    let timer: number;
    const advance = () => {
      const deadline = performance.now() + 6;
      do {
        const result = catalog.next();
        if (result.done) {
          setReady({ source: initial, options: result.value });
          return;
        }
      } while (performance.now() < deadline);
      timer = window.setTimeout(advance, 0);
    };
    timer = window.setTimeout(advance, 0);
    return () => window.clearTimeout(timer);
  }, [initial, value]);

  const loaded = ready && ready.source === initial;
  return { options: loaded ? ready.options : initial?.popular ?? [], loading: !!initial && !loaded };
}
