import { useEffect, useState } from "react";
import { loadAccuracy } from "../accuracy";
import { intel, useIntel } from "../intelligence";

export function useAccuracy() {
  const accuracy = useIntel((s) => s.accuracy);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (accuracy) return;
    let cancelled = false;
    void loadAccuracy()
      .then((result) => {
        if (!useIntel.getState().accuracy) intel({ accuracy: result });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [accuracy]);
  return { accuracy, failed };
}
