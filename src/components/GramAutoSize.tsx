import { useRef, useState, useEffect } from "react";
import { flushSync } from "react-dom";
import Border from "/images/music-gram-border-3.png";
import { useAutoFontSize } from "../utils/useAutoFontSize";
import type { SupaCrate } from "../../utils/types";
import styles from "./Gram.module.css";

const HALF_TURN_MS = 500;
const FADE_MS = 300;
const MAX_RESIZE_MS = 900;

// Runs an animation and holds its final frame until cancelled
function animate(element: HTMLElement, keyframes: Keyframe[], duration: number, delay = 0): Animation {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return element.animate(keyframes, {
        duration: reduceMotion ? 0 : duration,
        delay: reduceMotion ? 0 : delay,
        easing: "ease-in-out",
        fill: "forwards"
    });
}

// Longer messages get a little more time, so the card never lurches
function resizeDuration(from: string, to: string): number {
    const distance = Math.abs(parseFloat(to) - parseFloat(from));
    return Math.min(MAX_RESIZE_MS, Math.max(HALF_TURN_MS, distance * 1.5));
}

export default function GramAutoSize({ crate }: { crate: SupaCrate }) {
    const toNameRef = useRef<HTMLDivElement | null>(null);
    const fromNameRef = useRef<HTMLDivElement | null>(null);

    const [toDims, setToDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
    const [fromDims, setFromDims] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

    // Measure container dimensions after layout settles
    useEffect(() => {
        // Use requestAnimationFrame to ensure measurement happens after layout
        const measureDimensions = () => {
            if (toNameRef.current && fromNameRef.current) {
                // Force a reflow to ensure accurate measurements
                void toNameRef.current.offsetHeight;
                void fromNameRef.current.offsetHeight;

                const toBox = toNameRef.current.getBoundingClientRect();
                const fromBox = fromNameRef.current.getBoundingClientRect();

                setToDims({ width: toBox.width, height: toBox.height });
                setFromDims({ width: fromBox.width, height: fromBox.height });
            }
        };

        // Wait for next frame to measure
        requestAnimationFrame(() => {
            requestAnimationFrame(measureDimensions);
        });
    }, [crate]);

    // Use auto font sizing hook for both names
    const toNameFont = useAutoFontSize({
        text: crate.to_name,
        maxWidth: toDims.width,
        maxHeight: toDims.height,
        maxFontSize: 100,
        minFontSize: 18
    });

    const fromNameFont = useAutoFontSize({
        text: crate.from_name,
        maxWidth: fromDims.width,
        maxHeight: fromDims.height,
        maxFontSize: 100,
        minFontSize: 18
    });

    const MAX_TILT = 5;
    const MIN_TILT = 2;
    const [tilt, setTilt] = useState(0);
    const [orientation, setOrientation] = useState(0);

    useEffect(() => {
        setTilt(Math.floor(Math.random() * (MAX_TILT - MIN_TILT + 1)) + MIN_TILT);
        setOrientation(Math.round(Math.random()));
    }, [crate]);

    const [showFront, setShowFront] = useState(true);
    const gramRef = useRef<HTMLDivElement | null>(null);

    const messageRef = useRef<HTMLDivElement | null>(null);
    const turning = useRef(false);

    const height = (gram: HTMLElement) => getComputedStyle(gram).height;
    const fold = (gram: HTMLElement, delay = 0) =>
        animate(gram, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], HALF_TURN_MS, delay);
    const unfold = (gram: HTMLElement) =>
        animate(gram, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], HALF_TURN_MS);
    const resize = (gram: HTMLElement, from: string, to: string) =>
        animate(gram, [{ height: from }, { height: to }], resizeDuration(from, to));

    // Turn over, grow to fit the message, then fade the message in
    const turnToBack = async (gram: HTMLElement) => {
        const from = height(gram);
        const folded = fold(gram);
        await folded.finished;

        flushSync(() => setShowFront(false));
        const message = messageRef.current;
        if (!message) return;
        const to = height(gram);
        const hidden = animate(message, [{ opacity: 0 }, { opacity: 0 }], 0);

        // set only after measuring: a clipped card stops reporting its message's full height
        gram.style.overflow = "hidden";
        const animations = [unfold(gram), resize(gram, from, to)];
        folded.cancel();
        await Promise.all(animations.map(a => a.finished));
        gram.style.overflow = "";
        animations.forEach(a => a.cancel());

        const shown = animate(message, [{ opacity: 0 }, { opacity: 1 }], FADE_MS);
        hidden.cancel();
        await shown.finished;
        shown.cancel();
    }

    // The same in reverse: fade the message out, shrink while turning, show the names
    const turnToFront = async (gram: HTMLElement) => {
        const message = messageRef.current;
        if (!message) return;
        await animate(message, [{ opacity: 1 }, { opacity: 0 }], FADE_MS).finished;

        const from = height(gram);
        message.style.display = "none";
        const to = height(gram);
        message.style.display = "";

        gram.style.overflow = "hidden";
        // finish folding as the shrinking finishes, so the card is never gone for long
        const animations = [fold(gram, resizeDuration(from, to) - HALF_TURN_MS), resize(gram, from, to)];
        await Promise.all(animations.map(a => a.finished));
        gram.style.overflow = "";

        flushSync(() => setShowFront(true));
        const unfolded = unfold(gram);
        animations.forEach(a => a.cancel());
        await unfolded.finished;
        unfolded.cancel();
    }

    const handleClick = async () => {
        const gram = gramRef.current;
        if (!gram || turning.current) return;

        turning.current = true;
        try {
            await (showFront ? turnToBack(gram) : turnToFront(gram));
        } finally {
            turning.current = false;
        }
    }

    return (
        <>
            {/* Hidden measurement spans for auto font sizing */}
            <span
                ref={toNameFont.measureRef}
                style={{
                    position: 'absolute',
                    visibility: 'hidden',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                    zIndex: -1
                }}
            >
                {crate.to_name}
            </span>
            <span
                ref={fromNameFont.measureRef}
                style={{
                    position: 'absolute',
                    visibility: 'hidden',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                    zIndex: -1
                }}
            >
                {crate.from_name}
            </span>

            <div
                className={styles["container"]}
                ref={gramRef}
                style={{
                    flexDirection: showFront ? "row" : "column",
                    justifyContent: showFront ? "space-between" : "flex-start"
                }}
                onClick={handleClick}
            >
                {showFront &&
                    <>
                        <img className={styles["border-img"]} src={Border} />
                        <div className={styles["greeting-container"]}>
                            <div className={styles["name-block"]}>
                                <div className={styles["to"]}>to:</div>
                                <div
                                    className={styles["to-name"]}
                                    ref={toNameRef}
                                    style={{
                                        flex: '1 1 auto',
                                        display: 'flex',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        lineHeight: 1,
                                        textAlign: 'center',
                                        rotate: `${orientation === 0 ? tilt : -tilt}deg`
                                    }}
                                >
                                    <span style={{
                                        color: 'whitesmoke',
                                        fontSize: `${toNameFont.fontSize * 0.9}px`
                                    }}>
                                        {crate.to_name}
                                    </span>
                                </div>
                            </div>
                            <div className={styles["name-block"]}>
                                <div className={styles["from"]}>from:</div>
                                <div
                                    className={styles["from-name"]}
                                    ref={fromNameRef}
                                    style={{
                                        flex: '1 1 auto',
                                        display: 'flex',
                                        justifyContent: 'center',
                                        alignItems: 'center',
                                        lineHeight: 1,
                                        textAlign: 'center',
                                        rotate: `${orientation === 1 ? tilt : -tilt}deg`
                                    }}
                                >
                                    <span style={{
                                        color: 'whitesmoke',
                                        fontSize: `${fromNameFont.fontSize * 0.9}px`
                                    }}>
                                        {crate.from_name}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <img className={styles["border-img"]} style={{ transform: "scaleX(-1)" }} src={Border} />
                    </>
                }
                {!showFront &&
                    <div className={styles["message"]} ref={messageRef}>
                        <div className={styles["crate-title"]}>
                            {crate.title.toUpperCase()}
                        </div>
                        <div className={styles["crate-description"]}>
                            {crate.description}
                        </div>
                    </div>
                }
            </div>
        </>
    );
}