import Link from "next/link";
import type { ReactNode } from "react";

/** **bold** and [links](/page) inside a line. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    return link ? <Link key={index} href={link[2]} target="_blank" className="underline underline-offset-2">{link[1]}</Link> : part;
  });
}

const cells = (row: string) => row.split("|").slice(1, -1).map((cell) => cell.trim());

function Block({ text }: { text: string }) {
  const lines = text.split("\n");
  if (lines[0].startsWith("|")) {
    const [head, , ...rows] = lines;
    return <table className="w-full table-fixed border-collapse text-left">
      <thead><tr>{cells(head).map((cell) => <th key={cell} scope="col" className="border-b border-charcoal/25 py-2 pr-4 align-top font-medium text-charcoal">{cell}</th>)}</tr></thead>
      <tbody>{rows.map((row) => <tr key={row}>{cells(row).map((cell, index) => <td key={index} className="break-words border-b border-charcoal/10 py-2 pr-4 align-top">{inline(cell)}</td>)}</tr>)}</tbody>
    </table>;
  }
  const marker = /^(- |\d+\. )/;
  if (!marker.test(lines[0])) return <p>{inline(text)}</p>;
  // An indented line belongs to the item above it.
  const items: { text: string; inner: string[] }[] = [];
  for (const line of lines) {
    if (marker.test(line)) items.push({ text: line.replace(marker, ""), inner: [] });
    else items[items.length - 1].inner.push(line.trim().replace(marker, ""));
  }
  const children = items.map((item) => <li key={item.text}>{inline(item.text)}{item.inner.length > 0 && <ul className="mt-2 list-disc space-y-2 pl-5">{item.inner.map((line) => <li key={line}>{inline(line)}</li>)}</ul>}</li>);
  return lines[0].startsWith("- ") ? <ul className="list-disc space-y-2 pl-5">{children}</ul> : <ol className="list-decimal space-y-2 pl-5">{children}</ol>;
}

export function PolicyText({ text }: { text: string }) {
  return <>{text.split("\n\n").map((block) => <Block key={block} text={block} />)}</>;
}
