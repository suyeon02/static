import { useState } from 'react';

export default function AiToolIcon({ tool }) {
  const sources = [
    `https://www.google.com/s2/favicons?domain=${tool.domain}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${tool.domain}.ico`,
    `https://icon.horse/icon/${tool.domain}`,
  ];
  const [sourceIndex, setSourceIndex] = useState(0);

  return (
    <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line-soft bg-white">
      {sourceIndex < sources.length ? (
        <img
          src={sources[sourceIndex]}
          alt=""
          draggable="false"
          className="size-full select-none object-contain p-2"
          onError={() =>
            setSourceIndex((current) =>
              current < sources.length - 1 ? current + 1 : sources.length,
            )
          }
        />
      ) : (
        <span className="text-lg font-bold text-ink">
          {tool.name.charAt(0)}
        </span>
      )}
    </div>
  );
}
