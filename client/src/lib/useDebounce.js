// Custom hook that delays updating a rapidly changing value until typing pauses
import { useState, useEffect } from "react";

export function useDebounce(value, delayMs = 400) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(
    function scheduleDebounceUpdate() {
      function applyLatestValue() {
        setDebouncedValue(value);
      }

      const timerId = setTimeout(applyLatestValue, delayMs);

      // Cancel the pending timer if the user types again before delayMs finishes
      return function cancelDebounceTimer() {
        clearTimeout(timerId);
      };
    },
    [value, delayMs]
  );

  return debouncedValue;
}