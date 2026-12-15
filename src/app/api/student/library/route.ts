import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getStudentStudioData } from "@/lib/student/studentRepository";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

export const dynamic = "force-dynamic";

const songFields = {
  title: z.string().trim().min(1).max(160),
  musicalKey: z.string().trim().min(1).max(40).default("C"),
  lyrics: z.string().max(30_000).default(""),
  melodyNotes: z.string().max(20_000).default(""),
  chordCues: z.array(z.object({ line: z.number().int().min(0).max(1000), chord: z.string().trim().max(40) })).max(1000).default([]),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).default([]),
  notes: z.string().max(5000).default(""),
  sourceUrl: z.string().trim().url().max(1000).optional().or(z.literal("")),
};
const songFieldsSchema = z.object(songFields);

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_song"), ...songFieldsSchema.shape }),
  z.object({ action: z.literal("update_song"), id: z.string().uuid(), ...songFieldsSchema.shape }),
  z.object({ action: z.literal("archive_song"), id: z.string().uuid() }),
  z.object({ action: z.literal("delete_song"), id: z.string().uuid() }),
  z.object({ action: z.literal("duplicate_song"), id: z.string().uuid() }),
  z.object({ action: z.literal("save_arrangement"), sourceKirtanId: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(160) }),
  z.object({ action: z.literal("create_setlist"), title: z.string().trim().min(1).max(120) }),
  z.object({ action: z.literal("delete_setlist"), id: z.string().uuid() }),
  z.object({ action: z.literal("add_to_setlist"), setlistId: z.string().uuid(), songId: z.string().uuid() }),
  z.object({ action: z.literal("remove_from_setlist"), setlistId: z.string().uuid(), songId: z.string().uuid() }),
  z.object({ action: z.literal("move_setlist_item"), setlistId: z.string().uuid(), songId: z.string().uuid(), direction: z.enum(["up", "down"]) }),
]);

type SongInput = z.infer<typeof songFieldsSchema>;

function dbSong(userId: string, input: SongInput) {
  return {
    user_id: userId,
    title: input.title,
    musical_key: input.musicalKey,
    lyrics: input.lyrics,
    melody_notes: input.melodyNotes,
    chord_cues: input.chordCues,
    tags: [...new Set(input.tags)],
    notes: input.notes,
    source_url: input.sourceUrl || null,
    updated_at: new Date().toISOString(),
  };
}

export async function GET(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  if (ctx.userId === LOCAL_TEST_USER_ID) {
    const studio = await getStudentStudioData(ctx.userId);
    return jsonWithDeviceCookie(ctx, {
      mode: ctx.mode,
      profile: {
        fullName: ctx.profile.fullName,
        avatarUrl: ctx.profile.avatarUrl,
      },
      songs: [],
      setlists: [],
      favorites: [],
      kirtans: studio.kirtans.map(({ id, title, slug, learning_key, cover_image }) => ({ id, title, slug, learning_key, cover_image })),
    });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Library storage is not configured on the server." }, { status: 503 });

  const [songsRes, listsRes, favoritesRes, kirtansRes] = await Promise.all([
    admin.from("student_library_songs").select("id,title,song_kind,source_kirtan_id,musical_key,lyrics,melody_notes,chord_cues,tags,notes,source_url,created_at,updated_at").eq("user_id", ctx.userId).is("archived_at", null).order("updated_at", { ascending: false }).limit(100),
    admin.from("student_library_setlists").select("id,title,created_at,updated_at").eq("user_id", ctx.userId).order("updated_at", { ascending: false }).limit(50),
    admin.from("student_favorites").select("item_type,item_id").eq("user_id", ctx.userId).eq("item_type", "kirtan").limit(100),
    admin.from("kirtans").select("id,title,slug,learning_key,cover_image,is_public_preview,is_published").eq("is_published", true).order("sort_order", { ascending: true }).limit(100),
  ]);

  if (songsRes.error || listsRes.error) {
    console.error("Student library tables are unavailable. Apply supabase_student_library.sql.", songsRes.error || listsRes.error);
    return NextResponse.json({ error: "Your Library is not ready yet. Apply the student library migration, then try again.", code: "LIBRARY_MIGRATION_REQUIRED" }, { status: 503 });
  }

  const setlists = listsRes.data ?? [];
  const setlistIds = setlists.map((list) => list.id);
  const itemsRes = setlistIds.length
    ? await admin.from("student_library_setlist_items").select("id,setlist_id,song_id,sort_order").eq("user_id", ctx.userId).in("setlist_id", setlistIds).order("sort_order", { ascending: true }).order("created_at", { ascending: true })
    : { data: [], error: null };
  if (itemsRes.error) {
    console.error("Unable to load student setlist items.", itemsRes.error);
    return NextResponse.json({ error: "Could not load your setlists. Please retry." }, { status: 503 });
  }

  const canSeeAll = ctx.isEnrolledInCourse("recorded-bhakti-foundation");
  const kirtans = (kirtansRes.data ?? [])
    .filter((k) => canSeeAll || k.is_public_preview)
    .map(({ id, title, slug, learning_key, cover_image }) => ({ id, title, slug, learning_key, cover_image }));
  const allowedKirtanIds = new Set(kirtans.map((k) => k.id));
  const favorites = (favoritesRes.data ?? []).filter((favorite) => allowedKirtanIds.has(favorite.item_id));

  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile: {
      fullName: ctx.profile.fullName,
      avatarUrl: ctx.profile.avatarUrl,
    },
    songs: songsRes.data ?? [],
    setlists: setlists.map((list) => ({
      ...list,
      items: (itemsRes.data ?? []).filter((item) => item.setlist_id === list.id),
    })),
    favorites,
    kirtans,
  });
}

