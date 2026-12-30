import { useEffect, useState } from "react";
import ReleaseGroupResult from "./ReleaseGroupResult";
import DiscogsCredit from "./DiscogsCredit";
import { supabase } from "../utils/supabase";
import type { ReleaseGroup } from "../../utils/types";
import { Modal } from "../utils/Modal";
import styles from "./ArtistReleases.module.css";

export default function ArtistReleases({ artistId, name, handleClose }: { artistId: number, name: string, handleClose: () => void }) {
    const [cursor, setCursor] = useState<string>();
    const [next, setNext] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [releaseGroups, setReleaseGroups] = useState<ReleaseGroup[]>([]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError("");
        supabase.getArtistReleases(artistId, name, cursor)
            .then(data => {
                if (cancelled) return;
                setNext(data.next);
                setReleaseGroups(previous => {
                    const seen = new Set(previous.map(r => r.id));
                    return [...previous, ...data.results.filter(r => !seen.has(r.id))];
                });
            })
            .catch((err: Error) => {
                if (!cancelled) setError(err.message);
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [artistId, name, cursor]);

    return (
        <Modal>
            <div className={styles["main"]}>
                <div className={styles["container"]}>
                    <div className={styles["cancel-button"]} onClick={handleClose}>
                        -
                    </div>
                    <DiscogsCredit href={`https://www.discogs.com/artist/${artistId}`} />
                    <div className={styles["releases"]}>
                        {releaseGroups.map((release: ReleaseGroup) =>
                            <ReleaseGroupResult key={release.id} data={release} mode={1} />
                        )}
                        {loading &&
                            <div className={styles["loading-message"]}>
                                {`loading releases from ${name}...`}
                            </div>
                        }
                        {error &&
                            <div className={styles["loading-message"]}>
                                {error}
                            </div>
                        }
                        {!loading && !error && next &&
                            <div
                                className={styles["loading-message"]}
                                style={{ cursor: "crosshair", padding: "12px 0px" }}
                                onClick={() => setCursor(next)}
                            >
                                load more
                            </div>
                        }
                        {!loading && !error && !next && releaseGroups.length === 0 &&
                            <div className={styles["loading-message"]}>
                                {`no releases found :(`}
                            </div>
                        }
                    </div>
                </div>
            </div>
        </Modal>
    )
}
