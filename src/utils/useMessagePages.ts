import { useEffect, useRef, useState } from "react";
import { paginate } from "./paginate";
import styles from "../components/Gram.module.css";

/*
    Splits the message into pages that fit the card, and re-splits if the card changes size.
    Measures with a hidden copy of the page, so the result matches what is displayed.
*/
export function useMessagePages(text: string) {
    const measureRef = useRef<HTMLDivElement | null>(null);
    const [pages, setPages] = useState<string[]>([text]);

    useEffect(() => {
        const page = measureRef.current;
        if (!page) return;
        const [title, body] = Array.from(page.children) as HTMLElement[];

        const update = () => {
            if (page.clientHeight === 0) return;
            const space = (index: number) => page.clientHeight - (index === 0 ? title.offsetHeight : 0);
            const fits = (content: string, index: number) => {
                body.textContent = content;
                body.classList.toggle(styles["first-page"], index === 0);
                return body.offsetHeight <= space(index);
            };

            // the arrows need room, but only when there is more than one page
            body.classList.remove(styles["with-arrows"]);
            if (fits(text, 0)) {
                setPages([text]);
                return;
            }
            body.classList.add(styles["with-arrows"]);
            setPages(paginate(text, fits));
        };

        const observer = new ResizeObserver(update);
        observer.observe(page);
        return () => observer.disconnect();
    }, [text]);

    return { pages, measureRef };
}
