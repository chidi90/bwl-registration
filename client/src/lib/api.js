// API client helpers for public registration and authenticated admin endpoints
import { supabase } from "./supabase.js";

export const LOGIN_NOTICE_KEY = "bwl_admin_login_notice";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/+$/, "");

const REQUEST_TIMEOUT_MS = 20000;
const UPLOAD_TIMEOUT_MS = 30000;

// Fetch public settings (flier_url, meeting_title, theme_text) without authentication
export async function fetchPublicSettings() {
  const controller = new AbortController();
  const timeoutId = setTimeout(function abortSettingsRequest() {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/settings/public`, {
      method: "GET",
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(function ignoreJsonError() {
      return {};
    });

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        flier_url: "",
        meeting_title: "",
        theme_text: ""
      };
    }

    return {
      ok: true,
      flier_url: typeof data.flier_url === "string" ? data.flier_url : "",
      meeting_title:
        typeof data.meeting_title === "string" ? data.meeting_title : "",
      theme_text: typeof data.theme_text === "string" ? data.theme_text : ""
    };
  } catch {
    clearTimeout(timeoutId);
    return {
      ok: false,
      flier_url: "",
      meeting_title: "",
      theme_text: ""
    };
  }
}
// Submit a public registration to POST /api/register
export async function registerPerson(formData) {
  const controller = new AbortController();
  const timeoutId = setTimeout(function abortPublicRequest() {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_BASE_URL}/api/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(formData),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(function ignoreJsonError() {
      return {};
    });

    if (!response.ok || !data.ok) {
      const failure = {
        ok: false,
        message:
          data.message ||
          data.error ||
          "Something went wrong. Please try again."
      };
      if (data.field) {
        failure.field = data.field;
      }
      return failure;
    }

    return {
      ok: true,
      meeting_code: data.meeting_code
    };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err && err.name === "AbortError") {
      return {
        ok: false,
        message:
          "The request is taking too long. Please check your connection and try again."
      };
    }

    return {
      ok: false,
      message: "Something went wrong. Please try again."
    };
  }
}

// Authenticated fetch wrapper attaching the active Supabase admin access token
export async function adminFetch(path, options = {}) {
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();

  const token =
    sessionData && sessionData.session ? sessionData.session.access_token : "";

  if (sessionError || !token) {
    return {
      ok: false,
      status: 401,
      message: "Please log in to continue."
    };
  }

  const timeoutMs =
    typeof options.timeoutMs === "number" ? options.timeoutMs : REQUEST_TIMEOUT_MS;

  const controller = new AbortController();
  const timeoutId = setTimeout(function abortAdminRequest() {
    controller.abort();
  }, timeoutMs);

  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {})
  };

  let body = options.body;
  // Do NOT set Content-Type manually for FormData so the browser sets the multipart boundary
  if (body && typeof body === "object" && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method || "GET",
      headers,
      body,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(function ignoreJsonError() {
      return {};
    });

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        status: response.status,
        message:
          data.message ||
          data.error ||
          "Something went wrong. Please try again.",
        field: data.field || null
      };
    }

    return {
      ok: true,
      status: response.status,
      data
    };
  } catch (err) {
    clearTimeout(timeoutId);

    if (err && err.name === "AbortError") {
      return {
        ok: false,
        status: 408,
        message:
          "The request is taking too long. Please check your connection and try again."
      };
    }

    return {
      ok: false,
      status: 0,
      message: "Something went wrong. Please try again."
    };
  }
}

// Update an existing registrant via PATCH /api/admin/registrants/:id
export async function updateRegistrant(id, formData) {
  const result = await adminFetch(`/api/admin/registrants/${id}`, {
    method: "PATCH",
    body: formData
  });

  if (!result.ok) {
    const failure = {
      ok: false,
      message: result.message
    };
    if (result.field) {
      failure.field = result.field;
    }
    return failure;
  }

  return {
    ok: true,
    registrant: result.data.registrant
  };
}

// Permanently delete a registrant via DELETE /api/admin/registrants/:id
export async function deleteRegistrant(id) {
  const result = await adminFetch(`/api/admin/registrants/${id}`, {
    method: "DELETE"
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    };
  }

  return {
    ok: true,
    message: result.data.message || "Registrant deleted."
  };
}

// Register a new attendee from the admin portal via POST /api/admin/registrants
export async function createRegistrantAsAdmin(formData) {
  const result = await adminFetch("/api/admin/registrants", {
    method: "POST",
    body: formData
  });

  if (!result.ok) {
    const failure = {
      ok: false,
      message: result.message
    };
    if (result.field) {
      failure.field = result.field;
    }
    return failure;
  }

  return {
    ok: true,
    meeting_code: result.data.meeting_code
  };
}

// Upload or replace the public meeting flier via PUT /api/admin/flier
export async function uploadFlier(file) {
  const formData = new FormData();
  formData.append("image", file, "flier.jpg");

  const result = await adminFetch("/api/admin/flier", {
    method: "PUT",
    body: formData,
    timeoutMs: UPLOAD_TIMEOUT_MS
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    };
  }

  return {
    ok: true,
    flier_url: result.data.flier_url
  };
}

// Remove the current meeting flier via DELETE /api/admin/flier
export async function removeFlier() {
  const result = await adminFetch("/api/admin/flier", {
    method: "DELETE"
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    };
  }

  return {
    ok: true,
    message: result.data.message || "Flier removed."
  };
}

// Upload or replace a registrant's private profile picture via PUT /api/admin/registrants/:id/photo
export async function uploadPhoto(id, file) {
  const formData = new FormData();
  formData.append("image", file, "photo.jpg");

  const result = await adminFetch(`/api/admin/registrants/${id}/photo`, {
    method: "PUT",
    body: formData,
    timeoutMs: UPLOAD_TIMEOUT_MS
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    };
  }

  return {
    ok: true,
    message: result.data.message || "Profile photo updated."
  };
}

// Remove a registrant's profile picture via DELETE /api/admin/registrants/:id/photo
export async function removePhoto(id) {
  const result = await adminFetch(`/api/admin/registrants/${id}/photo`, {
    method: "DELETE"
  });

  if (!result.ok) {
    return {
      ok: false,
      message: result.message
    };
  }

  return {
    ok: true,
    message: result.data.message || "Photo removed."
  };
}

// Update meeting_title and theme_text via PUT /api/admin/settings
export async function updateSettings(formData) {
  const result = await adminFetch("/api/admin/settings", {
    method: "PUT",
    body: formData
  });

  if (!result.ok) {
    const failure = {
      ok: false,
      message: result.message
    };
    if (result.field) {
      failure.field = result.field;
    }
    return failure;
  }

  return {
    ok: true,
    meeting_title: result.data.meeting_title,
    theme_text: result.data.theme_text
  };
}