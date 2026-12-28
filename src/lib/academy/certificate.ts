import PDFDocument from "pdfkit";
import path from "node:path";

type Certificate = { student_name: string; issued_on: string; note: string };
export async function renderCertificate(row: Certificate) {
  const assets = path.join(process.cwd(), "src/assets/certificate");
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0 });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });
  doc
    .rect(0, 0, 842, 596)
    .fill("#efeadf")
    .image(path.join(assets, "lotus-and-bird.jpg"), 0, 0, {
      cover: [410, 595],
    });
  const ink = "#31594D";
  doc
    .font(path.join(assets, "bodoni-moda-latin-400-normal.ttf"))
    .fontSize(14)
    .fillColor(ink)
    .image(path.join(assets, "logo-heart.png"), 434, 43, { height: 39 })
    .image(path.join(assets, "logo-text.png"), 491, 54, { height: 15 })
    .text("Certificate", 705, 56);
  doc.text("With love and gratitude to", 434, 117);
  doc.font(
    path.join(
      assets,
      /^[\x20-\x7E]+$/.test(row.student_name)
        ? "bodoni-moda-latin-400-normal.ttf"
        : "title.ttf",
    ),
  );
  let size = 44;
  while (size > 9 && doc.fontSize(size).widthOfString(row.student_name) > 366)
    size--;
  doc
    .fontSize(size)
    .fillColor("#a43e54")
    .text(row.student_name, 434, 142, {
      width: 368,
      height: 54,
      ellipsis: true,
    });
  doc
    .font(path.join(assets, "bodoni-moda-latin-400-normal.ttf"))
    .fontSize(14)
    .fillColor(ink)
    .text(
      "for completing Sound of Devotion, Level 1, Awakening: all 29 lessons, and a kirtan sung for us from the heart.",
      434,
      205,
      { width: 363 },
    );
  const noteLayout = { width: 365, lineGap: 3 };
  doc.font(
    path.join(
      assets,
      /^[\x20-\x7E]+$/.test(row.note)
        ? "kalam-latin-300-normal.ttf"
        : "text.ttf",
    ),
  );
  let noteSize = 14;
  while (
    noteSize > 8 &&
    doc.fontSize(noteSize).heightOfString(row.note, noteLayout) > 158
  )
    noteSize--;
  doc.fontSize(noteSize).text(row.note, 434, 263, noteLayout);
  for (const [i, name] of ["Shoorasena Das", "Anup Das"].entries()) {
    const x = 434 + i * 184,
      signature = path.join(
        assets,
        i === 0 ? "signature-shoorasena-das.png" : "signature-anup-das.png",
      );
    doc.image(signature, x, 429, { fit: [145, 44] });
    doc
      .moveTo(x, 475)
      .lineTo(x + 151, 475)
      .stroke(ink);
    doc
      .font(path.join(assets, "bodoni-moda-latin-400-normal.ttf"))
      .fontSize(12)
      .text(name, x, 481);
  }
  doc.fontSize(10).text("Just Prem Community, Himalayas", 434, 520);
  doc.text(
    new Date(row.issued_on + "T00:00:00Z").toLocaleDateString("en-GB", {
      dateStyle: "long",
      timeZone: "UTC",
    }),
    434,
    539,
  );
  doc
    .font(
      path.join(assets, "tiro-devanagari-sanskrit-devanagari-400-normal.ttf"),
    )
    .fontSize(12)
    .fillColor("#8d6a2c")
    .text("सततं कीर्तयन्तो माम्", 620, 516, { width: 175, align: "right" });
  doc
    .font(path.join(assets, "text.ttf"))
    .fontSize(10)
    .fillColor(ink)
    .text("Always singing of Me.\nBhagavad Gītā 9.14", 620, 536, {
      width: 175,
      align: "right",
    });
  doc.end();
  return done;
}
