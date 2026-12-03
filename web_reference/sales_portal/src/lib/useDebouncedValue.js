import { useEffect, useState } from 'react';

/** Delay before list search hits the API — avoids a request per keystroke. */
export const SEARCH_DEBOUNCE_MS = 300;

export function useDebouncedValue(value, delay_ms = SEARCH_DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay_ms);
    return () => clearTimeout(timer);
  }, [value, delay_ms]);

  return debounced;
}
