import { useCallback, useEffect, useState } from "react";
import { getJson } from "../api";

// Loads one API path. A response that arrives after the path changed, or after
// a newer reload, is dropped. `reload` keeps the current data on screen.
export function useResource(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ path: null, data: null, failed: false });
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (!path) return;
    let stale = false;
    getJson(path)
      .then(
        (data) => ({ path, data, failed: false }),
        () => null
      )
      .then((next) => {
        if (stale) return;
        setResult((prev) =>
          next ?? { path, data: prev.path === path ? prev.data : null, failed: true }
        );
        setReloading(false);
      });
    return () => {
      stale = true;
    };
  }, [path, attempt]);

  const reload = useCallback(() => {
    setReloading(true);
    setAttempt((n) => n + 1);
  }, []);

  const current = result.path === path;
  return {
    data: current ? result.data : null,
    failed: current && result.failed,
    loading: !!path && !current,
    reloading,
    reload,
  };
}
