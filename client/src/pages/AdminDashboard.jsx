// Protected admin portal displaying searchable, filterable, paginated registrants
import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase.js";
import { adminFetch } from "../lib/api.js";
import { useDebounce } from "../lib/useDebounce.js";

const VALID_SORTS = ["surname_asc", "surname_desc", "code_asc", "newest"];
const VALID_GENDERS = ["Male", "Female"];

// Helper for filtering non-empty name parts without inline arrow functions
function isNonEmptyPart(part) {
  return Boolean(part && part.trim());
}

// Format title + surname + first name + other names cleanly
function formatFullName(person) {
  return [person.title, person.surname, person.first_name, person.other_names]
    .filter(isNonEmptyPart)
    .join(" ");
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read sanitized filter and pagination values from the URL query string
  const rawPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const rawSort = searchParams.get("sort") || "surname_asc";
  const sort = VALID_SORTS.includes(rawSort) ? rawSort : "surname_asc";

  const rawGender = searchParams.get("gender") || "";
  const gender = VALID_GENDERS.includes(rawGender) ? rawGender : "";

  const urlSearch = searchParams.get("search") || "";

  // Local input state keeps typing instant while debouncedSearch triggers API calls after 400ms
  const [searchInput, setSearchInput] = useState(urlSearch);
  const debouncedSearch = useDebounce(searchInput, 400);

  // Flash message passed after deleting a registrant
  const [flashMessage, setFlashMessage] = useState(function getInitialFlash() {
    if (location.state && typeof location.state.flashMessage === "string") {
      return location.state.flashMessage;
    }
    return "";
  });

  // Admin profile state
  const [adminEmail, setAdminEmail] = useState("");
  const [authError, setAuthError] = useState("");

  // Registrant list state
  const [registrants, setRegistrants] = useState([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  // Clear router location state once read so refreshing does not replay the flash banner
  useEffect(
    function clearLocationFlashState() {
      if (location.state && location.state.flashMessage) {
        navigate(`${location.pathname}${location.search}`, {
          replace: true,
          state: null
        });
      }
    },
    [location, navigate]
  );

  // Verify admin identity on mount
  useEffect(function loadAdminIdentity() {
    let isCurrent = true;

    async function fetchAdminMe() {
      const result = await adminFetch("/api/admin/me");
      if (!isCurrent) return;

      if (!result.ok) {
        setAuthError(result.message);
        return;
      }

      setAdminEmail(result.data.email);
    }

    fetchAdminMe();

    return function cleanup() {
      isCurrent = false;
    };
  }, []);

  // Push debounced search text into the URL query string and reset to page 1
  useEffect(
    function syncSearchToUrl() {
      const trimmed = debouncedSearch.trim();
      if (trimmed === urlSearch) {
        return;
      }

      const nextParams = new URLSearchParams(searchParams);
      if (trimmed) {
        nextParams.set("search", trimmed);
      } else {
        nextParams.delete("search");
      }
      nextParams.delete("page");
      setSearchParams(nextParams, { replace: true });
    },
    [debouncedSearch, urlSearch, searchParams, setSearchParams]
  );

  // Fetch matching registrants whenever URL filters or page change, ignoring stale responses
  useEffect(
    function loadRegistrantsList() {
      let isCurrent = true;

      async function fetchRegistrants() {
        setIsLoadingList(true);
        setListError("");

        const query = new URLSearchParams();
        query.set("page", String(page));
        query.set("sort", sort);
        if (gender) query.set("gender", gender);
        if (urlSearch) query.set("search", urlSearch);

        const result = await adminFetch(
          `/api/admin/registrants?${query.toString()}`
        );

        if (!isCurrent) {
          return;
        }

        setIsLoadingList(false);

        if (!result.ok) {
          setListError(result.message);
          return;
        }

        setRegistrants(result.data.registrants);
        setTotal(result.data.total);
        setPageSize(result.data.pageSize);
      }

      fetchRegistrants();

      return function cleanup() {
        isCurrent = false;
      };
    },
    [page, sort, gender, urlSearch, reloadCount]
  );

  function handleSearchInputChange(event) {
    setSearchInput(event.target.value);
  }

  function handleSortChange(event) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("sort", event.target.value);
    nextParams.delete("page");
    setSearchParams(nextParams);
  }

  function handleGenderChange(event) {
    const nextParams = new URLSearchParams(searchParams);
    if (event.target.value) {
      nextParams.set("gender", event.target.value);
    } else {
      nextParams.delete("gender");
    }
    nextParams.delete("page");
    setSearchParams(nextParams);
  }

  function handleClearFilters() {
    setSearchInput("");
    setSearchParams({});
  }

  function handlePrevPage() {
    if (page <= 1) return;
    const nextParams = new URLSearchParams(searchParams);
    if (page - 1 === 1) {
      nextParams.delete("page");
    } else {
      nextParams.set("page", String(page - 1));
    }
    setSearchParams(nextParams);
  }

  function handleNextPage() {
    if (page * pageSize >= total) return;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("page", String(page + 1));
    setSearchParams(nextParams);
  }

  function handleRetryFetch() {
    setReloadCount(reloadCount + 1);
  }

  function handleDismissFlash() {
    setFlashMessage("");
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    navigate("/admin/login", { replace: true });
  }

  const startItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);
  const hasPrevPage = page > 1;
  const hasNextPage = page * pageSize < total;
  const currentSearchString = searchParams.toString();

  return (
    <div className="glass admin-card-wide admin-portal-wide">
      <div className="admin-header-row">
        <div>
          <h2 className="admin-title">Registrar Portal</h2>
          {adminEmail && (
            <p className="admin-subtitle" style={{ marginBottom: 0 }}>
              Logged in as {adminEmail}
            </p>
          )}
        </div>

        <div className="action-button-group">
          <Link
            to="/admin/flier"
            className="btn-secondary btn-small"
            style={{
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            Meeting flier
          </Link>

          <Link
            to="/admin/register"
            className="btn-primary btn-small"
            style={{
              width: "auto",
              marginTop: 0,
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center"
            }}
          >
            + Register someone
          </Link>

          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </div>

      {flashMessage && (
        <div className="flash-banner" role="status">
          <span>{flashMessage}</span>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={handleDismissFlash}
          >
            Dismiss
          </button>
        </div>
      )}

      {authError && (
        <div className="server-error-box" role="alert">
          {authError}
        </div>
      )}

      {/* Search, Sort, and Gender Filter Controls */}
      <div className="filter-bar">
        <div className="form-field">
          <label className="field-label" htmlFor="filter-search">
            Search
          </label>
          <input
            id="filter-search"
            type="search"
            maxLength={60}
            className="text-input"
            placeholder="Search name or meeting code"
            value={searchInput}
            onChange={handleSearchInputChange}
          />
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="filter-sort">
            Sort by
          </label>
          <select
            id="filter-sort"
            className="select-input"
            value={sort}
            onChange={handleSortChange}
          >
            <option value="surname_asc">Surname A-Z</option>
            <option value="surname_desc">Surname Z-A</option>
            <option value="code_asc">Meeting code</option>
            <option value="newest">Newest first</option>
          </select>
        </div>

        <div className="form-field">
          <label className="field-label" htmlFor="filter-gender">
            Gender
          </label>
          <select
            id="filter-gender"
            className="select-input"
            value={gender}
            onChange={handleGenderChange}
          >
            <option value="">All</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>

        <div className="filter-actions">
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={handleClearFilters}
          >
            Clear filters
          </button>
        </div>
      </div>

      {/* Loading State */}
      {isLoadingList && (
        <p className="admin-subtitle">Loading registrants...</p>
      )}

      {/* Friendly Error State with Retry */}
      {!isLoadingList && listError && (
        <div className="server-error-box" role="alert">
          <p style={{ margin: "0 0 10px" }}>{listError}</p>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={handleRetryFetch}
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty Search Result State */}
      {!isLoadingList && !listError && registrants.length === 0 && (
        <div className="empty-state-box">
          <p style={{ margin: "0 0 8px", fontWeight: 700 }}>
            No registrants match your search.
          </p>
          <p style={{ margin: 0, fontSize: "0.9rem" }}>
            Try clearing your filters or searching with a different name or code.
          </p>
        </div>
      )}

      {/* Results List (Mobile Cards + Desktop Table) */}
      {!isLoadingList && !listError && registrants.length > 0 && (
        <>
          <p className="results-summary">
            Showing {startItem}-{endItem} of {total}
          </p>

          {/* Mobile Tappable Cards */}
          <div className="registrant-cards">
            {registrants.map((person) => (
              <Link
                key={person.id}
                to={`/admin/registrants/${person.id}`}
                state={{ backSearch: currentSearchString }}
                className="registrant-card-link"
              >
                <div className="reg-card-top">
                  <span className="reg-code-tag">{person.meeting_code}</span>
                  <span className="reg-card-meta">
                    {person.gender || "—"} &bull; {person.age_range}
                  </span>
                </div>
                <p className="reg-card-name">{formatFullName(person)}</p>
                <p className="reg-card-meta">
                  Phone: {person.mobile_number || "—"}
                </p>
              </Link>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="registrant-table-wrap">
            <table className="registrant-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Full Name</th>
                  <th>Gender</th>
                  <th>Age Range</th>
                  <th>Mobile Number</th>
                </tr>
              </thead>
              <tbody>
                {registrants.map((person) => (
                  <tr key={person.id}>
                    <td>
                      <Link
                        to={`/admin/registrants/${person.id}`}
                        state={{ backSearch: currentSearchString }}
                        className="table-row-link"
                      >
                        {person.meeting_code}
                      </Link>
                    </td>
                    <td>
                      <Link
                        to={`/admin/registrants/${person.id}`}
                        state={{ backSearch: currentSearchString }}
                        className="table-row-link"
                      >
                        {formatFullName(person)}
                      </Link>
                    </td>
                    <td>{person.gender || "—"}</td>
                    <td>{person.age_range}</td>
                    <td>{person.mobile_number || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Previous / Next Pagination Controls */}
          <div className="pagination-bar">
            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={handlePrevPage}
              disabled={!hasPrevPage}
            >
              &larr; Previous
            </button>

            <span className="results-summary" style={{ margin: 0 }}>
              Page {page}
            </span>

            <button
              type="button"
              className="btn-secondary btn-small"
              onClick={handleNextPage}
              disabled={!hasNextPage}
            >
              Next &rarr;
            </button>
          </div>
        </>
      )}
    </div>
  );
}