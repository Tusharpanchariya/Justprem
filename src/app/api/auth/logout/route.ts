import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  clearDeviceCookie,
  getRequestDeviceIdentifier,
  revokeCurrentDeviceSessionForUser,
} from "@/lib/student/deviceSession";

export async function POST(request: Request) {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const identifier = await getRequestDeviceIdentifier(request);

    if (user) {
      await revokeCurrentDeviceSessionForUser(user.id, identifier);
    }

    const { error } = await supabase.auth.signOut({ scope: "local" });

    if (error) {
      return NextResponse.json({ error: "Could not sign out cleanly." }, { status: 500 });
    }

    const response = NextResponse.json({ success: true });
    clearDeviceCookie(response);
    return response;
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "Unable to sign out right now." }, { status: 500 });
  }
}

