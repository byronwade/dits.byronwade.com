import { createFileRoute } from "@tanstack/react-router";
import { toHead, type PageMetadata as Metadata } from "@/lib/metadata";
import { generateMetadata as genMeta } from "@/lib/seo";
import { MarketingPage, PageIntro, NextStep, StoryList, TextLink } from "@/components/marketing";

export const metadata: Metadata = genMeta({
  title: "About Dits - Open, Local-First Asset History",
  description:
    "Why Dits is building open, local-first version control and reproducible history for large media and asset pipelines.",
  canonical: "https://dits.byronwade.com/about",
});

const principles = [
  {
    title: "Keep the original",
    description:
      "A proxy is useful for review. Restoring the master means getting the exact bytes back. Dits checks stored objects when it reads them.",
  },
  {
    title: "Work locally",
    description:
      "Commit, branch and check out a project without an account. Keep independent backups while evaluating the alpha.",
  },
  {
    title: "Explain the edit",
    description:
      "A finished render rarely tells you which inputs made it. Experimental recipes explore how to describe certain edits against an immutable source.",
  },
  {
    title: "Publish the limits",
    description:
      "Each benchmark needs a workload, a machine, a code revision and raw results. Failed tests and cases with no reuse matter too.",
  },
];

function AboutPage() {
  return (
    <MarketingPage>
      <PageIntro label="About Dits" title="The files behind the final cut.">
        A production brings together footage, models, textures and code. Dits gives them a shared local
        history so you can return to the exact files used for a shot.
      </PageIntro>
      <figure className="site-width">
        <img
          className="aspect-[2.45] w-full rounded-2xl object-cover object-[center_60%] max-sm:aspect-[4/3]"
          src="/cinema/stage-volume.jpg"
          alt="Camera and virtual production volume showing the same stretch of coastline"
          width={1344}
          height={756}
        />
        <figcaption className="mt-4 max-w-2xl text-sm leading-6 text-muted-foreground">
          Game and virtual production teams are the first audience for the alpha. Their projects combine
          frequent changes to code with very large media files.
        </figcaption>
      </figure>
      <section className="site-width chapter story-split">
        <h2 className="section-title">When someone asks for the earlier shot.</h2>
        <div>
          <p className="step-title">Which plate, which look, which script?</p>
          <p className="reading-copy">
            The review movie tells you what the team saw. It can’t tell you which camera original the artist
            used, which color settings they saved or which script placed the scene. Keeping those files in
            one commit gives you a precise place to look.
          </p>
          <p className="reading-copy">
            Dits restores the files you recorded. A matching render also depends on tools, plug-ins and
            settings outside the project. Save those details with the shot so another artist can reconstruct
            your setup.
          </p>
          <TextLink to="/how-it-works" className="mt-4">
            Follow a file through a commit
          </TextLink>
        </div>
      </section>
      <section className="site-width chapter story-split border-t border-border">
        <h2 className="section-title">What guides the project</h2>
        <StoryList entries={principles} />
      </section>
      <div className="bg-muted/45">
        <NextStep
          title="Where Dits stands"
          action="Read the roadmap"
          to="/docs/roadmap"
          other={{ to: "/docs/getting-started", title: "Evaluate locally" }}
        >
          Local history is available in the alpha. Hosted repositories, general team sync, editor plug-ins
          and public SDKs remain proposed work.
        </NextStep>
      </div>
    </MarketingPage>
  );
}

export const Route = createFileRoute("/about")({
  head: () => toHead(metadata, "/about"),
  component: AboutPage,
});
