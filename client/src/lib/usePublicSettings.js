// Shared hook to load public flier URL, meeting title, and theme with safe fallbacks
import { useState, useEffect, useCallback } from "react";
import { fetchPublicSettings } from "./api.js";

export const FALLBACK_MEETING_TITLE = "BWL 2027 Registration Form";
export const FALLBACK_THEME_TEXT = "I The Lord Have Called Thee In Righteousness";

export function usePublicSettings() {
  const [settings, setSettings] = useState({
    flier_url: "",
    meeting_title: FALLBACK_MEETING_TITLE,
    theme_text: FALLBACK_THEME_TEXT,
    isLoading: true
  });

  const loadSettings = useCallback(async function loadSettingsFromServer() {
    const result = await fetchPublicSettings();

    if (!result.ok) {
      setSettings(function keepFallbackSettings(prev) {
        return {
          ...prev,
          isLoading: false
        };
      });
      return;
    }

    setSettings({
      flier_url: result.flier_url || "",
      meeting_title: result.meeting_title || FALLBACK_MEETING_TITLE,
      theme_text: result.theme_text || FALLBACK_THEME_TEXT,
      isLoading: false
    });
  }, []);

  useEffect(
    function fetchOnMount() {
      let isCurrent = true;

      async function runFetch() {
        const result = await fetchPublicSettings();
        if (!isCurrent) return;

        if (!result.ok) {
          setSettings(function keepFallbackSettings(prev) {
            return {
              ...prev,
              isLoading: false
            };
          });
          return;
        }

        setSettings({
          flier_url: result.flier_url || "",
          meeting_title: result.meeting_title || FALLBACK_MEETING_TITLE,
          theme_text: result.theme_text || FALLBACK_THEME_TEXT,
          isLoading: false
        });
      }

      runFetch();

      return function cleanup() {
        isCurrent = false;
      };
    },
    []
  );

  return {
    flier_url: settings.flier_url,
    meeting_title: settings.meeting_title,
    theme_text: settings.theme_text,
    isLoading: settings.isLoading,
    reloadSettings: loadSettings
  };
}   