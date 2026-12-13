// Admin API routes protected by checkAdmin authentication and authorization
import express from "express";
import { checkAdmin } from "../middleware/checkAdmin.js";
import { supabase } from "../lib/supabase.js";
import { sendError } from "../lib/errors.js";
import { validateRegistration } from "../lib/validateRegistration.js";
import {
  uploadFlierMiddleware,
  uploadPhotoMiddleware,
  validateUploadedImage
} from "../lib/imageUpload.js";
import { validateSettings } from "../lib/validateSettings.js";

const router = express.Router();

// Protect every route in this router with checkAdmin
router.use(checkAdmin);

// Whitelisted sort keys and allowed gender filters
const ALLOWED_SORTS = ["surname_asc", "surname_desc", "code_asc", "newest"];
const ALLOWED_GENDERS = ["Male", "Female"];
const FIXED_PAGE_SIZE = 20;

// Pattern to verify standard UUID strings before querying Postgres
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Remove characters that act as PostgREST filter delimiters or SQL LIKE wildcards
function sanitizeSearchTerm(rawSearch) {
  if (typeof rawSearch !== "string") {
    return "";
  }

  return rawSearch
    .trim()
    .slice(0, 60)
    .replace(/[,()%_\\*]/g, "")
    .trim();
}

// Extract the storage file path inside the "fliers" bucket from a saved public URL
function extractFlierPathFromUrl(publicUrl) {
  if (!publicUrl || typeof publicUrl !== "string") {
    return null;
  }

  const marker = "/storage/v1/object/public/fliers/";
  const index = publicUrl.indexOf(marker);
  if (index === -1) {
    return null;
  }

  const rawPath = publicUrl.slice(index + marker.length).split("?")[0];
  return decodeURIComponent(rawPath) || null;
}

// Safely remove a file from a Supabase Storage bucket without crashing if cleanup fails
async function deleteStorageFileSafely(bucketName, filePath) {
  if (!filePath) {
    return;
  }

  try {
    const { error } = await supabase.storage
      .from(bucketName)
      .remove([filePath]);

    if (error) {
      console.error(
        `Storage cleanup failed in "${bucketName}" for "${filePath}":`,
        error.message
      );
    }
  } catch (err) {
    console.error(
      `Unexpected storage cleanup error in "${bucketName}" for "${filePath}":`,
      err
    );
  }
}

// Check settings and auto-mark a new registrant present when enabled
async function markInitialAttendanceIfEnabled(registrantId) {
  try {
    const { data: rows, error: settingsError } = await supabase
      .from("settings")
      .select("key, value")
      .in("key", ["current_year", "auto_mark_present"]);

    if (settingsError || !rows) {
      return;
    }

    const settings = {};
    for (const row of rows) {
      settings[row.key] = row.value;
    }

    if (settings.auto_mark_present !== "true") {
      return;
    }

    const year = Number.parseInt(settings.current_year, 10);
    if (Number.isNaN(year)) {
      return;
    }

    await supabase
      .from("attendance")
      .insert({ registrant_id: registrantId, year });
  } catch (err) {
    console.error("Unexpected error in markInitialAttendanceIfEnabled:", err);
  }
}

// Return the verified admin's email address to confirm active admin access
function handleGetAdminMe(req, res) {
  return res.json({
    ok: true,
    email: req.adminEmail
  });
}

