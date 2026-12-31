import { useState, useEffect } from "react";
import { useCrate } from "../contexts/CrateContext";
import { supabase } from "../utils/supabase";
import { Modal } from "../utils/Modal";
import type { ReleasePopupProps } from "../../utils/types";
import ReleaseDetails from "./ReleaseDetails";
import styles from "./ReleasePopup.module.css";

/* 
    Engage with a release: view it, and add it to or remove it from the crate.
    The choice is applied on close, so removing a release doesn't unmount its own popup.
*/
export default function ReleasePopup({ data, onClose }: ReleasePopupProps) {
    const { state, dispatch } = useCrate();
    const inCrate = state.releaseGroups.some(r => r.id === data.id);
    const [selected, setSelected] = useState(inCrate);
    const [release, setRelease] = useState(data);
    const [message, setMessage] = useState(data.hasDetails ? "" : "loading tracks...");

    useEffect(() => {
        // disable page scroll 
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = previous;
        };
    }, []);

    // search results have no tracks or labels, so load them on open
    useEffect(() => {
        if (data.hasDetails) return;
        let cancelled = false;
        supabase.getRelease(data.id)
            .then(details => {
                if (cancelled) return;
                setRelease({ ...details, coverUrl: details.coverUrl || data.coverUrl, thumbUrl: details.thumbUrl || data.thumbUrl });
                setMessage("");
            })
            .catch((err: Error) => {
                if (!cancelled) setMessage(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [data]);

    const handleClose = () => {
        if (selected && !inCrate) dispatch({ type: "ADD_RELEASE_GROUP", payload: release });
        if (!selected && inCrate) dispatch({ type: "REMOVE_RELEASE_GROUP", payload: data.id });
        onClose();
    }

    return (
        <Modal>
            <ReleaseDetails
                data={release}
                message={message}
                onClose={handleClose}
                button={
                    <div
                        className={`${styles["cover-button"]} ${selected ? styles.active : styles.inactive}`}
                        onClick={() => setSelected(!selected)}
                    >
                        +
                    </div>
                }
            />
        </Modal>
    )
}
