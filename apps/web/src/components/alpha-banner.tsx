import { AlertTriangle, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Match the preference before first paint, even on slow connections.
export const alphaScript = `try{if(localStorage.getItem("dits-alpha-banner-dismissed"))document.documentElement.dataset.alphaDismissed="true"}catch{}`;

function dismiss() {
  document.documentElement.dataset.alphaDismissed = "true";
  try {
    localStorage.setItem("dits-alpha-banner-dismissed", "true");
  } catch {
    // The preference still lasts for this document when storage is blocked.
  }
}

export function AlphaBanner() {
  return (
    <aside aria-label="Alpha software warning" className="alpha-notice bg-muted/60">
      <div className="site-width flex min-h-11 items-center gap-2 text-xs text-foreground/80 sm:text-[13px]">
        <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
        <p className="py-2">
          <strong className="font-medium text-foreground">Alpha software.</strong> Use a copy or an
          independently backed-up project. Verify restored files.
        </p>
        <Button
          onClick={dismiss}
          variant="ghost"
          size="icon"
          className="ml-auto size-11"
          aria-label="Dismiss alpha software warning banner"
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </aside>
  );
}
