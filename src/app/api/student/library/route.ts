import { NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { getStudentStudioData } from "@/lib/student/studentRepository";
import { describeMusicLink, readMusicLink } from "@/lib/student/musicLink";
import { transposeChordSymbol } from "@/lib/student/musicTheory";
import { kirtanToSong } from "@/lib/student/songText";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";

export const dynamic = "force-dynamic";

const songFields = {
  title: z.string().trim().min(1).max(160),
  musicalKey: z.string().trim().min(1).max(40).default("C"),
  lyrics: z.string().max(30_000).default(""),
  melodyNotes: z.string().max(20_000).default(""),
  chordCues: z.array(z.object({ line: z.number().int().min(0).max(1000), chord: z.string().trim().max(40), at: z.number().int().min(0).max(2000).optional() })).max(1000).default([]),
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
  z.object({ action: z.literal("save_arrangement"), sourceKirtanId: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(160), semitones: z.number().int().min(0).max(11).default(0), positions: z.record(z.string().regex(/^\d{1,3}:\d{1,3}$/), z.number().min(-60).max(60)).default({}) }),
  z.object({ action: z.literal("pin_song"), id: z.string().uuid(), pinned: z.boolean() }),
  z.object({ action: z.literal("create_setlist"), title: z.string().trim().min(1).max(120) }),
  z.object({ action: z.literal("delete_setlist"), id: z.string().uuid() }),
  z.object({ action: z.literal("add_to_setlist"), setlistId: z.string().uuid(), songId: z.string().uuid() }),
  z.object({ action: z.literal("add_link"), setlistId: z.string().uuid(), url: z.string().trim().max(1000) }),
  z.object({ action: z.literal("remove_from_setlist"), setlistId: z.string().uuid(), itemId: z.string().uuid() }),
  z.object({ action: z.literal("order_setlist"), setlistId: z.string().uuid(), itemIds: z.array(z.string().uuid()).min(1).max(200) }),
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

  const studio = await getStudentStudioData(ctx.userId);
  const profile = { fullName: ctx.profile.fullName, avatarUrl: ctx.profile.avatarUrl };
  const kirtans = studio.kirtans
    .filter((kirtan) => kirtan.is_public_preview || ctx.isEnrolledInCourse(kirtan.course_id))
    .map(({ id, number, title, slug, learning_key }) => ({ id, number, title, slug, learning_key }));

  if (ctx.userId === LOCAL_TEST_USER_ID) {
    return jsonWithDeviceCookie(ctx, { mode: ctx.mode, profile, songs: [], setlists: [], requests: [], favorites: [], kirtans });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Library storage is not configured on the server." }, { status: 503 });

  const [songsRes, listsRes, requestsRes, itemsRes] = await Promise.all([
    admin.from("student_library_songs").select("id,title,song_kind,source_kirtan_id,musical_key,lyrics,melody_notes,chord_cues,tags,notes,source_url,is_pinned,created_at,updated_at").eq("user_id", ctx.userId).is("archived_at", null).order("updated_at", { ascending: false }).limit(100),
    admin.from("student_library_setlists").select("id,title,created_at,updated_at").eq("user_id", ctx.userId).order("updated_at", { ascending: false }).limit(50),
    admin.from("chord_requests").select("id,title,is_playlist,status,pdf_name,created_at").eq("user_id", ctx.userId).order("created_at", { ascending: false }).limit(50),
    admin.from("student_library_setlist_items").select("id,setlist_id,song_id,link_url,link_title,link_image,sort_order").eq("user_id", ctx.userId).order("sort_order", { ascending: true }).order("created_at", { ascending: true }),
  ]);

  if (songsRes.error || listsRes.error) {
    // 42P01 / PGRST205: a table is missing. 42703: a column is missing. 42501: the server may not read it.
    console.error("My Library cannot be read. Run supabase_student_library.sql, supabase_sound_of_devotion_part_2.sql and supabase_student_library_access.sql.", songsRes.error || listsRes.error);
    return NextResponse.json({ error: "Your Library is not available just now. Please try again later, or write to us and we will help you.", code: "LIBRARY_MIGRATION_REQUIRED" }, { status: 503 });
  }

  const setlists = listsRes.data ?? [];
  if (itemsRes.error) {
    console.error("Unable to load student setlist items.", itemsRes.error);
    return NextResponse.json({ error: "Could not load your playlists. Please retry." }, { status: 503 });
  }

  // The songs and playlists still open when only the chord requests cannot be read.
  if (requestsRes.error) console.error("Unable to load chord requests.", requestsRes.error);

  const favorites = studio.favorites.filter((favorite) => favorite.item_type === "kirtan" && kirtans.some((kirtan) => kirtan.id === favorite.item_id));

  return jsonWithDeviceCookie(ctx, {
    mode: ctx.mode,
    profile,
    songs: songsRes.data ?? [],
    setlists: setlists.map((list) => ({
      ...list,
      items: (itemsRes.data ?? []).filter((item) => item.setlist_id === list.id),
    })),
    requests: requestsRes.data ?? [],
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
    const kirtan = (await getStudentStudioData(ctx.userId)).kirtans.find((item) => item.id === action.sourceKirtanId);
    if (!kirtan || (!kirtan.is_public_preview && !ctx.isEnrolledInCourse(kirtan.course_id))) {
      return NextResponse.json({ error: "This kirtan is not available for your account." }, { status: 404 });
    }
    const { lyrics, cues } = kirtanToSong(kirtan, action.semitones, action.positions);
    const { data, error } = await admin.from("student_library_songs").insert({
      user_id: ctx.userId,
      title: action.title,
      song_kind: "arrangement",
      source_kirtan_id: kirtan.id,
      musical_key: transposeChordSymbol(kirtan.original_key, action.semitones),
      lyrics,
      chord_cues: cues,
      notes: "",
    }).select("id").single();
    if (error) return NextResponse.json({ error: "Could not save this personal arrangement." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "pin_song") {
    const { error } = await admin.from("student_library_songs").update({ is_pinned: action.pinned }).eq("id", action.id).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not pin this song." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  if (action.action === "create_setlist") {
    const { data, error } = await admin.from("student_library_setlists").insert({ user_id: ctx.userId, title: action.title }).select("id").single();
    if (error) return NextResponse.json({ error: "Could not create this playlist." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true, id: data.id });
  }

  if (action.action === "delete_setlist") {
    const { error } = await admin.from("student_library_setlists").delete().eq("id", action.id).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not delete this playlist." }, { status: 500 });
    return jsonWithDeviceCookie(ctx, { success: true });
  }

  // What is left changes the inside of one playlist.
  const { setlistId } = action;
  const { data: playlist } = await admin.from("student_library_setlists").select("id").eq("id", setlistId).eq("user_id", ctx.userId).maybeSingle();
  if (!playlist) return NextResponse.json({ error: "Playlist not found in your Library." }, { status: 404 });
  const items = () => admin.from("student_library_setlist_items");

  if (action.action === "remove_from_setlist") {
    const { error } = await items().delete().eq("id", action.itemId).eq("setlist_id", setlistId).eq("user_id", ctx.userId);
    if (error) return NextResponse.json({ error: "Could not take this out of the playlist." }, { status: 500 });
  } else if (action.action === "order_setlist") {
    const saved = await Promise.all(
      action.itemIds.map((id, sort_order) => items().update({ sort_order }).eq("id", id).eq("setlist_id", setlistId).eq("user_id", ctx.userId)),
    );
    if (saved.some((result) => result.error)) return NextResponse.json({ error: "Could not save the new order." }, { status: 500 });
  } else {
    const { data: last } = await items().select("sort_order").eq("setlist_id", setlistId).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const place = { setlist_id: setlistId, user_id: ctx.userId, sort_order: (last?.sort_order ?? -1) + 1 };
    if (action.action === "add_to_setlist") {
      const { data: song } = await admin.from("student_library_songs").select("id").eq("id", action.songId).eq("user_id", ctx.userId).is("archived_at", null).maybeSingle();
      if (!song) return NextResponse.json({ error: "Song not found in your Library." }, { status: 404 });
      const { error } = await items().upsert({ ...place, song_id: song.id }, { onConflict: "setlist_id,song_id", ignoreDuplicates: true });
      if (error) return NextResponse.json({ error: "Could not add this song to the playlist." }, { status: 500 });
    } else {
      const url = readMusicLink(action.url);
      if (!url) return NextResponse.json({ error: "Please paste a link from YouTube or Spotify." }, { status: 400 });
      const link = await describeMusicLink(url);
      const { error } = await items().insert({ ...place, link_url: link.url, link_title: link.title, link_image: link.image });
      if (error) return NextResponse.json({ error: "Could not add this link to the playlist." }, { status: 500 });
    }
  }
  await admin.from("student_library_setlists").update({ updated_at: new Date().toISOString() }).eq("id", setlistId).eq("user_id", ctx.userId);
  return jsonWithDeviceCookie(ctx, { success: true });
}
