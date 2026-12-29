"use client";

import Link from "next/link";
import { useEffect, useRef, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";

type PortalSurfaceProps = HTMLAttributes<HTMLElement> & {
  as?: "section" | "div" | "article";
  variant?: "default" | "soft" | "subtle";
};

export function PortalSurface({
  as: Element = "div",
  variant = "default",
  className = "",
  ...props
}: PortalSurfaceProps) {
  const variantClass =
    variant === "soft"
      ? "jp-surface jp-surface--soft"
      : variant === "subtle"
        ? "jp-surface jp-surface--subtle"
        : "jp-surface";
  return <Element className={`${variantClass} ${className}`.trim()} {...props} />;
}

export const PortalCard = PortalSurface;

export type PortalButtonVariant = "primary" | "secondary" | "copper" | "quiet" | "danger";

export function PortalButton({
  variant = "primary",
  size = "default",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: PortalButtonVariant;
  size?: "default" | "sm";
}) {
  const sizeClass = size === "sm" ? "jp-button--sm" : "";
  return (
    <button
      type={type}
      className={`jp-button jp-button--${variant} ${sizeClass} ${className}`.trim()}
      {...props}
    />
  );
}

export function PortalLinkButton({
  href,
  variant = "primary",
  size = "default",
  className = "",
  children,
  ...props
}: {
  href: string;
  variant?: PortalButtonVariant;
  size?: "default" | "sm";
  className?: string;
  children: ReactNode;
} & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  const sizeClass = size === "sm" ? "jp-button--sm" : "";
  return (
    <Link
      href={href}
      className={`jp-button jp-button--${variant} ${sizeClass} ${className}`.trim()}
      {...props}
    >
      {children}
    </Link>
  );
}

export function PortalBadge({
  variant = "sage",
  className = "",
  children,
}: {
  variant?: "forest" | "sage" | "copper" | "neutral";
  className?: string;
  children: ReactNode;
}) {
  return <span className={`jp-badge jp-badge--${variant} ${className}`.trim()}>{children}</span>;
}

export function PortalPageHeading({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="jp-page-heading">
      <div className="min-w-0 flex-1">
        {eyebrow && <p className="jp-page-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="jp-page-description">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">{actions}</div>}
    </header>
  );
}

export function PortalSectionHeader({
  eyebrow,
  title,
  description,
  actions,
  headingId,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
  headingId?: string;
}) {
  return (
    <div className="jp-section-heading">
      <div className="min-w-0">
        {eyebrow && <p className="jp-page-eyebrow">{eyebrow}</p>}
        <h2 id={headingId}>{title}</h2>
        {description && <p className="mt-1 text-sm text-[var(--jp-muted)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PortalProgress({ value, label }: { value: number; label?: string }) {
  const safeValue = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className="jp-progress"
      role="progressbar"
      aria-label={label || "Course progress"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={safeValue}
    >
      <span style={{ width: `${safeValue}%` }} />
    </div>
  );
}

export function PortalTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel = "Section navigation",
  className = "",
}: {
  tabs: ReadonlyArray<{ id: T; label: string; icon?: ReactNode; badge?: string | number }>;
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
  className?: string;
}) {
  const activeTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // Only the row of tabs moves sideways. scrollIntoView would also pull the page down when the tabs are below the screen.
    const tab = activeTabRef.current;
    const row = tab?.parentElement;
    if (!tab || !row) return;
    const tabBox = tab.getBoundingClientRect();
    const rowBox = row.getBoundingClientRect();
    row.scrollBy({ left: tabBox.left + tabBox.width / 2 - (rowBox.left + rowBox.width / 2), behavior: "smooth" });
  }, [activeId]);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`jp-scroll-x flex snap-x items-center gap-1 border-b border-[var(--jp-border)] ${className}`.trim()}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            ref={active ? activeTabRef : undefined}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm transition-colors ${
              active
                ? "border-[var(--jp-accent)] font-semibold text-[var(--jp-ink)]"
                : "border-transparent font-medium text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="rounded-full bg-[var(--jp-surface-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--jp-muted)]">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function PortalBanner({
  tone = "info",
  icon,
  children,
  action,
  role,
  className = "",
}: {
  tone?: "info" | "success" | "warning" | "danger";
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  role?: "status" | "alert";
  className?: string;
}) {
  return (
    <div
      role={role ?? (tone === "danger" ? "alert" : "status")}
      className={`jp-banner jp-banner--${tone} flex flex-wrap items-center justify-between gap-3 ${className}`.trim()}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="shrink-0">{icon}</span>}
        <div className="min-w-0">{children}</div>
      </div>
      {action}
    </div>
  );
}

export function PortalEmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-dashed border-[var(--jp-border)] bg-[var(--jp-surface-soft)]/45 px-6 py-10 text-center ${className}`.trim()}
    >
      {icon && (
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--jp-surface)] text-[var(--jp-muted)] shadow-xs">
          {icon}
        </div>
      )}
      <p className="font-serif text-xl text-[var(--jp-ink)]">{title}</p>
      {description && (
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[var(--jp-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function PortalLoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="Loading content">
      <div className="h-44 rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)]" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-20 rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)]"
          />
        ))}
      </div>
    </div>
  );
}
