"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { BrowserFrame, monoCls } from "@/components/ui";
import type { Walkthrough } from "@/content/types";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Poster first; the video is only requested once the visitor presses play or picks a step. */
export function WalkthroughVideo({ video, host, accent }: { video: Walkthrough; host: string; accent: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const open = startAt !== null;
  const current = video.steps.findLastIndex((s) => s.at <= time + 0.05);

  const play = (at: number) => {
    setTime(at);
    if (!ref.current) return setStartAt(at);
    ref.current.currentTime = at;
    void ref.current.play();
  };

  return (
    <section aria-label="Walkthrough video" className="flex flex-col gap-4">
      <BrowserFrame host={host} caption={video.title}>
        <div className="relative bg-void" style={{ aspectRatio: `${video.width} / ${video.height}` }}>
          {open ? (
            <video
              ref={ref}
              controls
              autoPlay
              muted
              playsInline
              poster={`${video.src}.webp`}
              width={video.width}
              height={video.height}
              aria-label={video.title}
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = startAt;
                e.currentTarget.focus();
              }}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
              className="block size-full"
            >
              <source src={`${video.src}.mp4`} type="video/mp4" />
              <track kind="captions" src={`${video.src}.vtt`} srcLang="en" label="English" default />
            </video>
          ) : (
            <button type="button" onClick={() => play(0)} className="group absolute inset-0 cursor-pointer border-0 bg-transparent p-0">
              <Image
                src={`${video.src}.webp`}
                alt=""
                width={video.width}
                height={video.height}
                sizes="(max-width: 1200px) 100vw, 1136px"
                className="block size-full object-cover opacity-70 transition-opacity duration-300 ease-ink group-hover:opacity-90"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className={`inline-flex min-h-12 items-center gap-3 bg-blood px-6 text-[13px] text-bone ${monoCls}`}>
                  <span aria-hidden>▶</span> Watch the walkthrough · {clock(video.seconds)}
                </span>
              </span>
            </button>
          )}
        </div>
      </BrowserFrame>
      <ol aria-label="Walkthrough steps" className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-5">
        {video.steps.map((s, n) => {
          const on = open && n === current;
          return (
            <li key={s.at} className="flex">
              <button
                type="button"
                aria-current={on ? "step" : undefined}
                onClick={() => play(s.at)}
                className="flex min-h-11 w-full cursor-pointer flex-col gap-1 border bg-ink p-3 text-left text-bone transition-[border-color] duration-300 ease-ink"
                style={{ borderColor: on ? accent : "var(--color-line)" }}
              >
                <span className={`text-[11px] text-mist ${monoCls}`}>{clock(s.at)}</span>
                <span className="text-sm leading-snug">{s.text}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="m-0 text-[11px] text-mist">{video.note}</p>
    </section>
  );
}
