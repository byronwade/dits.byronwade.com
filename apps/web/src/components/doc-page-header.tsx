import { cn } from "@/lib/utils";

/**
 * Reusable header for documentation pages.
 *
 * Wrapped in `not-prose` so it can be rendered inside or just before a
 * `.prose` block without prose typography rules fighting its styling.
 */
export function DocPageHeader({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("doc-intro not-prose mb-8", className)}>
      {eyebrow && <div className="mb-4 text-sm font-medium text-muted-foreground">{eyebrow}</div>}
      <h1>
        {title}
      </h1>
      {description && (
        <p>
          {description}
        </p>
      )}
    </div>
  );
}
