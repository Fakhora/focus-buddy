export function Steam({ count = 3, disabled = false }: { count?: number; disabled?: boolean }) {
  if (disabled) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-[-26%] flex -translate-x-1/2 gap-2" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className="steam-wisp h-12 w-2 rounded-full bg-gradient-to-t from-accent/45 to-transparent blur-[2px]"
          style={{ animationDelay: `${i * 0.7}s` }}
        />
      ))}
    </div>
  );
}
