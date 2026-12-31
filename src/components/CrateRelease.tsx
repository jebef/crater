import { useEffect } from "react";
import { Modal } from "../utils/Modal";
import { discogsUrl } from "../utils/discogs";
import type { ReleasePopupProps } from "../../utils/types";
import ReleaseDetails from "./ReleaseDetails";
import styles from "./CrateRelease.module.css";

/* 
    View a release 
*/
export default function CrateRelease({ data, onClose }: ReleasePopupProps) {
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previous;
        };
    }, []);

    /*
        Opens the page for this release in a new tab
    */
    const handleLinkClick = () => {
        window.open(discogsUrl(data.id), "_blank", "noopener");
    }

    return (
        <Modal>
            <ReleaseDetails
                data={data}
                message={data.tracks.length === 0 ? "track list unavailable" : ""}
                onClose={onClose}
                button={
                    <div className={styles["cover-button"]} onClick={handleLinkClick}>
                        !
                    </div>
                }
            />
        </Modal>
    )
}
