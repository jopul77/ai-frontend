"use client";

import { useState } from "react";
import Image from "next/image"; // Perf: thumb playlist YouTube ottimizzata

interface VideoItem {
  titolo: string;
  videoUrl: string;
  slug: string;
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.slice(1);
    }
    return parsed.searchParams.get("v");
  } catch {
    return null;
  }
}

export function VideoSection({ videos }: { videos: VideoItem[] }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const active = videos[activeIdx];
  const ytId = active ? extractYouTubeId(active.videoUrl) : null;

  if (videos.length === 0) return null;

  return (
    <div className="flex flex-col lg:flex-row gap-6">
      {/* Player principale */}
      <div className="flex-1 min-w-0">
        {ytId ? (
          <div className="relative w-full pb-[56.25%] bg-black rounded-xl overflow-hidden shadow-lg">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0`}
              title={active.titolo}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 w-full h-full"
            />
          </div>
        ) : (
          <div className="relative w-full pb-[56.25%] bg-neutral-900 rounded-xl flex items-center justify-center">
            <p className="absolute inset-0 flex items-center justify-center text-white/60 text-sm">
              Video non disponibile
            </p>
          </div>
        )}
        <h3 className="mt-4 font-bold text-[#1a3a5c] text-lg leading-snug">
          {active.titolo}
        </h3>
        <a
          href={`/eventi/${active.slug}`}
          className="mt-1 text-sm text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
        >
          Vai all&apos;evento &rarr;
        </a>
      </div>

      {/* Playlist laterale */}
      {videos.length > 1 && (
        <div className="lg:w-72 shrink-0">
          <h4 className="text-xs font-bold uppercase tracking-[0.15em] text-neutral-500 mb-3">
            Altri video
          </h4>
          <div className="space-y-2 max-h-80 overflow-y-auto pr-1 scrollbar-thin">
            {videos.map((v, i) => {
              const id = extractYouTubeId(v.videoUrl);
              return (
                <button
                  key={v.slug}
                  onClick={() => setActiveIdx(i)}
                  className={`w-full flex gap-3 items-start text-left p-2 rounded-lg transition-colors ${
                    i === activeIdx
                      ? "bg-[#1a3a5c]/10 border border-[#4a90c4]/30"
                      : "hover:bg-neutral-100 border border-transparent"
                  }`}
                >
                  {id && (
                    // Perf: thumb YT 96x56 fissi (w-24 h-14)
                    // i.ytimg.com e' allowlistato in next.config.mjs (img.youtube.com no)
                    <Image
                      src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
                      alt=""
                      width={96}
                      height={56}
                      sizes="96px"
                      className="w-24 h-14 object-cover rounded shrink-0"
                    />
                  )}
                  <span className="text-xs font-medium text-[#1a3a5c] line-clamp-3 leading-snug">
                    {v.titolo}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

