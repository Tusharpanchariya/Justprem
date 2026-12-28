import Link from "next/link";

export function CodeLink() {
  return (
    <p className="mt-2 text-center">
      <Link href="/auth/code" className="inline-flex min-h-11 items-center text-sm text-charcoal/70 underline underline-offset-4 hover:text-charcoal">I have a code</Link>
    </p>
  );
}
