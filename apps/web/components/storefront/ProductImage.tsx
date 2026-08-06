/**
 * Deterministic placeholder "photo" derived from the product's imageSeed — a
 * gradient + monogram. No external asset or network request, so previews render
 * instantly and offline. Same seed → same image every time.
 */
export function ProductImage({
  seed,
  label,
  accent,
}: {
  seed: string;
  label: string;
  accent: string;
}) {
  const hue = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const initials = label.slice(0, 2).toUpperCase();
  return (
    <div
      aria-hidden
      style={{
        background: `linear-gradient(135deg, hsl(${hue} 40% 30%), ${accent})`,
      }}
      className="flex aspect-square w-full items-center justify-center text-2xl font-semibold text-white/90"
    >
      {initials}
    </div>
  );
}
