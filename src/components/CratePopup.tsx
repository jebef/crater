import { useEffect } from "react";
import CrateReleaseCollection from "./CrateReleaseCollection";
import type { ReleaseGroup } from "../../utils/types";
import DiscogsCredit from "./DiscogsCredit";
import { Modal } from "../utils/Modal";
import styles from "./CratePopup.module.css";

export default function CratePopup({ releases, handleClose }: { releases: ReleaseGroup[], handleClose: () => void }) {
    useEffect(() => {
        document.body.style.overflow = "hidden"

        return () => {
            document.body.style.overflow = "";
        }
    })

    return (
        <Modal>
            <div className={styles["main"]}>
                <div className={styles["container"]}>
                    <div className={styles["cancel-button"]} onClick={handleClose}>
                        -
                    </div>
                    <DiscogsCredit href="https://www.discogs.com" />
                    <div className={styles["releases"]}>
                        {releases && releases.map((r: ReleaseGroup, index) =>
                            <CrateReleaseCollection key={index} data={r} mode={1} />
                        )}
                        <div style={{ height: "120px"}}></div>
                    </div>
                </div>
            </div>
        </Modal>
    );
}