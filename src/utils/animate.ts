// Time for the card to turn edge-on, and for a page to turn
export const HALF_TURN_MS = 500;

// Runs an animation and holds its final frame until cancelled
export function animate(element: HTMLElement, keyframes: Keyframe[], duration: number): Animation {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return element.animate(keyframes, {
        duration: reduceMotion ? 0 : duration,
        easing: "ease-in-out",
        fill: "forwards"
    });
}
