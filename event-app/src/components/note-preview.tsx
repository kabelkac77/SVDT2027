"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";

export function NotePreview({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const element = ref.current!;
    function measure() {
      if (!element.clientWidth) return;
      const line = parseFloat(getComputedStyle(element).lineHeight);
      setOverflows(element.scrollHeight > 3 * line + 1);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [text, expanded]);

  return (
    <div className="note-preview">
      <div
        id={id}
        ref={ref}
        className="note-preview__text"
        data-collapsed={expanded ? undefined : ""}
      >
        {text}
      </div>
      {overflows && (
        <button
          type="button"
          className="quiet"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
        >
          {expanded ? "Méně" : "Více"}
        </button>
      )}
    </div>
  );
}
