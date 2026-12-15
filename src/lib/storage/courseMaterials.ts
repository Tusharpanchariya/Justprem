import { randomUUID } from "crypto";

export const COURSE_MATERIALS_BUCKET = "course-materials";
export const LEGACY_RESOURCES_BUCKET = "course-resources";

export const VALID_RESOURCE_TYPES = [
  "module_pdf",
  "lesson_pdf",
  "practice_sheet",
  "workbook",
  "additional_material",
] as const;

export type CourseResourceType = (typeof VALID_RESOURCE_TYPES)[number];

const COURSE_FOLDER_SLUGS: Record<string, string> = {
  "recorded-bhakti-foundation": "108-harmonium",
};

export function getMaxCoursePdfSizeMb(): number {
  const raw = Number(process.env.COURSE_PDF_MAX_SIZE_MB || 25);
  if (!Number.isFinite(raw) || raw < 1 || raw > 250) return 25;
  return Math.floor(raw);
}

export function getMaxCoursePdfBytes(): number {
  return getMaxCoursePdfSizeMb() * 1024 * 1024;
}

export function getSignedDownloadTtlSeconds(): number {
  const raw = Number(process.env.COURSE_PDF_SIGNED_TTL_SECONDS || 120);
  if (!Number.isFinite(raw) || raw < 30 || raw > 900) return 120;
  return Math.floor(raw);
}

export function mapResourceTypeToLegacyKind(resourceType: CourseResourceType): string {
  switch (resourceType) {
    case "workbook":
      return "workbook";
    case "practice_sheet":
      return "practice_sheet";
    case "additional_material":
      return "reading";
    case "lesson_pdf":
      return "notes";
    case "module_pdf":
    default:
      return "study_guide";
  }
}

export function sanitizePdfFileBaseName(originalName: string): string {
  const withoutExt = originalName.replace(/\.[^.]+$/, "");
  const cleaned = withoutExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return cleaned || "document";
}

/**
 * Generates an organized, collision-free Supabase Storage path:
 * course-materials/108-harmonium/module-01/module-resources/<ts>-<rand>-<name>.pdf
 * course-materials/108-harmonium/module-01/lesson-1-3/<ts>-<rand>-<name>.pdf
 */
export function buildCourseMaterialStoragePath(params: {
  courseId: string;
  moduleNumber: string;
  lessonNumber?: string | null;
  originalFileName: string;
}): string {
  const courseSlug = COURSE_FOLDER_SLUGS[params.courseId] || sanitizePdfFileBaseName(params.courseId);
  const modDigits = params.moduleNumber.replace(/\D/g, "").padStart(2, "0") || "01";
  const moduleFolder = `module-${modDigits}`;

  const subFolder = params.lessonNumber
    ? `lesson-${params.lessonNumber.trim().replace(/\./g, "-").replace(/[^a-zA-Z0-9-]/g, "")}`
    : "module-resources";

  const uniquePrefix = `${Date.now()}-${randomUUID().slice(0, 8)}`;
  const safeBase = sanitizePdfFileBaseName(params.originalFileName);

  return `${courseSlug}/${moduleFolder}/${subFolder}/${uniquePrefix}-${safeBase}.pdf`;
}

export async function validateUploadedPdfFile(file: File): Promise<
  | { valid: true; buffer: Buffer; originalFileName: string; fileSize: number }
  | { valid: false; error: string }
> {
  const originalFileName = (file.name || "").trim();
  const maxBytes = getMaxCoursePdfBytes();
  const maxMb = getMaxCoursePdfSizeMb();

  if (!originalFileName || !originalFileName.toLowerCase().endsWith(".pdf")) {
    return { valid: false, error: "Only .pdf files are permitted." };
  }

  if (file.type && file.type !== "application/pdf") {
    return { valid: false, error: "Invalid file MIME type. Only application/pdf is allowed." };
  }

  if (file.size <= 0) {
    return { valid: false, error: "The uploaded PDF file is empty." };
  }

  if (file.size > maxBytes) {
    return { valid: false, error: `PDF exceeds the maximum allowed size of ${maxMb} MB.` };
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  // Verify actual PDF magic header (%PDF-) rather than trusting browser MIME type alone
  if (buffer.byteLength < 5 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return { valid: false, error: "File content is not a valid PDF document (invalid PDF signature)." };
  }

  return {
    valid: true,
    buffer,
    originalFileName: originalFileName.slice(0, 200),
    fileSize: buffer.byteLength,
  };
}
