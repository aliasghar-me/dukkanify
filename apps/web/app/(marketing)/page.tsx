import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * High-converting landing page. Server component (no client JS) with an
 * Emirati-luxury identity: desert-gold on ink, generous type, one clear CTA.
 */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-oud text-sand">
      {/* `flex-wrap` rather than a hamburger: three items wrap onto a second
          line cleanly at 320px, and a menu nobody needs is a menu to maintain. */}
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 sm:px-6">
        <span className="text-lg font-bold text-gold sm:text-xl">
          دُكّانِفاي · Dukkanify
        </span>
        <nav className="flex items-center gap-4 text-sm text-sand/80 sm:gap-6">
          <a href="#how">How it works</a>
          <a href="#features">Features</a>
          <Button asChild variant="gold" size="sm">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        </nav>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
        <p className="mb-4 text-xs uppercase tracking-[0.2em] text-gold/80 sm:text-sm sm:tracking-[0.3em]">
          AI Commerce, Emirati soul
        </p>
        {/* Steps up rather than down: 48px on a 320px screen leaves barely two
            words per line, so the headline starts at 36px and grows. */}
        <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
          Describe your shop.
          <br />
          <span className="text-gold">We build the store.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base text-sand/80 sm:text-lg">
          Type a sentence like “a luxury oud & perfume store for the UAE.” Dukkanify
          generates a live, editable, Arabic-first storefront — theme, products, pages and
          all — in seconds.
        </p>
        {/* Two large buttons do not fit side by side under ~380px. */}
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Button asChild variant="gold" size="lg">
            {/* Routes through the dashboard rather than straight at the OAuth
                endpoint, so an install without Google credentials lands on the
                sign-in screen that knows what is actually available. */}
            <Link href="/dashboard">Get started</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="border-gold/40 bg-transparent text-sand hover:bg-sand/10 hover:text-sand"
          >
            <Link href="/builder">Try the builder</Link>
          </Button>
        </div>
      </section>

      <section id="how" className="border-t border-sand/10 px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-3">
          {[
            ["1 · Describe", "Write a prompt in English or Arabic."],
            ["2 · Generate", "AI produces a validated store definition."],
            ["3 · Edit & publish", "Tweak copy, colours and go live."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-lg border border-sand/10 p-6">
              <h3 className="text-lg font-semibold text-gold">{title}</h3>
              <p className="mt-2 text-sand/70">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto grid max-w-5xl gap-6 sm:grid-cols-2">
          {[
            [
              "Arabic-first & RTL",
              "Generate native Arabic storefronts with proper right-to-left layout.",
            ],
            [
              "Validated, not hallucinated",
              "The AI emits typed data checked against a strict schema — never arbitrary code.",
            ],
            [
              "Live inline editing",
              "Change titles, colours and copy with instant preview and undo/redo.",
            ],
            ["Version history", "Every save is an immutable snapshot you can restore."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-lg border border-sand/10 p-6">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sand/70">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-sand/10 px-6 py-8 text-center text-sm text-sand/50">
        © {new Date().getFullYear()} Dukkanify · Dubai, UAE
      </footer>
    </div>
  );
}
