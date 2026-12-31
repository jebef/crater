import { useRef, useState } from "react";
import type { MouseEvent, RefObject } from "react";
import { flushSync } from "react-dom";
import HandNext from "/images/crater-hand-next.png";
import { animate, HALF_TURN_MS } from "../utils/animate";
import type { MessageLayout } from "../utils/useMessagePages";
import styles from "./Gram.module.css";

// Hidden copy of a page, used by useMessagePages to work out what fits
export function MessageMeasure({ title, measureRef }: { title: string, measureRef: RefObject<HTMLDivElement | null> }) {
    return (
        <div className={styles["page"]} style={{ visibility: "hidden", pointerEvents: "none" }} ref={measureRef} aria-hidden>
            <div className={styles["crate-title"]}><span>{title.toUpperCase()}</span></div>
            <div className={styles["crate-description"]} />
        </div>
    );
}

// Only the paragraph that carries on overleaf gets a full last line
function PageText({ text, continues }: { text: string, continues: boolean }) {
    if (!continues) return text;
    const start = text.lastIndexOf("\n") + 1;
    return (
        <>
            {start > 0 && <div>{text.slice(0, start)}</div>}
            <div className={styles["continues"]}>{text.slice(start)}</div>
        </>
    );
}

// The art points right, so the previous arrow is mirrored in CSS
function PageArrow({ direction, onClick }: { direction: "previous" | "next", onClick: () => void }) {
    const handleClick = (e: MouseEvent) => {
        e.stopPropagation(); // anywhere else on the card turns it over
        onClick();
    }

    return (
        <button
            className={`${styles["arrow"]} ${styles[`arrow-${direction}`]}`}
            aria-label={`${direction} page`}
            onClick={handleClick}
        >
            <img className={styles["arrow-image"]} src={HandNext} alt="" draggable={false} />
        </button>
    );
}

/*
    The back of the card. `turning` is shared with the card so only one animation runs at a time.
*/
export default function GramMessage({ title, pages, lineHeights, page, onPageChange, turning }: {
    title: string,
    pages: string[],
    lineHeights: MessageLayout["lineHeights"],
    page: number,
    onPageChange: (page: number) => void,
    turning: RefObject<boolean>
}) {
    const [target, setTarget] = useState<number | null>(null);
    const topRef = useRef<HTMLDivElement | null>(null);

    // Like a book: the earlier page always lies on top and folds towards its left edge
    const turnPage = async (to: number) => {
        if (turning.current) return;
        turning.current = true;
        try {
            flushSync(() => setTarget(to));
            if (topRef.current) {
                const folded = { transform: "scaleX(0)" };
                const flat = { transform: "scaleX(1)" };
                await animate(topRef.current, to > page ? [flat, folded] : [folded, flat], HALF_TURN_MS).finished;
            }
            flushSync(() => {
                onPageChange(to);
                setTarget(null);
            });
            topRef.current?.getAnimations().forEach(a => a.cancel());
        } finally {
            turning.current = false;
        }
    }

    const visible = target === null ? [page] : [Math.max(page, target), Math.min(page, target)];

    return visible.map((index, layer) => (
        <div
            key={index}
            className={styles["page"]}
            ref={layer === visible.length - 1 ? topRef : undefined}
        >
            {index === 0 && <div className={styles["crate-title"]}><span>{title.toUpperCase()}</span></div>}
            <div
                className={[
                    styles["crate-description"],
                    index === 0 && styles["first-page"]
                ].filter(Boolean).join(" ")}
                style={lineHeights && { lineHeight: `${index === 0 ? lineHeights.first : lineHeights.rest}px` }}
            >
                <PageText text={pages[index]} continues={index < pages.length - 1 && !pages[index].endsWith("\n")} />
            </div>
            {index > 0 && <PageArrow direction="previous" onClick={() => turnPage(index - 1)} />}
            {index < pages.length - 1 && <PageArrow direction="next" onClick={() => turnPage(index + 1)} />}
        </div>
    ));
}
