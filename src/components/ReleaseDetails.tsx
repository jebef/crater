import type { ReactNode } from "react";
import type { ReleaseGroup } from "../../utils/types";
import { discogsUrl } from "../utils/discogs";
import CoverImage from "./CoverImage";
import DiscogsCredit from "./DiscogsCredit";
import styles from "./ReleasePopup.module.css";

/*
    Popup body shared by the editor (add/remove) and the crate page (view)
*/
export default function ReleaseDetails({ data, message, button, onClose }: {
    data: ReleaseGroup,
    message?: string,
    button: ReactNode,
    onClose: () => void
}) {
    const title = data.firstReleaseYear ? `${data.title} | ${data.firstReleaseYear}` : data.title;
    const artists = data.artists.map(a => a.name).join(", ");
    const labels = data.labels.map(l => l.name).join(", ");
    const padNumbers = data.tracks.length > 9;

    return (
        <div className={styles["main"]}>
            <div className={styles["container"]} onClick={(e) => e.stopPropagation()}>
                <div className={styles["close-button"]} onClick={onClose}>
                    x
                </div>

                <div className={styles["cover-hub"]}>
                    <div className={styles["cover"]}>
                        <CoverImage src={data.coverUrl} className={styles["img"]} pixelClassName={styles["pixel-img"]} />
                    </div>
                    <div style={{ marginTop: "auto" }}>
                        {button}
                    </div>
                </div>
                <div className={styles["text-info"]} style={{ paddingTop: "15px" }}>
                    {title}
                </div>
                {artists && <div className={styles["text-info"]}>{artists}</div>}
                {labels && <div className={styles["text-info"]}>{labels}</div>}
                {data.type &&
                    <div className={styles["text-info"]} style={{ textTransform: "lowercase" }}>
                        \{data.type}
                    </div>
                }
                {!data.id.startsWith("mb:") && <DiscogsCredit href={discogsUrl(data.id)} />}
                <div style={{ height: "18px", flex: "0 0 auto" }}></div>
                {message && <div className={styles["text-info"]}>{message}</div>}
                <div className={styles["track-list"]}>
                    {data.tracks.map((t, index) => (
                        <div className={styles["track"]} key={index}>
                            <div>
                                {padNumbers && /^\d$/.test(t.position) ? `${t.position}\u00A0` : t.position}
                            </div>
                            <div style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis"
                            }}>
                                {`\u00A0${t.title}`}
                            </div>
                            <div style={{ marginLeft: "auto" }}>
                                {`\u00A0${t.duration}`}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