// GET /api/admin/registrants - List registrants with pagination, sorting, and search
async function handleListRegistrants(req, res) {
  try {
    const parsedPage = Number.parseInt(req.query.page, 10);
    const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
    const pageSize = FIXED_PAGE_SIZE;

    const rawSort = typeof req.query.sort === "string" ? req.query.sort.trim() : "";
    const sort = ALLOWED_SORTS.includes(rawSort) ? rawSort : "surname_asc";

    const rawGender =
      typeof req.query.gender === "string" ? req.query.gender.trim() : "";
    const gender = ALLOWED_GENDERS.includes(rawGender) ? rawGender : "";

    const cleanSearch = sanitizeSearchTerm(req.query.search);

    let query = supabase
      .from("registrants")
      .select(
        "id, meeting_code, title, surname, first_name, other_names, gender, age_range, mobile_number",
        { count: "exact" }
      );

    if (gender) {
      query = query.eq("gender", gender);
    }

    if (cleanSearch) {
      const pattern = `%${cleanSearch}%`;
      query = query.or(
        `surname.ilike.${pattern},first_name.ilike.${pattern},other_names.ilike.${pattern},meeting_code.ilike.${pattern}`
      );
    }

    if (sort === "surname_desc") {
      query = query
        .order("surname", { ascending: false })
        .order("first_name", { ascending: false });
    } else if (sort === "code_asc") {
      query = query.order("meeting_code", { ascending: true });
    } else if (sort === "newest") {
      query = query.order("created_at", { ascending: false });
    } else {
      query = query
        .order("surname", { ascending: true })
        .order("first_name", { ascending: true });
    }

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, count, error } = await query;

    if (error) {
      console.error("Failed to list registrants:", error.message);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    return res.json({
      ok: true,
      registrants: data || [],
      total: count || 0,
      page,
      pageSize
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/admin/registrants:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// POST /api/admin/registrants - Register a new person from the admin portal
async function handleCreateRegistrant(req, res) {
  try {
    const { error: validationError, data: cleanData } = validateRegistration(
      req.body
    );
    if (validationError) {
      return sendError(res, 400, validationError.message, validationError.field);
    }

    const { data: registrant, error: insertError } = await supabase
      .from("registrants")
      .insert(cleanData)
      .select("id, meeting_code")
      .single();

    if (insertError) {
      if (insertError.code === "23505") {
        return sendError(
          res,
          409,
          "This person is already registered with the same names and age range."
        );
      }

      if (insertError.code === "23514") {
        return sendError(
          res,
          400,
          "One or more selected values are invalid. Please review your details and try again."
        );
      }

      console.error("Admin registrant insert failed:", insertError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    await markInitialAttendanceIfEnabled(registrant.id);

    return res.status(201).json({
      ok: true,
      meeting_code: registrant.meeting_code,
      message: "Registration successful!"
    });
  } catch (err) {
    console.error("Unexpected error in POST /api/admin/registrants:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// GET /api/admin/registrants/:id - Fetch registrant details + temporary signed photo URL
async function handleGetRegistrantById(req, res) {
  try {
    const { id } = req.params;

    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    const { data, error } = await supabase
      .from("registrants")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error("Failed to fetch registrant detail:", error.message);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!data) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may have been removed."
      );
    }

    // Generate a 1-hour signed URL if a private profile photo path exists
    let photoUrl = null;
    if (data.profile_picture_url) {
      try {
        const { data: signedData, error: signError } = await supabase.storage
          .from("profile-pictures")
          .createSignedUrl(data.profile_picture_url, 3600);

        if (signError) {
          console.error(
            "Failed to sign profile picture URL:",
            signError.message
          );
        } else if (signedData && signedData.signedUrl) {
          photoUrl = signedData.signedUrl;
        }
      } catch (signErr) {
        console.error("Unexpected error signing profile picture URL:", signErr);
      }
    }

    return res.json({
      ok: true,
      registrant: {
        ...data,
        photo_url: photoUrl
      }
    });
  } catch (err) {
    console.error("Unexpected error in GET /api/admin/registrants/:id:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// PATCH /api/admin/registrants/:id - Update registrant fields (never touches profile_picture_url)
async function handleUpdateRegistrant(req, res) {
  try {
    const { id } = req.params;

    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    // Strip any forbidden fields so a client cannot overwrite id, meeting_code, or profile_picture_url
    const safeBody = { ...(req.body || {}) };
    delete safeBody.id;
    delete safeBody.meeting_code;
    delete safeBody.created_at;
    delete safeBody.profile_picture_url;

    const { error: validationError, data: cleanData } =
      validateRegistration(safeBody);
    if (validationError) {
      return sendError(res, 400, validationError.message, validationError.field);
    }

    // Explicitly ensure profile_picture_url is never included in the database update
    delete cleanData.profile_picture_url;

    const { data: updated, error: updateError } = await supabase
      .from("registrants")
      .update(cleanData)
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (updateError) {
      if (updateError.code === "23505") {
        return sendError(
          res,
          409,
          "Another registrant already has those exact names and age range."
        );
      }

      console.error("Failed to update registrant:", updateError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!updated) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may have been removed."
      );
    }

    return res.json({
      ok: true,
      registrant: updated
    });
  } catch (err) {
    console.error("Unexpected error in PATCH /api/admin/registrants/:id:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// DELETE /api/admin/registrants/:id - Delete registrant and clean up their storage photo
async function handleDeleteRegistrant(req, res) {
  try {
    const { id } = req.params;

    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    // Fetch photo path before deleting the database row
    const { data: existing, error: fetchError } = await supabase
      .from("registrants")
      .select("id, profile_picture_url")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      console.error("Failed to check registrant before delete:", fetchError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!existing) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may already be deleted."
      );
    }

    const { error: deleteError } = await supabase
      .from("registrants")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error("Failed to delete registrant:", deleteError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    // Remove the registrant's profile picture from storage if one existed (log-only on failure)
    if (existing.profile_picture_url) {
      await deleteStorageFileSafely(
        "profile-pictures",
        existing.profile_picture_url
      );
    }

    return res.json({
      ok: true,
      message: "Registrant deleted."
    });
  } catch (err) {
    console.error("Unexpected error in DELETE /api/admin/registrants/:id:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// PUT /api/admin/flier - Validate, upload new flier with timestamp name, save URL, remove old file
async function handleUploadFlier(req, res, next) {
  try {
    const { ext, contentType } = validateUploadedImage(req.file);

    // Read previous flier_url so we can clean up the old storage file afterward
    const { data: oldSetting } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "flier_url")
      .maybeSingle();

    const oldFilePath = extractFlierPathFromUrl(oldSetting?.value);

    // Generate a unique timestamped filename so browsers never show a cached flier
    const newFileName = `flier-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("fliers")
      .upload(newFileName, req.file.buffer, {
        contentType,
        upsert: false
      });

    if (uploadError) {
      console.error("Failed to upload flier to Supabase Storage:", uploadError);
      return sendError(
        res,
        500,
        "We could not upload the flier right now. Please try again."
      );
    }

    const { data: publicUrlData } = supabase.storage
      .from("fliers")
      .getPublicUrl(newFileName);

    const newFlierUrl = publicUrlData.publicUrl;

    // Save the new flier URL in the settings table
    const { error: saveError } = await supabase
      .from("settings")
      .upsert(
        { key: "flier_url", value: newFlierUrl },
        { onConflict: "key" }
      );

    if (saveError) {
      console.error("Failed to save flier_url in settings:", saveError);
      // Roll back the newly uploaded file so it does not become orphaned
      await deleteStorageFileSafely("fliers", newFileName);
      return sendError(
        res,
        500,
        "We could not save the new flier. Please try again."
      );
    }

    // Delete the previous flier file from the bucket if one existed
    if (oldFilePath && oldFilePath !== newFileName) {
      await deleteStorageFileSafely("fliers", oldFilePath);
    }

    return res.json({
      ok: true,
      flier_url: newFlierUrl
    });
  } catch (err) {
    return next(err);
  }
}

// DELETE /api/admin/flier - Delete flier file from bucket and clear flier_url
async function handleRemoveFlier(req, res) {
  try {
    const { data: oldSetting, error: readError } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "flier_url")
      .maybeSingle();

    if (readError) {
      console.error("Failed to read current flier_url:", readError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    const oldFilePath = extractFlierPathFromUrl(oldSetting?.value);

    const { error: updateError } = await supabase
      .from("settings")
      .upsert({ key: "flier_url", value: "" }, { onConflict: "key" });

    if (updateError) {
      console.error("Failed to clear flier_url in settings:", updateError);
      return sendError(
        res,
        500,
        "We could not remove the flier right now. Please try again."
      );
    }

    if (oldFilePath) {
      await deleteStorageFileSafely("fliers", oldFilePath);
    }

    return res.json({
      ok: true,
      message: "Flier removed."
    });
  } catch (err) {
    console.error("Unexpected error in DELETE /api/admin/flier:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// PUT /api/admin/registrants/:id/photo - Upload private profile photo and save storage path
async function handleUploadRegistrantPhoto(req, res, next) {
  try {
    const { id } = req.params;

    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    const { ext, contentType } = validateUploadedImage(req.file);

    // Confirm the registrant exists before uploading
    const { data: registrant, error: fetchError } = await supabase
      .from("registrants")
      .select("id, profile_picture_url")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      console.error("Failed to verify registrant for photo upload:", fetchError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!registrant) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may have been removed."
      );
    }

    const oldPhotoPath = registrant.profile_picture_url;
    const newPhotoPath = `${id}/${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from("profile-pictures")
      .upload(newPhotoPath, req.file.buffer, {
        contentType,
        upsert: false
      });

    if (uploadError) {
      console.error("Failed to upload profile photo:", uploadError);
      return sendError(
        res,
        500,
        "We could not upload the photo right now. Please try again."
      );
    }

    // Save the storage PATH (not a URL) in registrants.profile_picture_url
    const { error: updateError } = await supabase
      .from("registrants")
      .update({ profile_picture_url: newPhotoPath })
      .eq("id", id);

    if (updateError) {
      console.error("Failed to save profile_picture_url path:", updateError);
      await deleteStorageFileSafely("profile-pictures", newPhotoPath);
      return sendError(
        res,
        500,
        "We could not save the profile photo. Please try again."
      );
    }

    // Delete the previous photo file if there was one
    if (oldPhotoPath && oldPhotoPath !== newPhotoPath) {
      await deleteStorageFileSafely("profile-pictures", oldPhotoPath);
    }

    return res.json({
      ok: true,
      message: "Profile photo updated."
    });
  } catch (err) {
    return next(err);
  }
}

// DELETE /api/admin/registrants/:id/photo - Remove profile photo file and clear DB column
async function handleRemoveRegistrantPhoto(req, res) {
  try {
    const { id } = req.params;

    if (!id || !UUID_PATTERN.test(id)) {
      return sendError(res, 400, "That registrant link is not valid.");
    }

    const { data: registrant, error: fetchError } = await supabase
      .from("registrants")
      .select("id, profile_picture_url")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      console.error("Failed to fetch registrant for photo removal:", fetchError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    if (!registrant) {
      return sendError(
        res,
        404,
        "We could not find that registrant. They may have been removed."
      );
    }

    const oldPhotoPath = registrant.profile_picture_url;

    const { error: updateError } = await supabase
      .from("registrants")
      .update({ profile_picture_url: null })
      .eq("id", id);

    if (updateError) {
      console.error("Failed to clear profile_picture_url:", updateError);
      return sendError(
        res,
        500,
        "We could not remove the photo right now. Please try again."
      );
    }

    if (oldPhotoPath) {
      await deleteStorageFileSafely("profile-pictures", oldPhotoPath);
    }

    return res.json({
      ok: true,
      message: "Photo removed."
    });
  } catch (err) {
    console.error(
      "Unexpected error in DELETE /api/admin/registrants/:id/photo:",
      err
    );
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

// Register all admin routes
router.get("/me", handleGetAdminMe);
router.get("/registrants", handleListRegistrants);
router.post("/registrants", handleCreateRegistrant);
router.get("/registrants/:id", handleGetRegistrantById);
router.patch("/registrants/:id", handleUpdateRegistrant);
router.delete("/registrants/:id", handleDeleteRegistrant);

// Flier routes
router.put("/flier", uploadFlierMiddleware, handleUploadFlier);
router.delete("/flier", handleRemoveFlier);

// Profile picture routes
router.put(
  "/registrants/:id/photo",
  uploadPhotoMiddleware,
  handleUploadRegistrantPhoto
);
router.delete("/registrants/:id/photo", handleRemoveRegistrantPhoto);

// PUT /api/admin/settings - Update whitelisted meeting_title and theme_text rows
async function handleUpdateSettings(req, res) {
  try {
    const { error: validationError, data: cleanData } = validateSettings(
      req.body
    );

    if (validationError) {
      return sendError(
        res,
        400,
        validationError.message,
        validationError.field
      );
    }

    const rowsToUpsert = [
      { key: "meeting_title", value: cleanData.meeting_title },
      { key: "theme_text", value: cleanData.theme_text }
    ];

    const { error: upsertError } = await supabase
      .from("settings")
      .upsert(rowsToUpsert, { onConflict: "key" });

    if (upsertError) {
      console.error("Failed to upsert page text settings:", upsertError);
      return sendError(
        res,
        500,
        "Something went wrong on our side. Please try again."
      );
    }

    return res.json({
      ok: true,
      meeting_title: cleanData.meeting_title,
      theme_text: cleanData.theme_text
    });
  } catch (err) {
    console.error("Unexpected error in PUT /api/admin/settings:", err);
    return sendError(
      res,
      500,
      "Something went wrong on our side. Please try again."
    );
  }
}

router.put("/settings", handleUpdateSettings);

export default router;