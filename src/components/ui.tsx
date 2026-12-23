"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { UtensilsCrossed, CarFront, ShoppingBag, Layers, BriefcaseBusiness, Laptop, Coins, X } from "lucide-react";
import type { CategoryId } from "@/lib/finance";
import styles from "./ui.module.css";

export function Modal({
  title,
  description,
  onClose,
  size = "md",
  dismissible = true,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  size?: "sm" | "md" | "lg";
  dismissible?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && dismissible) onClose();
    }
    document.addEventListener("keydown", handleKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [dismissible, onClose]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const target = panel.querySelector<HTMLElement>("input, select, textarea, button:not([data-modal-close])") ?? panel;
    target.focus({ preventScroll: true });
  }, []);

  if (typeof document === "undefined") return null;

  const sizeClass = size === "sm" ? styles.modalSm : size === "lg" ? styles.modalLg : "";

  return createPortal(
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={`${styles.modal} ${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
      >
        <div className={styles.modalHead}>
          <div>
            <h2 className={styles.modalTitle} id={titleId}>
              {title}
            </h2>
            {description && (
              <p className={styles.modalDesc} id={descId}>
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            className={styles.modalClose}
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Tutup dialog"
            data-modal-close
          >
            <X size={17} />
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function CategoryIcon({ categoryId, size = 16 }: { categoryId: CategoryId; size?: number }) {
  if (categoryId === "food") return <UtensilsCrossed size={size} />;
  if (categoryId === "transport") return <CarFront size={size} />;
  if (categoryId === "shopping") return <ShoppingBag size={size} />;
  if (categoryId === "others") return <Layers size={size} />;
  if (categoryId === "salary") return <BriefcaseBusiness size={size} />;
  if (categoryId === "freelance") return <Laptop size={size} />;
  return <Coins size={size} />;
}

export function Spinner({ size = 15 }: { size?: number }) {
  return <span className={styles.spin} style={{ display: "inline-flex" }} aria-hidden="true"><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.56" /></svg></span>;
}
