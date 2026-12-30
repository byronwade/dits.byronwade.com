"use client";

import * as React from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useCopyText } from "@/lib/use-copy-text";

interface CodeBlockProps {
    code: string;
    language?: string;
    filename?: string;
    showLineNumbers?: boolean;
    className?: string;
}

const LANG_MAP: Record<string, string> = {
    bash: "bash",
    shell: "bash",
    sh: "bash",
    rust: "rust",
    python: "python",
    javascript: "javascript",
    js: "javascript",
    typescript: "typescript",
    ts: "typescript",
    json: "json",
    yaml: "yaml",
    sql: "sql",
    html: "xml",
    css: "css",
    markdown: "markdown",
    go: "go",
    java: "java",
    cpp: "cpp",
    c: "c",
    php: "php",
    ruby: "ruby",
    swift: "swift",
    kotlin: "kotlin",
};

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function highlightCode(hljs: typeof import("highlight.js").default, code: string, language: string): string {
    try {
        const hljsLang = LANG_MAP[language.toLowerCase()] || language.toLowerCase();
        if (hljs.getLanguage(hljsLang)) {
            return hljs.highlight(code, { language: hljsLang }).value;
        }
        return escapeHtml(code);
    } catch (error) {
        console.error("Syntax highlighting failed:", error);
        return escapeHtml(code);
    }
}

export function CodeBlock({
    code,
    language = "bash",
    className,
}: CodeBlockProps) {
    const { copy, status } = useCopyText(code);
    const element = React.useRef<HTMLDivElement>(null);
    const [highlighted, setHighlighted] = React.useState<{ code: string; language: string; html: string } | null>(null);
    React.useEffect(() => {
        let cancelled = false;
        const highlight = () => {
            void import("highlight.js/lib/common").then(({ default: hljs }) => {
                if (!cancelled) setHighlighted({ code, language, html: highlightCode(hljs, code, language) });
            }).catch(() => { /* Escaped source stays readable if highlighting is unavailable. */ });
        };
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                highlight();
            }
        }, { rootMargin: "200px" });
        if (element.current) observer.observe(element.current);
        return () => { cancelled = true; observer.disconnect(); };
    }, [code, language]);
    const highlightedCode = highlighted?.code === code && highlighted.language === language ? highlighted.html : escapeHtml(code);

    return (
        <div
            ref={element}
            className={cn(
                "code-sample not-prose grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start rounded-lg border border-[var(--code-border)] bg-[var(--code-background)] text-sm leading-relaxed",
                className
            )}
        >
            <pre
                tabIndex={0}
                aria-label="Code sample"
                className="m-0 overflow-x-auto rounded-lg bg-transparent px-4 py-3 font-mono text-sm leading-relaxed"
            >
                <code
                    className={`hljs language-${language}`}
                    dangerouslySetInnerHTML={{ __html: highlightedCode }}
                />
            </pre>
            <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={copy}
                className="mt-0.5 mr-1 size-11 text-[var(--code-foreground)] hover:bg-[var(--code-border)] hover:text-[var(--code-foreground)]"
                aria-label={status === "copied" ? "Code copied" : "Copy code"}
            >
                {status === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            </Button>
            <p role="status" className={status === "manual" ? "col-span-full px-4 pb-3 text-sm text-[var(--code-foreground)]" : "sr-only"}>
                {status === "manual" && "Clipboard unavailable. Select the code above and copy it manually."}
                {status === "copied" && "Code copied."}
            </p>
        </div>
    );
}

export function InlineCode({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <code
            className={cn(
                "rounded bg-muted px-1.5 py-0.5 font-mono text-sm text-foreground",
                className
            )}
        >
            {children}
        </code>
    );
}

export default CodeBlock;
