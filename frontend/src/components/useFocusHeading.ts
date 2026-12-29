import { useEffect, useRef } from "react";

/** Moves focus to a heading when a new screen or question appears, so screen readers announce it. */
export function useFocusHeading(key: string) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [key]);
  return ref;
}
