import { Info } from "lucide-react";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import type { Explanation } from "@/lib/comparison/explain";
import { cn } from "@/lib/utils";

/** Explains a chart in plain words. Opens on hover, on a tap and with the keyboard. */
export function InfoButton({ title, text, className }: { title: string; text: Explanation; className?: string }) {
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={125}
        closeDelay={80}
        aria-label={`What does this mean? ${title}`}
        className={cn(
          // The circle is small, the area that reacts to a finger is not.
          "relative inline-grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-150 outline-none after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:text-foreground",
          className,
        )}
      >
        <Info className="size-4" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent align="start" className="space-y-3.5">
        <div className="space-y-1.5">
          <PopoverTitle>{title}</PopoverTitle>
          <PopoverDescription className="text-foreground/85">{text.what}</PopoverDescription>
        </div>
        {text.life && <Part heading="In real life">{text.life}</Part>}
        <Part heading="How we measured it">{text.how}</Part>
      </PopoverContent>
    </Popover>
  );
}

function Part({ heading, children }: { heading: string; children: string }) {
  return (
    <div>
      <p className="text-xs font-medium text-foreground">{heading}</p>
      <p className="mt-0.5 leading-6 text-muted-foreground">{children}</p>
    </div>
  );
}
