import { useCallback, useEffect, useState } from "react";

/** The page's #fragment, kept up to date, with a way to remove it. */
export function useHash(): [string, () => void] {
  const [hash, setHash] = useState(() => window.location.hash);

  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  const clear = useCallback(() => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setHash("");
  }, []);

  return [hash, clear];
}
