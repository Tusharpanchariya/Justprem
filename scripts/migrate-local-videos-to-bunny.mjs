#!/usr/bin/env node
/**
 * Migrates local MP4 course videos from ./course/chapter1/ to Bunny Stream
 * and links them to public.course_videos & public.lessons in Supabase.
 *
 * Does NOT delete local files; preserves local backups until Bunny playback is verified.
 *
 * Usage:
 *   node scripts/migrate-local-videos-to-bunny.mjs           # Lesson 1.1 only (default)
 *   node scripts/migrate-local-videos-to-bunny.mjs --all     # Chapters 1..4 -> Lessons 1.1..1.4
 *   node scripts/migrate-local-videos-to-bunny.mjs --dry-run # Inspect mapping without uploading
 */

import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_TARGETS = [
  {
    lessonId: "1.1",
    moduleId: "module-1",
    courseId: "recorded-bhakti-foundation",
    videoTitle: "Lesson 1.1 – Welcome to Just Prem",
    localPath: path.resolve("course", "chapter1", "Chapter 1 - Module 1.mp4"),
  },
  {
    lessonId: "1.2",
    moduleId: "module-1",
    courseId: "recorded-bhakti-foundation",
    videoTitle: "Lesson 1.2 – My Journey with Music & Bhakti",
    localPath: path.resolve("course", "chapter1", "Chapter 2 - Module 1.mp4"),
  },
  {
    lessonId: "1.3",
    moduleId: "module-1",
    courseId: "recorded-bhakti-foundation",
    videoTitle: "Lesson 1.3 – Introduction to Bhakti Yoga",
    localPath: path.resolve("course", "chapter1", "Chapter 3 - Module 1.mp4"),
  },
  {
    lessonId: "1.4",
    moduleId: "module-1",
    courseId: "recorded-bhakti-foundation",
    videoTitle: "Lesson 1.4 – Introduction to Nada Yoga & Mantra",
    localPath: path.resolve("course", "chapter1", "Chapter 4 - Module 1.mp4"),
  },
];

function loadEnvLocal() {
  const out = {};
  const envPath = path.resolve(".env.local");
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
  }
  return out;
}

async function bunnyJson(url, apiKey, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      AccessKey: apiKey,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Bunny API ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : {};
}

