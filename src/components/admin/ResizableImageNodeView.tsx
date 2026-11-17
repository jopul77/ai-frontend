"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * NodeView React per immagini ridimensionabili nell'editor TipTap.
 * Mostra 4 handle angolari quando l'immagine è selezionata.
 * Il ridimensionamento mantiene l'aspect-ratio per default;
 * tenendo Shift si può ridimensionare liberamente.
 */
export default function ResizableImageNodeView({
  node,
  updateAttributes,
  selected,
}: NodeViewProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [resizing, setResizing] = useState(false);
  const startState = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const handlePos = useRef<string>("se");

  const src = node.attrs.src as string;
  const alt = (node.attrs.alt as string) ?? "";
  const title = (node.attrs.title as string) ?? "";
  const width = node.attrs.width as number | null;
  const height = node.attrs.height as number | null;
  const textAlign = (node.attrs.textAlign as string) ?? "center";

  /* ── start resize ─────────────────────────────── */
  const onMouseDown = useCallback(
    (e: React.MouseEvent, corner: string) => {
      e.preventDefault();
      e.stopPropagation();
      const img = imgRef.current;
      if (!img) return;
      handlePos.current = corner;
      startState.current = {
        x: e.clientX,
        y: e.clientY,
        w: img.offsetWidth,
        h: img.offsetHeight,
      };
      setResizing(true);
    },
    [],
  );

  /* ── move / up listeners ──────────────────────── */
  useEffect(() => {
    if (!resizing) return;

    const onMouseMove = (e: MouseEvent) => {
      const { x, y, w, h } = startState.current;
      const corner = handlePos.current;
      let dx = e.clientX - x;
      let dy = e.clientY - y;

      // Inverti delta per handle a sinistra
      if (corner === "nw" || corner === "sw") dx = -dx;
      // Inverti delta per handle in alto
      if (corner === "nw" || corner === "ne") dy = -dy;

      // Mantieni aspect-ratio (a meno che non si tenga Shift)
      const ratio = w / h;
      let newW: number;
      let newH: number;

      if (e.shiftKey) {
        newW = Math.max(80, w + dx);
        newH = Math.max(40, h + dy);
      } else {
        // Usa il delta maggiore per decidere la nuova dimensione
        newW = Math.max(80, w + dx);
        newH = Math.round(newW / ratio);
      }

      updateAttributes({ width: Math.round(newW), height: Math.round(newH) });
    };

    const onMouseUp = () => setResizing(false);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [resizing, updateAttributes]);

  const style: React.CSSProperties = {
    width: width ? `${width}px` : undefined,
    height: height ? `${height}px` : undefined,
    maxWidth: "100%",
  };

  const wrapperJustify =
    textAlign === "right"
      ? "flex-end"
      : textAlign === "left"
        ? "flex-start"
        : "center";

  return (
    <NodeViewWrapper
      className="resizable-image-wrapper"
      style={{ display: "flex", justifyContent: wrapperJustify }}
    >
      <div
        className={`resizable-image-container ${selected || resizing ? "is-selected" : ""}`}
        style={{ ...style, position: "relative", display: "inline-block" }}
      >
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          title={title}
          style={{ width: "100%", height: "100%", display: "block", borderRadius: "0.25rem" }}
          draggable={false}
        />

        {/* Handle angolari — visibili solo quando selezionato */}
        {(selected || resizing) && (
          <>
            {(["nw", "ne", "sw", "se"] as const).map((corner) => (
              <div
                key={corner}
                className={`resize-handle resize-handle-${corner}`}
                onMouseDown={(e) => onMouseDown(e, corner)}
              />
            ))}
          </>
        )}
      </div>
    </NodeViewWrapper>
  );
}