export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: "Invalid Library action." }, { status: 400 });
  if (ctx.userId === LOCAL_TEST_USER_ID) return jsonWithDeviceCookie(ctx, { success: true, mode: ctx.mode });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Library storage is not configured on the server." }, { status: 503 });
  const action = parsed.data;

  if (action.action === "create_song") {
    const { data, error } = await admin.from("student_library_songs").insert(dbSong(ctx.userId, action)).select("id").single();
    if (error) return NextResponse.json({ error: "Could not save this song." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "update_song") {
    const { id, ...input } = action;
    const { data, error } = await admin.from("student_library_songs").update(dbSong(ctx.userId, input)).eq("id", id).eq("user_id", ctx.userId).is("archived_at", null).select("id").maybeSingle();
    if (error) return NextResponse.json({ error: "Could not update this song." }, { status: 500 });
    if (!data) return NextResponse.json({ error: "Song not found in your Library." }, { status: 404 });
    return jsonWithDeviceCookie(ctx, { success: true, updated: true });
  }

  if (action.action === "archive_song") {
    const { error } = await admin.from("student_library_songs").update({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", action.id).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not archive this song." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  if (action.action === "delete_song") {
    const { error } = await admin.from("student_library_songs").delete().eq("id", action.id).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not delete this song." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  if (action.action === "duplicate_song") {
    const { data: original, error: readError } = await admin
      .from("student_library_songs")
      .select("title,song_kind,source_kirtan_id,musical_key,lyrics,melody_notes,chord_cues,tags,notes,source_url")
      .eq("id", action.id)
      .eq("user_id", ctx.userId)
      .is("archived_at", null)
      .maybeSingle();
    if (readError || !original) return NextResponse.json({ error: "Song not found in your Library." }, { status: 404 });
    const { data, error } = await admin
      .from("student_library_songs")
      .insert({ ...original, user_id: ctx.userId, title: `${original.title} (copy)` })
      .select("id")
      .single();
    if (error) return NextResponse.json({ error: "Could not duplicate this song." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "save_arrangement") {
    const { data: kirtan, error: kirtanError } = await admin.from("kirtans").select("id,title,learning_key,is_public_preview,is_published").eq("id", action.sourceKirtanId).eq("is_published", true).maybeSingle();
    if (kirtanError || !kirtan || (!kirtan.is_public_preview && !ctx.isEnrolledInCourse("recorded-bhakti-foundation"))) {
      return NextResponse.json({ error: "This kirtan is not available for your account." }, { status: 404 });
    }
    const { data: lyricRows, error: lyricsError } = await admin
      .from("kirtan_lyrics")
      .select("line_order,segments,phonetic_line,translation_line")
      .eq("kirtan_id", kirtan.id)
      .order("line_order", { ascending: true });
    if (lyricsError) return NextResponse.json({ error: "Could not prepare a personal copy of this kirtan." }, { status: 500 });
    const sourceLines = (lyricRows ?? []).map((line) => {
      const segments = Array.isArray(line.segments)
        ? line.segments as Array<{ chord?: string; text?: string }>
        : [];
      return {
        lyric: segments.map((segment) => segment.text || "").join(""),
        cues: segments.flatMap((segment) => segment.chord ? [{ line: Math.max(0, line.line_order - 1), chord: segment.chord }] : []),
        phonetic: line.phonetic_line || "",
        translation: line.translation_line || "",
      };
    });
    const { data, error } = await admin.from("student_library_songs").insert({
      user_id: ctx.userId,
      title: action.title,
      song_kind: "arrangement",
      source_kirtan_id: kirtan.id,
      musical_key: kirtan.learning_key,
      lyrics: sourceLines.map((line) => line.lyric).join("\n"),
      melody_notes: sourceLines.map((line) => line.phonetic).filter(Boolean).join("\n"),
      chord_cues: sourceLines.flatMap((line) => line.cues),
      tags: [],
      notes: `Personal arrangement of ${kirtan.title}. The official kirtan remains unchanged.\n\n${sourceLines.map((line) => line.translation).filter(Boolean).join("\n")}`,
    }).select("id").single();
    if (error) return NextResponse.json({ error: "Could not save this personal arrangement." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "create_setlist") {
    const { data, error } = await admin.from("student_library_setlists").insert({ user_id: ctx.userId, title: action.title }).select("id").single();
    if (error) return NextResponse.json({ error: "Could not create this setlist." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "delete_setlist") {
    const { error } = await admin.from("student_library_setlists").delete().eq("id", action.id).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not delete this setlist." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  const { setlistId, songId } = action;
  const [listRes, songRes] = await Promise.all([
    admin.from("student_library_setlists").select("id").eq("id", setlistId).eq("user_id", ctx.userId).maybeSingle(),
    admin.from("student_library_songs").select("id").eq("id", songId).eq("user_id", ctx.userId).is("archived_at", null).maybeSingle(),
  ]);
  if (!listRes.data || !songRes.data) return NextResponse.json({ error: "Setlist or song not found in your Library." }, { status: 404 });

  if (action.action === "move_setlist_item") {
    const { data: items, error } = await admin
      .from("student_library_setlist_items")
      .select("id,song_id,sort_order,created_at")
      .eq("setlist_id", setlistId)
      .eq("user_id", ctx.userId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) return NextResponse.json({ error: "Could not reorder this setlist." }, { status: 500 });
    const ordered = items ?? [];
    const currentIndex = ordered.findIndex((item) => item.song_id === songId);
    const targetIndex = currentIndex + (action.direction === "up" ? -1 : 1);
    if (currentIndex < 0) return NextResponse.json({ error: "Song is not in this setlist." }, { status: 404 });
    if (targetIndex < 0 || targetIndex >= ordered.length) return jsonWithDeviceCookie(ctx, { success: true });
    [ordered[currentIndex], ordered[targetIndex]] = [ordered[targetIndex], ordered[currentIndex]];
    const updates = await Promise.all(ordered.map((item, sortOrder) =>
      admin.from("student_library_setlist_items").update({ sort_order: sortOrder }).eq("id", item.id).eq("user_id", ctx.userId),
    ));
    if (updates.some((result) => result.error)) return NextResponse.json({ error: "Could not reorder this setlist." }, { status: 500 });
    await admin.from("student_library_setlists").update({ updated_at: new Date().toISOString() }).eq("id", setlistId).eq("user_id", ctx.userId);
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  if (action.action === "add_to_setlist") {
    const { data: lastItem } = await admin
      .from("student_library_setlist_items")
      .select("sort_order")
      .eq("setlist_id", setlistId)
      .eq("user_id", ctx.userId)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await admin.from("student_library_setlist_items").upsert({ setlist_id: setlistId, song_id: songId, user_id: ctx.userId, sort_order: (lastItem?.sort_order ?? -1) + 1 }, { onConflict: "setlist_id,song_id", ignoreDuplicates: true });
    if (error) return NextResponse.json({ error: "Could not add this song to the setlist." }, { status: 500 });
    await admin.from("student_library_setlists").update({ updated_at: new Date().toISOString() }).eq("id", setlistId).eq("user_id", ctx.userId);
  } else {
    const { error } = await admin.from("student_library_setlist_items").delete().eq("setlist_id", setlistId).eq("song_id", songId).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not remove this song from the setlist." }, { status: 500 });
  }
  return jsonWithDeviceCookie(ctx, { success: true });
}
