# Lessons saved for offline watching

Enrolled students can save a lesson in the student area and watch it without internet. It is not a file on the device: the video is kept as AES-GCM encrypted 4 MiB pieces in the browser's own storage, with a key the browser does not hand out.

- `src/lib/student/savedLessons.ts` saves and removes lessons.
- `src/app/api/student/lessons/[lessonId]/save/route.ts` checks sign-in and enrolment, and gives the private link and size.
- `public/student-sw.js` opens the saved page without internet and decrypts the video while it plays.
- `public/saved-lessons.html` lists and plays the saved lessons.

Signing out locks the saved lessons until the same student signs in again. They are removed when the student opens the dashboard and no longer has the course. A first sign-in always needs internet.

Add a CORS rule to the video bucket (origin `https://justpremstore.shop`, method `GET`, header `Range`) so browsers read the videos directly. Until then the store passes the video on in pieces, which uses the hosting plan's data transfer.
