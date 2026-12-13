// Shared church header displaying editable meeting title and theme
import { useEffect } from "react";
import {
  FALLBACK_MEETING_TITLE,
  FALLBACK_THEME_TEXT
} from "../lib/usePublicSettings.js";

export function Header({ meeting_title, theme_text }) {
  const displayTitle = meeting_title || FALLBACK_MEETING_TITLE;
  const displayTheme = theme_text || FALLBACK_THEME_TEXT;

  useEffect(
    function syncBrowserTabTitle() {
      document.title = displayTitle;
    },
    [displayTitle]
  );

  return (
    <header className="glass site-header">
      <p className="church-name">JESUS OUR POSSESSION MISSION INT'L</p>
      <h1 className="page-title">{displayTitle}</h1>
      <p className="theme-line">Theme: {displayTheme}</p>
    </header>
  );
}