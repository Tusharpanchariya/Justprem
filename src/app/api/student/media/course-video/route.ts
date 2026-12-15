import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { resolveStudentAccess } from "@/lib/student/studentContext";

export const runtime = "nodejs";

const LESSON_VIDEO_FILES: Record<string, string> = {
  "1.1": path.resolve(process.cwd(), "course", "chapter1", "Chapter 1 - Module 1.mp4"),
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lessonId = (url.searchParams.get("lessonId") || "1.1").trim();
  const filePath = LESSON_VIDEO_FILES[lessonId];

  if (!filePath) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  // Lesson 1.1 is designated as the public preview + enrolled student introduction video.
  const isPreviewLesson = lessonId === "1.1";
  if (!isPreviewLesson) {
    const access = await resolveStudentAccess({ request });
    if (!access.authorized) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (!access.isEnrolledInCourse("recorded-bhakti-foundation")) {
      return NextResponse.json({ error: "Course enrollment required." }, { status: 403 });
    }
  }

  let fileSize: number;
  try {
    const info = await stat(filePath);
    fileSize = info.size;
  } catch {
    return NextResponse.json({ error: "Video file missing on server." }, { status: 404 });
  }

  const rangeHeader = request.headers.get("range");
  const baseHeaders: Record<string, string> = {
    "Content-Type": "video/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=0, must-revalidate",
  };

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d+)-(\d*)/);
    if (!match) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const start = Number(match[1]);
    const requestedEnd = match[2] ? Number(match[2]) : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
    const end = Math.min(requestedEnd, fileSize - 1);

    if (start >= fileSize || start > end || Number.isNaN(start) || Number.isNaN(end)) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const nodeStream = createReadStream(filePath, { start, end });
    const webStream = Readable.toWeb(nodeStream) as ReadableStream;

    return new NextResponse(webStream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Content-Length": String(chunkSize),
      },
    });
  }

  const nodeStream = createReadStream(filePath);
  const webStream = Readable.toWeb(nodeStream) as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
}
