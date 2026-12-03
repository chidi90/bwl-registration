// Detail view for a single registrant with Photo upload, Edit mode, and Delete confirmation
import { useState, useEffect, useRef } from "react";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import {
  adminFetch,
  updateRegistrant,
  deleteRegistrant,
  uploadPhoto,
  removePhoto
} from "../lib/api.js";
import { INITIAL_FORM_DATA } from "../lib/formDefaults.js";
import { RegistrationForm } from "../components/RegistrationForm.jsx";
import { compressImage } from "../lib/compressImage.js";

// Display a dash when an optional text value is empty or null
function displayText(value) {
  if (value === null || value === undefined) {
    return "—";
  }
  const str = String(value).trim();
  return str.length > 0 ? str : "—";
}

// Display Yes, No, or a dash for boolean fields
function displayBoolean(value) {
  if (value === true) return "Yes";
  if (value === false) return "No";
  return "—";
}

// Format ISO timestamps in Nigeria time (Africa/Lagos)
function formatNigeriaDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

// Build 1-2 uppercase initials for the circular profile picture placeholder
function getInitials(registrant) {
  const first = (registrant.first_name || "").trim().charAt(0);
  const last = (registrant.surname || "").trim().charAt(0);
  return `${first}${last}`.toUpperCase() || "BW";
}

// Helper for filtering non-empty name parts without inline arrow functions
function isNonEmptyPart(part) {
  return Boolean(part && String(part).trim());
}

// Convert a database registrant row into clean form values (null text -> "")
function buildFormValuesFromRegistrant(registrant) {
  const values = { ...INITIAL_FORM_DATA };

  for (const key of Object.keys(INITIAL_FORM_DATA)) {
    const dbVal = registrant[key];
    if (typeof INITIAL_FORM_DATA[key] === "string") {
      values[key] = dbVal === null || dbVal === undefined ? "" : String(dbVal);
    } else {
      values[key] = dbVal === undefined ? null : dbVal;
    }
  }

  return values;
}

