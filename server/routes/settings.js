import express from "express";
import { supabase } from "../lib/supabase.js";

const router = express.Router();

const PUBLIC_SETTING_KEYS = ["flier_url", "meeting_title", "theme_text"];

// GET /api/settings/public - Return ONLY the three whitelisted public settings
async function getPublicSettings(req, res, next) {
  try {
    const { data, error } = await supabase
      .from("settings")
      .select("key, value")
      .in("key", PUBLIC_SETTING_KEYS);

    if (error) {
      throw error;
    }

    const result = {
      flier_url: "",
      meeting_title: "",
      theme_text: ""
    };

    for (const row of data || []) {
      if (PUBLIC_SETTING_KEYS.includes(row.key)) {
        result[row.key] = typeof row.value === "string" ? row.value : "";
      }
    }

    return res.json({
      ok: true,
      flier_url: result.flier_url,
      meeting_title: result.meeting_title,
      theme_text: result.theme_text
    });
  } catch (err) {
    return next(err);
  }
}

router.get("/public", getPublicSettings);

export default router;