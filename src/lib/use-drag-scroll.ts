"use client";

import * as React from "react";

export interface DragScrollHandlers<T extends HTMLElement = HTMLDivElement> {
  ref: React.RefObject<T | null>;
  isDragging: boolean;
  handlers: {
    onMouseDown: (e: React.MouseEvent<T>) => void;
    onClickCapture: (e: React.MouseEvent<T>) => void;
    onDragStart: (e: React.DragEvent<T>) => void;
  };
  className: string;
}

const DRAG_THRESHOLD_PX = 5;

/**
 * Enables smooth click-and-drag horizontal mouse panning on any scrollable rail
 * while preserving:
 * - normal click navigation when movement stays <= 5px
 * - existing left/right arrow button controls
 * - native touch swiping and trackpad/wheel scrolling
 */
export function useDragScroll<T extends HTMLElement = HTMLDivElement>(): DragScrollHandlers<T> {
  const ref = React.useRef<T | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);

  const stateRef = React.useRef({
    active: false,
    moved: false,
    suppressClick: false,
    startX: 0,
    startScrollLeft: 0,
    prevSnap: "",
  });

  React.useEffect(() => {
    const onWindowMouseMove = (e: MouseEvent) => {
      const st = stateRef.current;
      const el = ref.current;
      if (!st.active || !el) return;
      const dx = e.clientX - st.startX;
      if (!st.moved && Math.abs(dx) > DRAG_THRESHOLD_PX) {
        st.moved = true;
        st.suppressClick = true;
        st.prevSnap = el.style.scrollSnapType;
        el.style.scrollSnapType = "none";
        setIsDragging(true);
      }
      if (st.moved) {
        e.preventDefault();
        el.scrollLeft = st.startScrollLeft - dx;
      }
    };

    const endDrag = () => {
      const st = stateRef.current;
      const el = ref.current;
      if (!st.active) return;
      st.active = false;
      if (el && st.moved) {
        el.style.scrollSnapType = st.prevSnap;
        // Let onClickCapture clear suppressClick after the immediate mouseup click event
        window.setTimeout(() => {
          stateRef.current.suppressClick = false;
        }, 40);
      }
      st.moved = false;
      setIsDragging(false);
    };

    window.addEventListener("mousemove", onWindowMouseMove);
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("mousemove", onWindowMouseMove);
      window.removeEventListener("mouseup", endDrag);
      window.removeEventListener("blur", endDrag);
    };
  }, []);

  const onMouseDown = React.useCallback((e: React.MouseEvent<T>) => {
    // Primary left mouse button only
    if (e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    // Allow native focus/interaction on form controls without starting a drag
    const target = e.target as HTMLElement | null;
    if (target?.closest("input, textarea, select")) return;
    stateRef.current.active = true;
    stateRef.current.moved = false;
    stateRef.current.suppressClick = false;
    stateRef.current.startX = e.clientX;
    stateRef.current.startScrollLeft = el.scrollLeft;
  }, []);

  const onClickCapture = React.useCallback((e: React.MouseEvent<T>) => {
    if (stateRef.current.suppressClick) {
      e.preventDefault();
      e.stopPropagation();
      stateRef.current.suppressClick = false;
    }
  }, []);

  const onDragStart = React.useCallback((e: React.DragEvent<T>) => {
    // Prevent native browser ghost-image drag on posters while panning
    e.preventDefault();
  }, []);

  return {
    ref,
    isDragging,
    handlers: {
      onMouseDown,
      onClickCapture,
      onDragStart,
    },
    className: isDragging ? "cursor-grabbing select-none" : "cursor-grab select-none",
  };
}
