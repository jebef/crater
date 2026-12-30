import { useState } from "react";
import QuestionMark from "/images/question-mark.png";

// Shows the question mark when there is no image or it fails to load
export default function CoverImage({ src, className, pixelClassName }: {
    src: string | undefined,
    className?: string,
    pixelClassName?: string
}) {
    const [failedSrc, setFailedSrc] = useState<string>();
    const usable = src && src !== failedSrc;

    return (
        <img
            className={usable ? className : pixelClassName}
            src={usable ? src : QuestionMark}
            loading="lazy"
            alt=""
            onError={() => setFailedSrc(src)}
        />
    );
}
