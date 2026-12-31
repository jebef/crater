import { useEffect, useRef, useState } from "react";
import { Modal } from "../utils/Modal";
import popupStyles from "./Footer.module.css";
import styles from "./AboutButton.module.css";

const EMAIL = "hello@crater.cool";

/*
    Opens the about text, including the disclaimer that Discogs' API terms require
*/
export default function AboutButton() {
    const [open, setOpen] = useState(false);
    // phones and tablets get the email as plain text
    const isTouch = window.matchMedia("(pointer: coarse)").matches;
    const [copyMessage, setCopyMessage] = useState("");
    const [showCopyMessage, setShowCopyMessage] = useState(false);
    const hideTimer = useRef<number | undefined>(undefined);
    const copyMessageRef = useRef<HTMLDivElement>(null);

    useEffect(() => () => window.clearTimeout(hideTimer.current), []);

    const handleClose = () => {
        window.clearTimeout(hideTimer.current);
        setShowCopyMessage(false);
        setOpen(false);
    }

    const handleEmailClick = async () => {
        try {
            await navigator.clipboard.writeText(EMAIL);
            setCopyMessage("copied to clipboard");
        } catch (err) {
            console.error("Failed to copy to clipboard:", err);
            setCopyMessage("couldn't copy");
        }

        // fade in, then back out after 3 seconds
        setShowCopyMessage(true);
        // on short screens the message can sit below the fold
        copyMessageRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
        window.clearTimeout(hideTimer.current);
        hideTimer.current = window.setTimeout(() => setShowCopyMessage(false), 3000);
    }

    return (
        <>
            <button className={styles["about-button"]} onClick={() => setOpen(true)}>
                about
            </button>
            {open &&
                <Modal>
                    <div className={popupStyles["popup-main"]}>
                        <div className={popupStyles["popup-container"]}>
                            <div className={popupStyles["close-button"]} onClick={handleClose}>-</div>
                            <div style={{ height: "64px" }} />
                            <div className={`${popupStyles["popup-text"]} ${styles["about-text"]}`}>
                                <p style={{ color: "rgb(0,255,0)", display: "flex", justifyContent: "space-between" }}>
                                    <span>v2.0</span>
                                    {/* <span>12/30/26</span> */}
                                </p>
                                <p>
                                    Crater is a free web app where users can build and share digital music grams
                                    known as “crates.”
                                </p>
                                <p>
                                    Frustration with Spotify’s business practices and the lack of a similar feature
                                    served as inspiration for this project, which was originally published in the
                                    winter of 2025.
                                </p>
                                <p>
                                    At the time, I was in the throes of an intense job hunt - grinding
                                    out late nights after work to land my first full-time software gig. The first
                                    version of Crater was written almost entirely by hand - sadly, an antiquated
                                    approach today.
                                </p>
                                <p>
                                    While 1.0 leveraged MusicBrainz, 2.0 uses Discogs’ API. <span style={{ color: "crimson" }}>Disclaimer: This application 
                                    is not affiliated with, sponsored or endorsed by Discogs. ‘Discogs’ is a trademark 
                                    of Zink Media, LLC.</span>
                                </p>
                                <p>
                                    Say hi! {isTouch
                                        ? <span style={{ color: "blueviolet" }}>{EMAIL}</span>
                                        : <button className={styles["email-button"]} onClick={handleEmailClick}>{EMAIL}</button>
                                    } 
                                </p>
                                {!isTouch &&
                                    <div
                                        ref={copyMessageRef}
                                        className={`${popupStyles["popup-message"]} ${styles["copy-message"]}`}
                                        style={{ opacity: showCopyMessage ? 1 : 0 }}
                                        role="status"
                                    >
                                        {copyMessage}
                                    </div>
                                }
                            </div>
                        </div>
                    </div>
                </Modal>
            }
        </>
    );
}
