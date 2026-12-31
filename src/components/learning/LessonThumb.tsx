import Image from "next/image";

/**
 * The lesson's cover, 960 x 540. Named by lesson id, which never changes: public/lesson-thumbs/2.1.webp is a picture from the video,
 * and public/lesson-thumbs/kirtan-5.1.webp is the picture and name from the kirtan's PDF.
 */
export const lessonThumb = (lessonId: string) => `/lesson-thumbs/${lessonId.startsWith("5.") ? "kirtan-" : ""}${lessonId}.webp`;

/** Fills its parent, which needs `relative` and a 16:9 shape. */
export function LessonThumb({ lessonId, sizes, className = "" }: { lessonId: string; sizes: string; className?: string }) {
  return <Image src={lessonThumb(lessonId)} alt="" fill sizes={sizes} className={`object-cover ${className}`} />;
}
