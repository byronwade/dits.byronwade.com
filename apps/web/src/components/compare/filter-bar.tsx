import { ChevronDown, List } from "lucide-react";
import { DITS, DITS_RELEASE, type Tool } from "@/lib/comparison/data";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCompare } from "./context";

const KINDS: { title: string; has: (tool: Tool) => boolean }[] = [
  { title: "Version control", has: (tool) => tool.group === "version-control" },
  { title: "Backup", has: (tool) => tool.group === "backup" },
  { title: "Without a special tool", has: (tool) => tool.group === "copy" },
  { title: "Patch tools, no history", has: (tool) => tool.group === "delta" },
];
const ITEM = "py-1.5 pointer-coarse:py-2.5";

/** The two choices that steer every chart. Stays in view while the page scrolls. */
export function FilterBar({ chapters }: { chapters: { id: string; name: string }[] }) {
  const { data, work, rival, chooseWork, chooseRival } = useCompare();
  const rivals = data.tools.filter((tool) => tool.id !== DITS && tool.id !== DITS_RELEASE);
  return (
    <div className="sticky top-16 z-30 border-b border-border/60 bg-background/90 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 contrast-more:border-border contrast-more:bg-background [@media(prefers-reduced-transparency:reduce)]:bg-background">
      <div className="container flex h-14 items-center gap-2 sm:gap-3">
        <div className="no-scrollbar -my-1 min-w-0 flex-1 overflow-x-auto [mask-image:linear-gradient(90deg,transparent,currentColor_1rem,currentColor_calc(100%-1rem),transparent)] px-4 py-1 -ml-4">
          <SegmentedControl
            className="whitespace-nowrap"
            value={work}
            onValueChange={chooseWork}
            options={[{ value: "all", label: "All work" }, ...Object.entries(data.categories).map(([value, label]) => ({ value, label }))]}
          />
        </div>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger render={<Button variant="outline" className="h-9 shrink-0 px-3.5" />}>
            <span className="hidden text-muted-foreground md:inline">Compare Dits with</span>
            <span className="max-w-28 truncate sm:max-w-none">
              <span className="md:hidden">vs </span>
              {rival.name}
            </span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 overscroll-contain">
            <DropdownMenuRadioGroup value={rival.id} onValueChange={(id) => chooseRival(String(id))}>
              {KINDS.map(({ title, has }) => (
                <div key={title} role="group" aria-label={title} className="not-last:mb-2">
                  <DropdownMenuLabel>{title}</DropdownMenuLabel>
                  {rivals.filter(has).map((tool) => (
                    <DropdownMenuRadioItem key={tool.id} value={tool.id} closeOnClick className={ITEM}>
                      {tool.name}
                    </DropdownMenuRadioItem>
                  ))}
                </div>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label="On this page" />}>
            <List aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            {chapters.map(({ id, name }) => (
              <DropdownMenuItem key={id} className={ITEM} render={<a href={`#${id}`}>{name}</a>} />
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
