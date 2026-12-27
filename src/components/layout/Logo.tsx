/** The JustPrem heart, in the colour of the text around it. Give it a height, for example `h-9`. */
export function LogoHeart({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`jp-logo-heart ${className}`} />;
}
