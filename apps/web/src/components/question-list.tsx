import { useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { TextLink } from "@/components/marketing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

type Topic = {
  title: string;
  guide: { to: string; title: string };
  questions: ReadonlyArray<{ question: string; answer: string }>;
};

export function QuestionList({ topics }: { topics: readonly Topic[] }) {
  const [search, setSearch] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const query = search.toLowerCase().trim();
  const words = query.split(/\s+/);
  const matches = topics
    .map((topic) => ({
      ...topic,
      questions: topic.questions.filter(({ question, answer }) => {
        const content = [topic.title, question, answer].join(" ").toLowerCase();
        return words.every((word) => content.includes(word));
      }),
    }))
    .filter((topic) => topic.questions.length);
  const count = matches.reduce((sum, topic) => sum + topic.questions.length, 0);

  function clear() {
    setSearch("");
    input.current?.focus();
  }

  return (
    <div className="site-width">
      <div className="flex max-w-2xl items-center gap-2 rounded-xl border border-border bg-muted/40 pl-4 focus-within:ring-2 focus-within:ring-ring">
        <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
        <Input
          ref={input}
          type="text"
          autoComplete="off"
          aria-label="Filter questions and answers"
          placeholder="Search questions and answers"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") clear();
          }}
          className="h-13 min-w-0 border-0 bg-transparent px-1 text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
        />
        {search && (
          <Button
            variant="ghost"
            size="icon"
            className="mr-1 size-11"
            aria-label="Clear filter"
            onClick={clear}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      <p className="mt-3 min-h-6 text-sm text-muted-foreground" role="status">
        {count === 0
          ? "No matching answers. Try a shorter phrase or clear the filter."
          : count +
            (count === 1 ? " question" : " questions") +
            (query ? " found" : " across " + matches.length + " topics")}
      </p>
      {matches.map(({ title, guide, questions }) => (
        <section key={title} className="story-split mt-14 lg:mt-20">
          <div>
            <h2 className="step-title">{title}</h2>
            <TextLink to={guide.to} className="mt-2">
              {guide.title}
            </TextLink>
          </div>
          <Accordion
            key={questions.length === 1 ? questions[0].question : "all"}
            defaultValue={questions.length === 1 ? [questions[0].question] : []}
          >
            {questions.map((item) => (
              <AccordionItem key={item.question} value={item.question}>
                <AccordionTrigger className="items-center gap-6 py-5 text-left text-base tracking-tight sm:text-lg">
                  {item.question}
                </AccordionTrigger>
                <AccordionContent className="max-w-[65ch] pb-6 text-base leading-7 text-muted-foreground">
                  {item.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  );
}
