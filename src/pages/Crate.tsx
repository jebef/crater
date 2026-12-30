import { useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../utils/supabase";
import CrateAnimation from "../components/CrateAnimation";
import CratePopup from "../components/CratePopup";
import GramAutoSize from "../components/GramAutoSize";
import type { SupaCrate, ReleaseGroup } from "../../utils/types";
import styles from "./Crate.module.css";
import Footer from "../components/Footer";

export default function Crate() {
    const { key } = useParams();
    const [crate, setCrate] = useState<SupaCrate | null>(null);
    const [releases, setReleases] = useState<ReleaseGroup[]>([]);

    const [showCrate, setShowCrate] = useState(false);

    const [errorMessage, setErrorMessage] = useState("")

    const handleCrateClick = () => {
        setShowCrate(true);
    }

    const handleCrateClose = () => {
        setShowCrate(false);
    }

    useEffect(() => {
        if (!key) return;
        let cancelled = false;
        supabase.getCrate(key)
            .then(({ crate, releases }) => {
                if (cancelled) return;
                setCrate(crate);
                setReleases(releases);
            })
            .catch((err: Error) => {
                if (!cancelled) setErrorMessage(err.message);
            });
        return () => {
            cancelled = true;
        };
    }, [key]);

    if (errorMessage) return <div className={styles["message"]}>{errorMessage}</div>;

    if (!crate || !releases) return <div className={styles["message"]}>Loading...</div>;

    return (
        <>
            <div className={styles["main-container"]}>
                <br></br>
                <div className={styles["animation-cropper"]}> 
                    <CrateAnimation handleClick={handleCrateClick} />
                </div>
                <br></br>
                {/* <Gram crate={crate} /> */}
                <GramAutoSize crate={crate} />
                <br></br>
                <Footer/>
                <br></br>
            </div>
            { showCrate && 
                <CratePopup releases={releases} handleClose={handleCrateClose}/>
            }
        </>
    );
}
