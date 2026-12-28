import { after, NextResponse } from "next/server";
import { z } from "zod";
import { academyMail } from "@/lib/academyMail";
import { sendTransactionalEmails } from "@/lib/mailer";
import { checkRateLimit } from "@/lib/security/rateLimit";
import { siteUrl } from "@/lib/siteUrl";
import { jsonWithDeviceCookie, requireStudentApi } from "@/lib/student/apiAuth";
import { LOCAL_TEST_USER_ID } from "@/lib/student/localTestMode";
import { readMusicLink } from "@/lib/student/musicLink";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { TEAM_EMAIL } from "@/lib/teamEmail";

const requestSchema = z.object({
  title: z.string().trim().min(1).max(200),
  isPlaylist: z.boolean().default(false),
  songs: z.array(z.object({ name: z.string().trim().min(1).max(300), link: z.string().trim().max(1000).default("") })).min(1).max(60),
  musicalKey: z.string().trim().max(20).default(""),
  note: z.string().trim().max(2000).default(""),
});

/** A student asks the team for the chords of a song, or of a whole playlist. */
export async function POST(request: Request) {
  const auth = await requireStudentApi(request);
  if (!auth.ok) return auth.response;
  const { ctx } = auth;

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Please write the name of the song." }, { status: 400 });
  const { title, isPlaylist, musicalKey, note } = parsed.data;
  const songs = parsed.data.songs.map(({ name, link }) => ({ name, link: readMusicLink(link) ?? "" }));
  if (parsed.data.songs.some(({ link }, index) => link && !songs[index].link)) {
    return NextResponse.json({ error: "Please paste a link from YouTube or Spotify." }, { status: 400 });
  }
  if (ctx.userId === LOCAL_TEST_USER_ID) return jsonWithDeviceCookie(ctx, { success: true, mode: ctx.mode });

  if (!checkRateLimit(`chord-request:${ctx.userId}`, 10, 3_600_000).allowed) {
    return NextResponse.json({ error: "We have your requests. Please give us a little time to answer." }, { status: 429 });
  }

  const saved = await createSupabaseAdminClient()
    ?.from("chord_requests")
    .insert({ user_id: ctx.userId, title, songs, is_playlist: isPlaylist, musical_key: musicalKey || null, note })
    .select("id")
    .single();
  if (!saved || saved.error) {
    console.error("Chord request was not saved:", saved?.error);
    return NextResponse.json({ error: "Your request was not sent. Please try again." }, { status: 500 });
  }

  after(async () => {
    const mail = await sendTransactionalEmails([
      academyMail({
        to: TEAM_EMAIL,
        replyTo: ctx.profile.email,
        signed: false,
        subject: `Chords, please: ${title}`,
        heading: isPlaylist ? `Chords for a playlist: ${title}` : `Chords for ${title}`,
        paragraphs: [
          `From ${ctx.profile.fullName} (${ctx.profile.email})`,
          songs.map(({ name, link }) => (link ? `${name}\n${link}` : name)).join("\n\n"),
          ...(musicalKey ? [`Key they like to sing in: ${musicalKey}`] : []),
          ...(note ? [`Note: ${note}`] : []),
        ],
        button: { label: "Open the request", url: `${siteUrl()}/admin/requests?open=${saved.data.id}` },
      }),
    ]);
    if (!mail.ok) console.error("Chord request email was not sent:", mail.errors);
  });
  return jsonWithDeviceCookie(ctx, { success: true });
}
