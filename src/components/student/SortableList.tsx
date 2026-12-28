"use client";

import { useRef, useState, type ReactNode } from "react";
import { GripVertical } from "lucide-react";

const moveTo = <T,>(items: T[], from: number, to: number) => {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};

/** A list put in order by dragging the handle, with a finger, a mouse or the arrow keys. */
export function SortableList<T extends { id: string }>({
  items,
  onOrder,
  nameOf,
  children,
}: {
  items: T[];
  onOrder: (items: T[]) => void;
  nameOf: (item: T) => string;
  children: (item: T, index: number) => ReactNode;
}) {
  const list = useRef<HTMLOListElement>(null);
  const [dragged, setDragged] = useState<{ id: string; items: T[] } | null>(null);
  const shown = dragged?.items ?? items;

  const start = (event: React.PointerEvent, id: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    let order = items;
    setDragged({ id, items: order });
    // On the window, because the row itself moves in the page while it is dragged.
    const move = (moving: PointerEvent) => {
      const rows = [...(list.current?.children ?? [])];
      const target = rows.findIndex((row) => {
        const box = row.getBoundingClientRect();
        return moving.clientY < box.top + box.height / 2;
      });
      const from = order.findIndex((item) => item.id === id);
      const to = target === -1 ? order.length - 1 : target > from ? target - 1 : target;
      if (to === from) return;
      order = moveTo(order, from, to);
      setDragged({ id, items: order });
    };
    const finish = (ended: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      setDragged(null);
      if (ended.type === "pointerup" && order !== items) onOrder(order);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
  };

  const onKey = (event: React.KeyboardEvent, index: number) => {
    const to = index + (event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0);
    if (to === index) return;
    event.preventDefault();
    if (to >= 0 && to < items.length) onOrder(moveTo(items, index, to));
  };

  return (
    <ol ref={list} className="divide-y divide-[var(--jp-border)]">
      {shown.map((item, index) => (
        <li key={item.id} className={`flex items-center gap-1 ${dragged?.id === item.id ? "bg-[var(--jp-sage)]" : ""}`}>
          <button
            type="button"
            onPointerDown={(event) => start(event, item.id)}
            onKeyDown={(event) => onKey(event, index)}
            aria-label={`Move ${nameOf(item)}. Drag it, or use the up and down arrow keys.`}
            className="inline-flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-[var(--jp-muted)] active:cursor-grabbing"
          >
            <GripVertical aria-hidden="true" className="h-4 w-4" />
          </button>
          <div className="min-w-0 flex-1">{children(item, index)}</div>
        </li>
      ))}
    </ol>
  );
}
