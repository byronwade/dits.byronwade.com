import { useCopyText } from "@/lib/use-copy-text";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const command = "npm install -g @byronwade/dits";

export function CliInstallCapsule({ className }: { className?: string }) {
  const { copy, status } = useCopyText(command);

  return (
    <div className={cn("min-w-0", className)}>
      <div className="install-command flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/70 py-2 pr-2 pl-4">
        <pre className="min-w-0 text-left font-mono text-sm whitespace-pre-wrap">
          <span className="mr-2 select-none text-muted-foreground" aria-hidden="true">
            $
          </span>
          <code className="cursor-text select-all">{command}</code>
        </pre>
        <Button
          variant="ghost"
          className="size-11 rounded-lg sm:w-auto"
          onClick={copy}
          aria-label={status === "copied" ? "Install command copied" : "Copy install command"}
        >
          {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          <span className="hidden sm:inline">{status === "copied" ? "Copied" : "Copy"}</span>
        </Button>
      </div>
      <p role="status" className={status === "manual" ? "mt-2 text-sm" : "sr-only"}>
        {status === "manual" && "Clipboard unavailable. Select the command above and copy it manually."}
        {status === "copied" && "Install command copied."}
      </p>
    </div>
  );
}
