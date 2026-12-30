/**
 * Splits text into pages, breaking between words where possible.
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

        pages.push(rest.slice(0, end).join("").trim());
        rest = Array.from(rest.slice(end).join("").trimStart());
    }

    return pages.length > 0 ? pages : [""];
}