async function ensureCollection(libraryId, apiKey, name) {
  try {
    const list = await bunnyJson(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/collections?page=1&itemsPerPage=100`,
      apiKey,
    );
    const match = (list.items || []).find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (match) return match.guid;
    const created = await bunnyJson(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/collections`,
      apiKey,
      { method: "POST", body: JSON.stringify({ name }) },
    );
    return created.guid || null;
  } catch {
    return null;
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const includeAll = args.has("--all");
  const dryRun = args.has("--dry-run");

  const env = { ...loadEnvLocal(), ...process.env };
  const libraryId = (env.BUNNY_STREAM_LIBRARY_ID || "").trim();
  const apiKey = (env.BUNNY_STREAM_API_KEY || "").trim();
  const cdnHost = (env.BUNNY_STREAM_CDN_HOSTNAME || "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const supabaseUrl = (env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseSecret = (env.SUPABASE_SECRET_KEY || "").trim();

  const targets = includeAll ? DEFAULT_TARGETS : [DEFAULT_TARGETS[0]];

  console.log("Migration targets:");
  for (const t of targets) {
    const exists = fs.existsSync(t.localPath);
    const sizeMb = exists ? (fs.statSync(t.localPath).size / (1024 * 1024)).toFixed(1) : "MISSING";
    console.log(` - Lesson ${t.lessonId}: ${t.localPath} (${sizeMb} MB)`);
  }

  if (dryRun) {
    console.log("Dry run complete. No files uploaded.");
    return;
  }

  if (!libraryId || !apiKey) {
    throw new Error("Missing BUNNY_STREAM_LIBRARY_ID or BUNNY_STREAM_API_KEY in .env.local.");
  }
  if (!supabaseUrl || !supabaseSecret) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local.");
  }

  const supabase = createClient(supabaseUrl, supabaseSecret, { auth: { persistSession: false } });
  const collectionId = await ensureCollection(libraryId, apiKey, "recorded-bhakti-foundation / Module-01");

  for (const item of targets) {
    if (!fs.existsSync(item.localPath)) {
      console.warn(`Skipping Lesson ${item.lessonId}: file not found at ${item.localPath}`);
      continue;
    }

    const { data: existing } = await supabase
      .from("course_videos")
      .select("id, bunny_video_id, processing_status")
      .eq("lesson_id", item.lessonId)
      .eq("original_file_name", path.basename(item.localPath))
      .in("processing_status", ["processing", "ready"])
      .maybeSingle();

    if (existing) {
      console.log(`Lesson ${item.lessonId} already linked to Bunny GUID ${existing.bunny_video_id} (${existing.processing_status}).`);
      continue;
    }

    const stat = fs.statSync(item.localPath);
    console.log(`\nCreating Bunny video entry for Lesson ${item.lessonId}...`);
    const created = await bunnyJson(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`,
      apiKey,
      {
        method: "POST",
        body: JSON.stringify({
          title: item.videoTitle,
          ...(collectionId ? { collectionId } : {}),
        }),
      },
    );

    const videoGuid = created.guid;
    console.log(`Streaming ${(stat.size / (1024 * 1024)).toFixed(1)} MB -> Bunny GUID ${videoGuid}...`);

    const nodeStream = fs.createReadStream(item.localPath);
    const putRes = await fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoGuid)}`,
      {
        method: "PUT",
        headers: {
          AccessKey: apiKey,
          "Content-Type": "application/octet-stream",
          "Content-Length": String(stat.size),
        },
        body: Readable.toWeb(nodeStream),
        duplex: "half",
      },
    );

    if (!putRes.ok) {
      const errTxt = await putRes.text();
      throw new Error(`Bunny PUT upload failed for ${item.lessonId}: ${putRes.status} ${errTxt}`);
    }

    console.log("Upload stream completed. Polling initial processing details...");
    let details = await bunnyJson(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoGuid)}`,
      apiKey,
    );

    const startedWait = Date.now();
    while (details.status !== 3 && details.status !== 5 && Date.now() - startedWait < 120_000) {
      await new Promise((r) => setTimeout(r, 4000));
      details = await bunnyJson(
        `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoGuid)}`,
        apiKey,
      );
      console.log(`  Status=${details.status} EncodeProgress=${details.encodeProgress ?? 0}%`);
    }

    const processingStatus = details.status === 3 ? "ready" : details.status === 5 ? "failed" : "processing";
    const thumbnailUrl =
      cdnHost && details.thumbnailFileName
        ? `https://${cdnHost}/${encodeURIComponent(videoGuid)}/${details.thumbnailFileName}`
        : null;

    const { error: dbErr } = await supabase.from("course_videos").insert({
      course_id: item.courseId,
      module_id: item.moduleId,
      lesson_id: item.lessonId,
      bunny_library_id: libraryId,
      bunny_collection_id: collectionId,
      bunny_video_id: videoGuid,
      video_title: item.videoTitle,
      original_file_name: path.basename(item.localPath),
      video_duration_seconds: Math.round(Number(details.length || 0)) || null,
      video_size_bytes: stat.size,
      thumbnail_url: thumbnailUrl,
      playback_url: `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoGuid)}`,
      processing_status: processingStatus,
      upload_status: "completed",
      encode_progress: Number(details.encodeProgress ?? (processingStatus === "ready" ? 100 : 0)),
      is_published: processingStatus === "ready",
      display_order: 1,
    });

    if (dbErr) throw dbErr;

    if (processingStatus === "ready") {
      await supabase
        .from("lessons")
        .update({
          bunny_library_id: libraryId,
          bunny_video_id: videoGuid,
          ...(details.length > 0 ? { duration_seconds: Math.round(Number(details.length)) } : {}),
        })
        .eq("id", item.lessonId);
    }

    console.log(`Linked Lesson ${item.lessonId} -> Bunny GUID ${videoGuid} (${processingStatus}).`);
  }

  console.log("\nMigration complete. Verify playback in /student before removing ./course/chapter1 backups.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
