/**
 * Splits text into pages, breaking between words where possible.
 * A page ends in "\n" if the next one starts a new line, rather than carrying on the same one.
 *
 * @param fits - whether a piece of text fits on the given page (0 is the first)
 */
export function paginate(text: string, fits: (text: string, page: number) => boolean): string[] {
    const pages: string[] = [];
    let rest = Array.from(text.trim()); // by character, so emoji are never cut in half

    while (rest.length > 0) {
        // binary search for the most characters that fit; always take at least one
        let low = 1;
        let high = rest.length;
        while (low < high) {
            const mid = Math.ceil((low + high) / 2);
            if (fits(rest.slice(0, mid).join(""), pages.length)) low = mid;
            else high = mid - 1;
        }

        let end = low;
        if (end < rest.length && !/\s/.test(rest[end])) {
            // mid-word: back up to the previous space, unless the word fills the page
            let space = end - 1;
            while (space > 0 && !/\s/.test(rest[space])) space--;
            if (space > 0) end = space;
        }

        const page = rest.slice(0, end).join("");
        const remaining = rest.slice(end).join("");
        const gap = page.slice(page.trimEnd().length) + remaining.slice(0, remaining.length - remaining.trimStart().length);
        rest = Array.from(remaining.trimStart());
        pages.push(page.trim() + (rest.length > 0 && gap.includes("\n") ? "\n" : ""));
    }

    return pages.length > 0 ? pages : [""];
}
