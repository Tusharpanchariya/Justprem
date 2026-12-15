import { NextResponse } from "next/server";
import { getAuthenticatedStudent } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rateLimit";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Map<string, string>([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function hasValidImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === "image/webp") {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

function extractBucketObjectPath(avatarUrl: string | null | undefined, userId: string): string | null {
  if (!avatarUrl) return null;
  const marker = "/storage/v1/object/public/profile-images/";
  const idx = avatarUrl.indexOf(marker);
  if (idx === -1) return null;
  const relative = decodeURIComponent(avatarUrl.slice(idx + marker.length)).split("?")[0];
  return relative.startsWith(`${userId}/`) ? relative : null;
}

export async function POST(request: Request) {
  try {
    const { supabase, user } = await getAuthenticatedStudent();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const rate = checkRateLimit(`avatar:${user.id}`, 8, 10 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many image uploads. Try again in ${rate.retryAfterSeconds} seconds.` },
        { status: 429 },
      );
    }

    const formData = await request.formData();
    const file = formData.get("avatar");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Select a JPG, PNG, or WebP image file." }, { status: 400 });
    }

    const ext = ALLOWED_MIME_TYPES.get(file.type);
    if (!ext || file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Image must be JPG, PNG, or WebP and 2 MB or smaller." },
        { status: 400 },
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    if (!hasValidImageMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: "The uploaded file does not match a valid JPG, PNG, or WebP image." },
        { status: 400 },
      );
    }

    const { data: currentProfile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    const objectPath = `${user.id}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("profile-images")
      .upload(objectPath, buffer, {
        contentType: file.type,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error("Avatar upload error:", uploadError);
      return NextResponse.json({ error: "Could not upload profile image." }, { status: 500 });
    }

    const { data: urlData } = supabase.storage.from("profile-images").getPublicUrl(objectPath);
    const avatarUrl = urlData.publicUrl;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", user.id);

    if (updateError) {
      await supabase.storage.from("profile-images").remove([objectPath]);
      return NextResponse.json({ error: "Could not save profile image reference." }, { status: 500 });
    }

    const previousPath = extractBucketObjectPath(currentProfile?.avatar_url, user.id);
    if (previousPath && previousPath !== objectPath) {
      await supabase.storage.from("profile-images").remove([previousPath]);
    }

    return NextResponse.json({ success: true, avatarUrl });
  } catch (error) {
    console.error("POST /api/student/avatar error:", error);
    return NextResponse.json({ error: "Unable to upload profile image." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const { supabase, user } = await getAuthenticatedStudent();
    if (!user) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const { data: currentProfile } = await supabase
      .from("profiles")
      .select("avatar_url")
      .eq("id", user.id)
      .maybeSingle();

    const previousPath = extractBucketObjectPath(currentProfile?.avatar_url, user.id);
    if (previousPath) {
      await supabase.storage.from("profile-images").remove([previousPath]);
    }

    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", user.id);

    if (error) {
      return NextResponse.json({ error: "Could not remove profile image." }, { status: 500 });
    }

    return NextResponse.json({ success: true, avatarUrl: null });
  } catch (error) {
    console.error("DELETE /api/student/avatar error:", error);
    return NextResponse.json({ error: "Unable to remove profile image." }, { status: 500 });
  }
}

