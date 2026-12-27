import Image from "next/image";

/** Picture from the lesson's own video, 960 x 540. Named by lesson number: public/lesson-thumbs/2.1.webp. */
export const lessonThumb = (number: string) => `/lesson-thumbs/${number}.webp`;

/** Fills its parent, which needs `relative` and a 16:9 shape. */
export function LessonThumb({ number, sizes, className = "" }: { number: string; sizes: string; className?: string }) {
  return <Image src={lessonThumb(number)} alt="" fill sizes={sizes} className={`object-cover ${className}`} />;
}
