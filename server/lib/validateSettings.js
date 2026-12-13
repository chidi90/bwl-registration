// Clean and validate public page text settings (whitelist-only)

// Remove non-printable ASCII/Unicode control characters and collapse repeated spaces
function cleanSettingText(rawValue) {
  if (typeof rawValue !== "string") {
    return "";
  }

  return rawValue
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateSettings(body) {
  const safeBody = body && typeof body === "object" ? body : {};

  const meetingTitle = cleanSettingText(safeBody.meeting_title);
  const themeText = cleanSettingText(safeBody.theme_text);

  if (!meetingTitle) {
    return {
      error: {
        field: "meeting_title",
        message: "Please enter the meeting title."
      }
    };
  }

  if (meetingTitle.length > 80) {
    return {
      error: {
        field: "meeting_title",
        message: "The meeting title is too long. Please keep it under 80 characters."
      }
    };
  }

  if (!themeText) {
    return {
      error: {
        field: "theme_text",
        message: "Please enter the meeting theme."
      }
    };
  }

  if (themeText.length > 150) {
    return {
      error: {
        field: "theme_text",
        message: "The theme is too long. Please keep it under 150 characters."
      }
    };
  }

  // Return ONLY the two whitelisted fields—any extra keys in req.body are discarded
  return {
    error: null,
    data: {
      meeting_title: meetingTitle,
      theme_text: themeText
    }
  };
}