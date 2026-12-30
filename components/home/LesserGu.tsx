"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { Glyph, SectionHeader, StatusTag, monoCls } from "@/components/ui";
import { ESSENCE, PATHS } from "@/content/essence";
import type { Gu, Path } from "@/content/types";

export function LesserGu({ gu }: { gu: Gu[] }) {
  const paths = Array.from(new Set(gu.map((g) => g.path)));
  const [path, setPath] = useState<Path | "all">("all");
  const shown = gu.filter((g) => path === "all" || g.path === path);

  return (
    <section aria-labelledby="lesser-title" id="lesser" className="scroll-mt-8">
      <SectionHeader numeral="二" title="Lesser Gu" id="lesser-title" kicker="Quirky builds · ML · scrapers · experiments" />

      <div role="group" aria-label="Filter by path" className="mb-7 flex flex-wrap gap-2">
        {(["all", ...paths] as const).map((k) => {
          const on = k === path;
          return (
            <button
              key={k}
              type="button"
              aria-pressed={on}
              onClick={() => setPath(k)}
              className={`inline-flex min-h-11 cursor-pointer items-center gap-2 border px-4 text-[13px] transition-colors ${monoCls} ${
                on ? "border-bone bg-bone text-ink" : "border-line-strong bg-transparent text-bone hover:border-bone"
              }`}
            >
              <Glyph className="text-xl">{k === "all" ? "全" : PATHS[k].glyph}</Glyph>
              {k === "all" ? "All" : PATHS[k].name}
            </button>
          );
        })}
      </div>

      {/* key={path}: re-filtering remounts the list, so the stagger cascade replays */}
      <ul key={path} data-stagger className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        {shown.map((g) => {
          const e = ESSENCE[g.rank];
          return (
            <li
              key={g.slug}
              className="gu-card flex flex-col gap-3 border border-line bg-void p-7"
              style={{ "--glow": e.color } as CSSProperties}
            >
              {(g.emblem || e.crystal) && (
                <div
                  className="flex h-[200px] items-center justify-center"
                  style={{
                    background: `radial-gradient(ellipse at 50% 55%, color-mix(in srgb, ${e.color} 14%, transparent), transparent 65%)`,
                  }}
                >
                  <Image
                    src={g.emblem?.src ?? e.crystal!}
                    alt=""
                    aria-hidden
                    width={g.emblem?.width ?? 460}
                    height={g.emblem?.height ?? 520}
                    sizes="260px"
                    className="max-h-[195px] w-auto object-contain drop-shadow-[0_16px_24px_rgba(0,0,0,0.6)]"
                  />
                </div>
              )}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <Glyph className="text-[40px]" color={e.color}>
                    {g.glyph}
                  </Glyph>
                </div>
                <span
                  className={`inline-flex items-center gap-2 border px-2.5 py-1 text-[11px] ${monoCls}`}
                  style={{ borderColor: e.color, color: e.color }}
                >
                  <span className="size-2 rounded-full" style={{ background: e.color }} aria-hidden />R{g.rank} · {e.name}
                </span>
              </div>
              <h3 className="m-0 font-display text-[30px] font-bold leading-none">{g.name}</h3>
              <span className="text-[15px]">{g.plain}</span>
              <p className="m-0 text-sm leading-relaxed text-mist">{g.ability}</p>
              <span className="text-[13px] leading-normal text-mist">Feeds on: {g.diet}</span>
              <div className="mt-auto flex items-center justify-between border-t border-line pt-2.5">
                <StatusTag status={g.status} />
                <span className={`text-[11px] text-mist ${monoCls}`}>
                  {PATHS[g.path].name} · {PATHS[g.path].domain}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
