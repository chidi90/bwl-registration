import express from "express";
import { supabase } from "../lib/supabase.js";

const router = express.Router();

// GET /api/settings/public - Publicly readable flier URL only
async function getPublicSettings(req, res, next) {
  try {
    const { data, error } = await supabase
      .from("settings")
      .select("value")
      .eq("key", "flier_url")
      .maybeSingle();

    if (error) {
      throw error;
    }

    return res.json({
      ok: true,
      flier_url: data?.value || ""
    });
  } catch (err) {
    return next(err);
  }
}

router.get("/public", getPublicSettings);

export default router;