export function RegistrantDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [registrant, setRegistrant] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  // Profile photo upload and removal state
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [showRemovePhotoConfirm, setShowRemovePhotoConfirm] = useState(false);
  const [isRemovingPhoto, setIsRemovingPhoto] = useState(false);
  const photoInputRef = useRef(null);

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  // Delete confirmation modal state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Preserve previous list filters and page number when returning to /admin
  const backSearch =
    location.state && typeof location.state.backSearch === "string"
      ? location.state.backSearch
      : "";
  const backUrl = backSearch ? `/admin?${backSearch}` : "/admin";

  useEffect(
    function loadRegistrantDetail() {
      let isCurrent = true;

      async function fetchDetail() {
        setIsLoading(true);
        setErrorMessage("");
        setImageLoadFailed(false);

        const result = await adminFetch(`/api/admin/registrants/${id}`);
        if (!isCurrent) return;

        setIsLoading(false);

        if (!result.ok) {
          setErrorMessage(result.message);
          return;
        }

        setRegistrant(result.data.registrant);
      }

      fetchDetail();

      return function cleanup() {
        isCurrent = false;
      };
    },
    [id, refreshCount]
  );

  function handleTriggerPhotoPicker() {
    if (isUploadingPhoto || isRemovingPhoto) return;
    setPhotoError("");
    setStatusMessage("");
    if (photoInputRef.current) {
      photoInputRef.current.click();
    }
  }

  async function handlePhotoSelected(event) {
    const file = event.target.files && event.target.files[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = "";

    if (!file) return;

    setPhotoError("");
    setStatusMessage("");
    setIsUploadingPhoto(true);

    // Compress profile picture so longest edge is at most 1000px
    const compressed = await compressImage(file, 1000);
    if (!compressed.ok) {
      setIsUploadingPhoto(false);
      setPhotoError(compressed.message);
      return;
    }

    const result = await uploadPhoto(id, compressed.blob);
    setIsUploadingPhoto(false);

    if (!result.ok) {
      setPhotoError(result.message);
      return;
    }

    setStatusMessage(result.message);
    // Re-fetch registrant so we get a fresh 1-hour signed photo_url
    setRefreshCount(refreshCount + 1);
  }

  function handleOpenRemovePhotoDialog() {
    setPhotoError("");
    setStatusMessage("");
    setShowRemovePhotoConfirm(true);
  }

  function handleCloseRemovePhotoDialog() {
    if (isRemovingPhoto) return;
    setShowRemovePhotoConfirm(false);
  }

  async function handleConfirmRemovePhoto() {
    if (isRemovingPhoto) return;

    setIsRemovingPhoto(true);
    setPhotoError("");
    setStatusMessage("");

    const result = await removePhoto(id);
    setIsRemovingPhoto(false);
    setShowRemovePhotoConfirm(false);

    if (!result.ok) {
      setPhotoError(result.message);
      return;
    }

    setStatusMessage(result.message);
    setRefreshCount(refreshCount + 1);
  }

  function handleEnterEditMode() {
    setStatusMessage("");
    setPhotoError("");
    setHasUnsavedEdits(false);
    setShowDiscardConfirm(false);
    setIsEditing(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleCancelEdit() {
    if (!hasUnsavedEdits) {
      setIsEditing(false);
      setShowDiscardConfirm(false);
      return;
    }
    setShowDiscardConfirm(true);
  }

  function handleConfirmDiscard() {
    setShowDiscardConfirm(false);
    setHasUnsavedEdits(false);
    setIsEditing(false);
  }

  function handleKeepEditing() {
    setShowDiscardConfirm(false);
  }

  async function handleSaveChanges(cleanData) {
    setIsSaving(true);
    const result = await updateRegistrant(id, cleanData);
    setIsSaving(false);

    if (result.ok) {
      // Keep the current signed photo_url if PATCH returned the raw row without photo_url
      const existingPhotoUrl = registrant ? registrant.photo_url : null;
      setRegistrant({
        ...result.registrant,
        photo_url:
          result.registrant.photo_url !== undefined
            ? result.registrant.photo_url
            : existingPhotoUrl
      });
      setHasUnsavedEdits(false);
      setShowDiscardConfirm(false);
      setIsEditing(false);
      setStatusMessage("Changes saved.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return result;
  }

  function handleOpenDeleteDialog() {
    setDeleteError("");
    setShowDeleteConfirm(true);
  }

  function handleCloseDeleteDialog() {
    if (isDeleting) return;
    setShowDeleteConfirm(false);
    setDeleteError("");
  }

  async function handleConfirmDelete() {
    if (isDeleting) return;

    setIsDeleting(true);
    setDeleteError("");

    const result = await deleteRegistrant(id);
    setIsDeleting(false);

    if (!result.ok) {
      setDeleteError(result.message);
      return;
    }

    navigate(backUrl, {
      replace: true,
      state: { flashMessage: result.message }
    });
  }

  const fullName = registrant
    ? [
        registrant.title,
        registrant.surname,
        registrant.first_name,
        registrant.other_names
      ]
        .filter(isNonEmptyPart)
        .join(" ")
    : "";

  const hasValidPhoto = Boolean(
    registrant && registrant.photo_url && !imageLoadFailed
  );

  return (
    <div className="glass admin-card-wide">
      <div className="admin-header-row">
        <Link
          to={backUrl}
          className="btn-secondary btn-small"
          style={{
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center"
          }}
        >
          &larr; Back to list
        </Link>

        {!isLoading && !errorMessage && registrant && !isEditing && (
          <div className="action-button-group">
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={handleEnterEditMode}
            >
              Edit
            </button>
            <button
              type="button"
              className="btn-danger btn-small"
              onClick={handleOpenDeleteDialog}
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {statusMessage && (
        <div className="flash-banner" role="status">
          {statusMessage}
        </div>
      )}

      {isLoading && <p className="admin-subtitle">Loading registrant details...</p>}

      {!isLoading && errorMessage && (
        <div className="server-error-box" role="alert">
          {errorMessage}
        </div>
      )}

      {!isLoading && !errorMessage && registrant && (
        <>
          {/* Hero Header with Circular Photo (or Initials Fallback) and Photo Controls */}
          <div className="detail-hero">
            {hasValidPhoto ? (
              <img
                src={registrant.photo_url}
                alt={fullName}
                className="avatar-photo"
                onError={function handleAvatarImageError() {
                  setImageLoadFailed(true);
                }}
              />
            ) : (
              <div className="avatar-circle" aria-hidden="true">
                {getInitials(registrant)}
              </div>
            )}

            <div className="detail-hero-info">
              <p className="detail-code">{registrant.meeting_code}</p>
              <h2 className="detail-name">{fullName}</h2>

              {!isEditing && (
                <div className="photo-actions-row">
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: "none" }}
                    onChange={handlePhotoSelected}
                  />

                  <button
                    type="button"
                    className="btn-secondary btn-small"
                    onClick={handleTriggerPhotoPicker}
                    disabled={isUploadingPhoto || isRemovingPhoto}
                  >
                    {isUploadingPhoto
                      ? "Uploading..."
                      : registrant.profile_picture_url
                        ? "Change photo"
                        : "Add photo"}
                  </button>

                  {registrant.profile_picture_url && (
                    <button
                      type="button"
                      className="btn-danger btn-small"
                      onClick={handleOpenRemovePhotoDialog}
                      disabled={isUploadingPhoto || isRemovingPhoto}
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {photoError && (
            <div
              className="server-error-box"
              role="alert"
              style={{ marginBottom: "16px" }}
            >
              {photoError}
            </div>
          )}

          {isEditing ? (
            <>
              {showDiscardConfirm && (
                <div className="server-error-box" role="alert">
                  <p style={{ margin: "0 0 10px" }}>
                    You have unsaved changes. Discard them?
                  </p>
                  <div className="action-button-group">
                    <button
                      type="button"
                      className="btn-secondary btn-small"
                      onClick={handleKeepEditing}
                    >
                      Keep editing
                    </button>
                    <button
                      type="button"
                      className="btn-danger btn-small"
                      onClick={handleConfirmDiscard}
                    >
                      Discard changes
                    </button>
                  </div>
                </div>
              )}

              <RegistrationForm
                key={registrant.updated_at || registrant.id}
                initialValues={buildFormValuesFromRegistrant(registrant)}
                onSubmit={handleSaveChanges}
                submitLabel="Save changes"
                submittingLabel="Saving..."
                isSubmitting={isSaving}
                onCancel={handleCancelEdit}
                onDirtyChange={setHasUnsavedEdits}
              />
            </>
          ) : (
            <>
              {/* SECTION 1: PERSONAL DETAILS */}
              <section className="form-section">
                <h3 className="section-heading">Personal Details</h3>
                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-label">Title</span>
                    <span className="detail-value">{displayText(registrant.title)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Surname</span>
                    <span className="detail-value">{displayText(registrant.surname)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">First Name</span>
                    <span className="detail-value">
                      {displayText(registrant.first_name)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Other Names</span>
                    <span className="detail-value">
                      {displayText(registrant.other_names)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Gender</span>
                    <span className="detail-value">{displayText(registrant.gender)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Age Range</span>
                    <span className="detail-value">
                      {displayText(registrant.age_range)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Marital Status</span>
                    <span className="detail-value">
                      {displayText(registrant.marital_status)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Occupation</span>
                    <span className="detail-value">
                      {displayText(registrant.occupation)}
                    </span>
                  </div>
                </div>
              </section>

              {/* SECTION 2: CONTACT DETAILS */}
              <section className="form-section">
                <h3 className="section-heading">Contact Details</h3>
                <div className="detail-grid">
                  <div className="detail-item field-full">
                    <span className="detail-label">Present Residential Address</span>
                    <span className="detail-value">
                      {displayText(registrant.address)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">City / Town</span>
                    <span className="detail-value">
                      {displayText(registrant.city_town)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">LGA</span>
                    <span className="detail-value">{displayText(registrant.lga)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">State</span>
                    <span className="detail-value">{displayText(registrant.state)}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Country</span>
                    <span className="detail-value">
                      {displayText(registrant.country)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Mobile Number</span>
                    <span className="detail-value">
                      {displayText(registrant.mobile_number)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Any Other Phone Number</span>
                    <span className="detail-value">
                      {displayText(registrant.other_phone)}
                    </span>
                  </div>
                  <div className="detail-item field-full">
                    <span className="detail-label">Email</span>
                    <span className="detail-value">{displayText(registrant.email)}</span>
                  </div>
                </div>
              </section>

              {/* SECTION 3: CHURCH & DISCIPLESHIP */}
              <section className="form-section">
                <h3 className="section-heading">Church &amp; Discipleship</h3>
                <div className="detail-grid">
                  <div className="detail-item">
                    <span className="detail-label">Church / Ministry</span>
                    <span className="detail-value">
                      {displayText(registrant.church_ministry)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Ministerial Call</span>
                    <span className="detail-value">
                      {displayText(registrant.ministerial_call)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">In Discipleship Relationship</span>
                    <span className="detail-value">
                      {displayBoolean(registrant.in_discipleship)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Under Whose Hand</span>
                    <span className="detail-value">
                      {displayText(registrant.discipleship_under)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Discipleship Study Centre</span>
                    <span className="detail-value">
                      {displayText(registrant.study_centre)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Attended Last Year</span>
                    <span className="detail-value">
                      {displayBoolean(registrant.attended_last_year)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Current Trulat Student</span>
                    <span className="detail-value">
                      {displayBoolean(registrant.is_trulat_student)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Trulat Set</span>
                    <span className="detail-value">
                      {displayText(registrant.trulat_set)}
                    </span>
                  </div>
                  <div className="detail-item field-full">
                    <span className="detail-label">Other Information</span>
                    <span className="detail-value">
                      {displayText(registrant.other_info)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Registered On</span>
                    <span className="detail-value">
                      {formatNigeriaDateTime(registrant.created_at)}
                    </span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Last Updated</span>
                    <span className="detail-value">
                      {formatNigeriaDateTime(registrant.updated_at)}
                    </span>
                  </div>
                </div>
              </section>
            </>
          )}
        </>
      )}

      {/* Remove Profile Photo Confirmation Modal */}
      {showRemovePhotoConfirm && registrant && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="remove-photo-title"
        >
          <div className="glass modal-card">
            <h3 id="remove-photo-title" className="admin-title">
              Remove Profile Photo
            </h3>
            <p className="admin-subtitle" style={{ marginTop: "8px" }}>
              Remove {fullName}&apos;s profile photo?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCloseRemovePhotoDialog}
                disabled={isRemovingPhoto}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmRemovePhoto}
                disabled={isRemovingPhoto}
              >
                {isRemovingPhoto ? "Removing..." : "Remove photo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Registrant Confirmation Modal Dialog */}
      {showDeleteConfirm && registrant && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div className="glass modal-card">
            <h3 id="delete-dialog-title" className="admin-title">
              Confirm Deletion
            </h3>
            <p className="admin-subtitle" style={{ marginTop: "8px" }}>
              Delete {fullName} ({registrant.meeting_code})? This cannot be undone.
            </p>

            {deleteError && (
              <div className="server-error-box" role="alert">
                {deleteError}
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleCloseDeleteDialog}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}