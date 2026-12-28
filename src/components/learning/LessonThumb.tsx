import Image from "next/image";

/** Picture from the lesson's own video, 960 x 540. Named by lesson id, which never changes: public/lesson-thumbs/2.1.webp. */
export const lessonThumb = (lessonId: string) => `/lesson-thumbs/${lessonId}.webp`;

/** Fills its parent, which needs `relative` and a 16:9 shape. */
export function LessonThumb({ lessonId, sizes, className = "" }: { lessonId: string; sizes: string; className?: string }) {
  return <Image src={lessonThumb(lessonId)} alt="" fill sizes={sizes} className={`object-cover ${className}`} />;
}
