import { useState } from "react";
import { Modal } from "../utils/Modal";
import popupStyles from "./Footer.module.css";
import styles from "./InfoButton.module.css";

/*
    Opens the disclaimer that Discogs' API terms require the app to display
*/
export default function InfoButton() {
    const [open, setOpen] = useState(false);

    return (
        <>
            <button className={styles["info-button"]} aria-label="about this app" onClick={() => setOpen(true)}>
                i
            </button>
            {open &&
                <Modal>
                    <div className={popupStyles["popup-main"]}>
                        <div className={popupStyles["popup-container"]}>
                            <div className={popupStyles["close-button"]} onClick={() => setOpen(false)}>-</div>
                            <div style={{ height: "64px" }} />
                            <div className={popupStyles["popup-text"]}>
                                This application uses Discogs’ API but is not affiliated with, sponsored or endorsed
                                by Discogs. ‘Discogs’ is a trademark of Zink Media, LLC.
                            </div>
                        </div>
                    </div>
                </Modal>
            }
        </>
    );
}
