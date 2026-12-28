import { NextResponse } from "next/server";
import { signInNewStudent, withDevice } from "@/lib/academy/access";
import type { fulfilPayment } from "@/lib/academy/orders";
import { courseHome } from "@/lib/academy/courseHome";
import { createSupabaseAdminClient, getAuthenticatedStudent } from "@/lib/supabase/server";

/** What the browser learns after a payment. A new student is signed in at the same moment. */
export async function openedAnswer(request: Request, { orderId, opened, emailSent, emailError }: Awaited<ReturnType<typeof fulfilPayment>>, more: Record<string, unknown>) {
  const first = opened[0];
  const admin = createSupabaseAdminClient();
  const here = first ? (await getAuthenticatedStudent().catch(() => null))?.user?.id === first.userId : false;
  const signedIn = first && !here && admin ? await signInNewStudent(admin, first.userId, first.courseId, orderId, request).catch(() => null) : null;
  return withDevice(NextResponse.json({ ...more, emailSent, emailError, courseId: first?.courseId ?? null, next: signedIn?.next ?? (first && here ? courseHome(first.courseId) : null) }), signedIn);
}
