'use client';

import { useEffect, useState } from 'react';

/**
 * A date or time in the viewer's own time zone. The server runs on UTC, so the text is only
 * filled in once the page is in the browser; drawing it on the server would give a different
 * time from the phone's and make React redraw the whole page.
 */
export function LocalTime({ value, dateOnly = false }: { value: number | string; dateOnly?: boolean }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const date = typeof value === 'number' ? new Date(value) : new Date(value.replace(' ', 'T') + 'Z');
    setText(
      dateOnly
        ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
        : date.toLocaleString(),
    );
  }, [value, dateOnly]);
  return <time suppressHydrationWarning>{text}</time>;
}
