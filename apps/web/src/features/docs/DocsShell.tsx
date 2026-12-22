"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { DOC_SECTIONS, type DocsSectionId } from "./docsSections";

export function DocsShell() {
  const [active, setActive] = useState<DocsSectionId>("quickstart");
  const activeIndex = DOC_SECTIONS.findIndex((section) => section.id === active);
  const activeSection = DOC_SECTIONS[activeIndex];
  const SectionContent = activeSection.content;
  const previous = DOC_SECTIONS[activeIndex - 1];
  const next = DOC_SECTIONS[activeIndex + 1];

  const sectionFooter = (
    <nav
      aria-label="Previous and next documentation sections"
      className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4"
    >
      {previous ? (
        <button
          type="button"
          onClick={() => setActive(previous.id)}
          className="inline-flex min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>
            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
              Previous
            </span>
            <span className="block truncate">{previous.label}</span>
          </span>
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button
          type="button"
          onClick={() => setActive(next.id)}
          className="inline-flex min-w-0 items-center gap-2 rounded-lg px-3 py-2 text-right text-sm font-semibold text-[#7C3AED] transition hover:bg-[#F5F3FF]"
        >
          <span>
            <span className="block text-[10px] font-medium uppercase tracking-wide text-slate-400">
              Next
            </span>
            <span className="block truncate">{next.label}</span>
          </span>
          <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
        </button>
      ) : (
        <span />
      )}
    </nav>
  );

  return (
    <div className="mx-auto grid min-w-0 max-w-7xl grid-cols-1 items-start gap-5 px-4 pb-20 pt-6 sm:gap-6 sm:px-6 sm:pt-8 lg:grid-cols-12">
      <aside className="min-w-0 lg:col-span-3">
        <Card variant="surface" className="space-y-2 p-3 sm:p-4">
          <div className="mb-1 flex min-w-0 items-center gap-2 px-2 py-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <BookOpen aria-hidden="true" className="h-4 w-4 shrink-0 text-[#7C3AED]" />
            <span className="whitespace-nowrap">Documentation</span>
          </div>
          <nav
            aria-label="Documentation sections"
            className="flex min-w-0 gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {DOC_SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                aria-current={active === section.id ? "page" : undefined}
                onClick={() => setActive(section.id)}
                className={`shrink-0 cursor-pointer rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors lg:w-full ${
                  active === section.id
                    ? "bg-[#F5F3FF] text-[#7C3AED]"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {section.label}
              </button>
            ))}
          </nav>
        </Card>
      </aside>

      <main className="min-w-0 lg:col-span-9">
        <SectionContent footer={sectionFooter} />
      </main>
    </div>
  );
}
