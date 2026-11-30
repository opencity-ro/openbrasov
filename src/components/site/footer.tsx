import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { GithubIcon } from "@/components/icons/github";

import { t } from "@/lib/messages";

export function SiteFooter() {
  return (
    <footer className="border-border text-muted-foreground border-t text-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>{t.footer.independent}</p>
        <nav className="flex items-center gap-4">
          <a
            href="https://github.com/opencity-ro/openbrasov"
            target="_blank"
            rel="noreferrer"
            className="group hover:text-foreground focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-sm focus-visible:ring-3 focus-visible:outline-none"
          >
            <GithubIcon />
            <span translate="no">GitHub</span>
            <ArrowUpRight
              aria-hidden="true"
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transition-none"
            />
          </a>
          <Link
            href="/termeni"
            className="hover:text-foreground focus-visible:ring-ring/50 rounded-sm focus-visible:ring-3 focus-visible:outline-none"
          >
            {t.footer.terms}
          </Link>
          <Link
            href="/confidentialitate"
            className="hover:text-foreground focus-visible:ring-ring/50 rounded-sm focus-visible:ring-3 focus-visible:outline-none"
          >
            {t.footer.privacy}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
