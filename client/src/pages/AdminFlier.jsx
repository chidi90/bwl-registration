// Protected admin page for editing public page text (title/theme) and meeting flier
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  fetchPublicSettings,
  updateSettings,
  uploadFlier,
  removeFlier
} from "../lib/api.js";
import {
  FALLBACK_MEETING_TITLE,
  FALLBACK_THEME_TEXT
} from "../lib/usePublicSettings.js";
import { compressImage } from "../lib/compressImage.js";

const MAX_TITLE_LENGTH = 80;
const MAX_THEME_LENGTH = 150;

export function AdminFlier() {
  // Page text form state (always initialized to strings so inputs stay controlled)
  const [meetingTitle, setMeetingTitle] = useState("");
  const [themeText, setThemeText] = useState("");
  const [isLoadingSettings, setIsLoadingSettings] = useState(true);
  const [isSavingText, setIsSavingText] = useState(false);
  const [textStatusMessage, setTextStatusMessage] = useState("");
  const [textErrorMessage, setTextErrorMessage] = useState("");
  const [textErrorField, setTextErrorField] = useState("");

  // Flier state
  const [currentFlierUrl, setCurrentFlierUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const [flierStatusMessage, setFlierStatusMessage] = useState("");
  const [flierErrorMessage, setFlierErrorMessage] = useState("");

  const fileInputRef = useRef(null);

  // Load current saved title, theme, and flier on mount
  useEffect(function loadCurrentPageSettings() {
    let isCurrent = true;

    async function loadSettings() {
      setIsLoadingSettings(true);
      const result = await fetchPublicSettings();
      if (!isCurrent) return;

      setIsLoadingSettings(false);
      if (result.ok) {
        setMeetingTitle(result.meeting_title || FALLBACK_MEETING_TITLE);
        setThemeText(result.theme_text || FALLBACK_THEME_TEXT);
        setCurrentFlierUrl(result.flier_url || "");
      } else {
        setMeetingTitle(FALLBACK_MEETING_TITLE);
        setThemeText(FALLBACK_THEME_TEXT);
      }
    }

    loadSettings();

    return function cleanup() {
      isCurrent = false;
    };
  }, []);

  // Clean up object URLs created for local file preview
  useEffect(
    function revokePreviewUrlOnChange() {
      return function cleanupPreview() {
        if (previewUrl) {
          URL.revokeObjectURL(previewUrl);
        }
      };
    },
    [previewUrl]
  );

  function handleTitleChange(event) {
    setMeetingTitle(event.target.value);
    if (textErrorField === "meeting_title") {
      setTextErrorField("");
      setTextErrorMessage("");
    }
  }

  function handleThemeChange(event) {
    setThemeText(event.target.value);
    if (textErrorField === "theme_text") {
      setTextErrorField("");
      setTextErrorMessage("");
    }
  }

  async function handleSaveTextSubmit(event) {
    event.preventDefault();
    if (isSavingText) return;

    setTextStatusMessage("");
    setTextErrorMessage("");
    setTextErrorField("");

    const trimmedTitle = meetingTitle.trim();
    const trimmedTheme = themeText.trim();

    if (!trimmedTitle) {
      setTextErrorField("meeting_title");
      setTextErrorMessage("Please enter the meeting title.");
      return;
    }

    if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      setTextErrorField("meeting_title");
      setTextErrorMessage(
        "The meeting title is too long. Please keep it under 80 characters."
      );
      return;
    }

    if (!trimmedTheme) {
      setTextErrorField("theme_text");
      setTextErrorMessage("Please enter the meeting theme.");
      return;
    }

    if (trimmedTheme.length > MAX_THEME_LENGTH) {
      setTextErrorField("theme_text");
      setTextErrorMessage(
        "The theme is too long. Please keep it under 150 characters."
      );
      return;
    }

    setIsSavingText(true);
    const result = await updateSettings({
      meeting_title: trimmedTitle,
      theme_text: trimmedTheme
    });
    setIsSavingText(false);

    if (!result.ok) {
      setTextErrorField(result.field || "");
      setTextErrorMessage(result.message);
      return;
    }

    setMeetingTitle(result.meeting_title);
    setThemeText(result.theme_text);
    setTextStatusMessage("Page text saved.");
  }

  function handleFileChange(event) {
    setFlierErrorMessage("");
    setFlierStatusMessage("");

    const file = event.target.files && event.target.files[0];
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }

    if (
      !file.type ||
      !file.type.startsWith("image/") ||
      file.type === "image/svg+xml"
    ) {
      setSelectedFile(null);
      setPreviewUrl("");
      setFlierErrorMessage("Please choose a JPG, PNG or WebP image.");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadSubmit(event) {
    event.preventDefault();
    if (isUploading) return;

    setFlierErrorMessage("");
    setFlierStatusMessage("");

    if (!selectedFile) {
      setFlierErrorMessage("Please choose an image first.");
      return;
    }

    setIsUploading(true);

    const compressed = await compressImage(selectedFile, 1600);
    if (!compressed.ok) {
      setIsUploading(false);
      setFlierErrorMessage(compressed.message);
      return;
    }

    const result = await uploadFlier(compressed.blob);
    setIsUploading(false);

    if (!result.ok) {
      setFlierErrorMessage(result.message);
      return;
    }

    setCurrentFlierUrl(result.flier_url);
    setSelectedFile(null);
    setPreviewUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setFlierStatusMessage("Meeting flier updated.");
  }

  function handleOpenRemoveConfirm() {
    setFlierErrorMessage("");
    setFlierStatusMessage("");
    setShowRemoveConfirm(true);
  }

  function handleCancelRemove() {
    if (isRemoving) return;
    setShowRemoveConfirm(false);
  }

  async function handleConfirmRemove() {
    if (isRemoving) return;

    setIsRemoving(true);
    setFlierErrorMessage("");
    setFlierStatusMessage("");

    const result = await removeFlier();
    setIsRemoving(false);

    if (!result.ok) {
      setShowRemoveConfirm(false);
      setFlierErrorMessage(result.message);
      return;
    }

    setCurrentFlierUrl("");
    setShowRemoveConfirm(false);
    setFlierStatusMessage(result.message);
  }

  return (
    <div className="glass admin-card-wide">
      <div className="admin-header-row">
        <div>
          <h2 className="admin-title">Page settings</h2>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>
            Edit the meeting title, theme, and flier shown on the public registration page.
          </p>
        </div>

        <Link
          to="/admin"
          className="btn-secondary btn-small"
          style={{
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center"
          }}
        >
          &larr; Back to list
        </Link>
      </div>

      {/* SECTION 1: PAGE TEXT (MEETING TITLE & THEME) */}
      <form className="form-section" onSubmit={handleSaveTextSubmit} noValidate>
        <h3 className="section-heading">Header Text</h3>

        {textStatusMessage && (
          <div className="flash-banner" role="status">
            {textStatusMessage}
          </div>
        )}

        {textErrorMessage && (
          <div className="server-error-box" role="alert">
            {textErrorMessage}
          </div>
        )}

        {isLoadingSettings ? (
          <p className="admin-subtitle">Loading page text...</p>
        ) : (
          <div className="admin-stack">
            <div className="form-field">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline"
                }}
              >
                <label className="field-label" htmlFor="setting-meeting-title">
                  Meeting title <span className="required-star">*</span>
                </label>
                <span className="reg-card-meta">
                  {meetingTitle.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>
              <input
                id="setting-meeting-title"
                type="text"
                className={`text-input${textErrorField === "meeting_title" ? " input-error" : ""}`}
                value={meetingTitle}
                onChange={handleTitleChange}
                disabled={isSavingText}
                aria-invalid={textErrorField === "meeting_title"}
              />
            </div>

            <div className="form-field">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline"
                }}
              >
                <label className="field-label" htmlFor="setting-theme-text">
                  Theme <span className="required-star">*</span>
                </label>
                <span className="reg-card-meta">
                  {themeText.length}/{MAX_THEME_LENGTH}
                </span>
              </div>
              <input
                id="setting-theme-text"
                type="text"
                className={`text-input${textErrorField === "theme_text" ? " input-error" : ""}`}
                value={themeText}
                onChange={handleThemeChange}
                disabled={isSavingText}
                aria-invalid={textErrorField === "theme_text"}
              />
            </div>

            <div>
              <button
                type="submit"
                className="btn-primary"
                disabled={isSavingText}
              >
                {isSavingText ? "Saving..." : "Save text"}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* SECTION 2: CURRENT MEETING FLIER */}
      <section className="form-section">
        <h3 className="section-heading">Current Flier</h3>

        {flierStatusMessage && (
          <div className="flash-banner" role="status">
            {flierStatusMessage}
          </div>
        )}

        {flierErrorMessage && (
          <div className="server-error-box" role="alert">
            {flierErrorMessage}
          </div>
        )}

        {isLoadingSettings ? (
          <p className="admin-subtitle">Loading current flier...</p>
        ) : currentFlierUrl ? (
          <div>
            <img
              src={currentFlierUrl}
              alt="Current BWL Meeting Flier"
              className="flier-preview-img"
            />
            <div style={{ marginTop: "12px" }}>
              <button
                type="button"
                className="btn-danger btn-small"
                onClick={handleOpenRemoveConfirm}
                disabled={isUploading || isRemoving}
              >
                Remove flier
              </button>
            </div>
          </div>
        ) : (
          <div className="flier-placeholder">No flier uploaded yet.</div>
        )}
      </section>

      {/* SECTION 3: UPLOAD NEW FLIER */}
      <form className="form-section" onSubmit={handleUploadSubmit}>
        <h3 className="section-heading">Upload New Flier</h3>

        <div className="form-field">
          <label className="field-label" htmlFor="flier-file-input">
            Choose flier (JPG, PNG or WebP)
          </label>
          <input
            ref={fileInputRef}
            id="flier-file-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="text-input"
            onChange={handleFileChange}
            disabled={isUploading}
          />
        </div>

        {previewUrl && (
          <div style={{ marginTop: "14px" }}>
            <p className="detail-label" style={{ marginBottom: "6px" }}>
              Preview before upload
            </p>
            <img
              src={previewUrl}
              alt="Selected flier preview"
              className="flier-preview-img"
            />
          </div>
        )}

        <div style={{ marginTop: "14px" }}>
          <button
            type="submit"
            className="btn-primary"
            disabled={!selectedFile || isUploading}
          >
            {isUploading ? "Uploading..." : "Upload"}
          </button>
        </div>
      </form>

      {/* Remove Flier Confirmation Modal */}
      {showRemoveConfirm && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-flier-title"
        >
          <div className="glass modal-card">
            <h3 id="remove-flier-title" className="admin-title">
              Remove Meeting Flier
            </h3>
            <p className="admin-subtitle" style={{ marginTop: "8px" }}>
              Remove the current meeting flier from the public registration page?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCancelRemove}
                disabled={isRemoving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmRemove}
                disabled={isRemoving}
              >
                {isRemoving ? "Removing..." : "Remove flier"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}