// Protected admin page for viewing, replacing, and removing the public meeting flier
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { fetchPublicSettings, uploadFlier, removeFlier } from "../lib/api.js";
import { compressImage } from "../lib/compressImage.js";

export function AdminFlier() {
  const [currentFlierUrl, setCurrentFlierUrl] = useState("");
  const [isLoadingCurrent, setIsLoadingCurrent] = useState(true);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fileInputRef = useRef(null);

  // Load the currently active flier on mount
  useEffect(function loadCurrentFlier() {
    let isCurrent = true;

    async function loadSettings() {
      setIsLoadingCurrent(true);
      const result = await fetchPublicSettings();
      if (!isCurrent) return;

      setIsLoadingCurrent(false);
      if (result.ok) {
        setCurrentFlierUrl(result.flier_url);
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

  function handleFileChange(event) {
    setErrorMessage("");
    setStatusMessage("");

    const file = event.target.files && event.target.files[0];
    if (!file) {
      setSelectedFile(null);
      setPreviewUrl("");
      return;
    }

    if (!file.type || !file.type.startsWith("image/") || file.type === "image/svg+xml") {
      setSelectedFile(null);
      setPreviewUrl("");
      setErrorMessage("Please choose a JPG, PNG or WebP image.");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  async function handleUploadSubmit(event) {
    event.preventDefault();
    if (isUploading) return;

    setErrorMessage("");
    setStatusMessage("");

    if (!selectedFile) {
      setErrorMessage("Please choose an image first.");
      return;
    }

    setIsUploading(true);

    // Compress flier so longest edge is at most 1600px
    const compressed = await compressImage(selectedFile, 1600);
    if (!compressed.ok) {
      setIsUploading(false);
      setErrorMessage(compressed.message);
      return;
    }

    const result = await uploadFlier(compressed.blob);
    setIsUploading(false);

    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }

    setCurrentFlierUrl(result.flier_url);
    setSelectedFile(null);
    setPreviewUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setStatusMessage("Meeting flier updated.");
  }

  function handleOpenRemoveConfirm() {
    setErrorMessage("");
    setStatusMessage("");
    setShowRemoveConfirm(true);
  }

  function handleCancelRemove() {
    if (isRemoving) return;
    setShowRemoveConfirm(false);
  }

  async function handleConfirmRemove() {
    if (isRemoving) return;

    setIsRemoving(true);
    setErrorMessage("");
    setStatusMessage("");

    const result = await removeFlier();
    setIsRemoving(false);

    if (!result.ok) {
      setShowRemoveConfirm(false);
      setErrorMessage(result.message);
      return;
    }

    setCurrentFlierUrl("");
    setShowRemoveConfirm(false);
    setStatusMessage(result.message);
  }

  return (
    <div className="glass admin-card-wide">
      <div className="admin-header-row">
        <div>
          <h2 className="admin-title">Meeting Flier</h2>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>
            Upload or replace the flier shown at the top of the public registration page.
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

      {statusMessage && (
        <div className="flash-banner" role="status">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="server-error-box" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Current Live Flier Preview */}
      <section className="form-section">
        <h3 className="section-heading">Current Flier</h3>

        {isLoadingCurrent ? (
          <p className="admin-subtitle">Loading current flier...</p>
        ) : currentFlierUrl ? (
          <div>
            <img
              src={currentFlierUrl}
              alt="Current BWL 2027 Meeting Flier"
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

      {/* Upload New Flier Form */}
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