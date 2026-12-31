import { useEffect, useRef, useState } from "react";
import { paginate } from "./paginate";
import styles from "../components/Gram.module.css";

export type MessageLayout = {
    pages: string[];
    lineHeights?: { first: number, rest: number }; // only when there is more than one page
}

/*
    Splits the message into pages that fit the card, and re-splits if the card changes size.
    Measures with a hidden copy of the page, so the result matches what is displayed.
*/
export function useMessagePages(message: string) {
    const text = message.replace(/\r\n?/g, "\n").trim();
    const measureRef = useRef<HTMLDivElement | null>(null);
    const [layout, setLayout] = useState<MessageLayout>({ pages: [text] });

    useEffect(() => {
        const page = measureRef.current;
        if (!page) return;
        const [title, body] = Array.from(page.children) as HTMLElement[];

        const update = () => {
            if (page.clientHeight === 0) return;
            const heightOf = (element: HTMLElement) => element.getBoundingClientRect().height;
            const space = (index: number) => heightOf(page) - (index === 0 ? heightOf(title) : 0);
            const bodyHeight = (content: string, index: number) => {
                body.textContent = content;
                body.classList.toggle(styles["first-page"], index === 0);
                return heightOf(body);
            };
            const fits = (content: string, index: number) => bodyHeight(content, index) <= space(index);

            // the arrows need room, but only when there is more than one page
            body.classList.remove(styles["with-arrows"]);
            if (fits(text, 0)) {
                setLayout({ pages: [text] });
                return;
            }
            body.classList.add(styles["with-arrows"]);

            // share out the leftover space between lines, so full pages end right above the arrows
            const line = parseFloat(getComputedStyle(body).lineHeight);
            const stretch = (index: number) => {
                const available = space(index) - (bodyHeight("x", index) - line);
                return available / Math.max(1, Math.floor(available / line));
            };
            setLayout({ pages: paginate(text, fits), lineHeights: { first: stretch(0), rest: stretch(1) } });
        };

        const observer = new ResizeObserver(update);
        observer.observe(page);
        return () => observer.disconnect();
    }, [text]);

    return { ...layout, measureRef };
}
