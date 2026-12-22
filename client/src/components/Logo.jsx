// Decorative: the link around it already has a name for screen readers.
// Very narrow phones only have room for the mark.
export default function Logo() {
  return (
    <picture>
      <source media="(max-width: 359px)" srcSet="/care-ai-mark.svg" width="32" height="32" />
      <img src="/care-ai-logo.svg" alt="" width="134" height="32" className="h-7 w-auto max-w-none sm:h-8" />
    </picture>
  );
}
