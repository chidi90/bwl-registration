// Read-only detail view for a single registrant
import { useState, useEffect } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { adminFetch } from "../lib/api.js";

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

export function RegistrantDetail() {
  const { id } = useParams();
  const location = useLocation();

  const [registrant, setRegistrant] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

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
    [id]
  );

  const fullName = registrant
    ? [
        registrant.title,
        registrant.surname,
        registrant.first_name,
        registrant.other_names
      ]
        .filter((part) => Boolean(part && part.trim()))
        .join(" ")
    : "";

  return (
    <div className="glass admin-card-wide">
      <div className="admin-header-row">
        <Link
          to={backUrl}
          className="btn-secondary btn-small"
          style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}
        >
          &larr; Back to list
        </Link>
      </div>

      {isLoading && <p className="admin-subtitle">Loading registrant details...</p>}

      {!isLoading && errorMessage && (
        <div className="server-error-box" role="alert">
          {errorMessage}
        </div>
      )}

      {!isLoading && !errorMessage && registrant && (
        <>
          {/* Hero Header with Circular Avatar Placeholder and Meeting Code */}
          <div className="detail-hero">
            <div className="avatar-circle" aria-hidden="true">
              {getInitials(registrant)}
            </div>
            <div>
              <p className="detail-code">{registrant.meeting_code}</p>
              <h2 className="detail-name">{fullName}</h2>
            </div>
          </div>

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
                <span className="detail-value">{displayText(registrant.first_name)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Other Names</span>
                <span className="detail-value">{displayText(registrant.other_names)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Gender</span>
                <span className="detail-value">{displayText(registrant.gender)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Age Range</span>
                <span className="detail-value">{displayText(registrant.age_range)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Marital Status</span>
                <span className="detail-value">
                  {displayText(registrant.marital_status)}
                </span>
              </div>
              <div className="detail-item">
                <span className="detail-label">Occupation</span>
                <span className="detail-value">{displayText(registrant.occupation)}</span>
              </div>
            </div>
          </section>

          {/* SECTION 2: CONTACT DETAILS */}
          <section className="form-section">
            <h3 className="section-heading">Contact Details</h3>
            <div className="detail-grid">
              <div className="detail-item field-full">
                <span className="detail-label">Present Residential Address</span>
                <span className="detail-value">{displayText(registrant.address)}</span>
              </div>
              <div className="detail-item">
                <span className="detail-label">City / Town</span>
                <span className="detail-value">{displayText(registrant.city_town)}</span>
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
                <span className="detail-value">{displayText(registrant.country)}</span>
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
                <span className="detail-value">{displayText(registrant.trulat_set)}</span>
              </div>
              <div className="detail-item field-full">
                <span className="detail-label">Other Information</span>
                <span className="detail-value">{displayText(registrant.other_info)}</span>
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
    </div>
  );
}