import { useState, useEffect } from "react";
import { useCrate } from "../contexts/CrateContext";
import { supabase } from "../utils/supabase";
import { useNavigate } from "react-router-dom";

import AddRelease from "./AddRelease";
import ReleaseGroupResult from "./ReleaseGroupResult";
import type { ReleaseGroup } from "../../utils/types";
import styles from "./CrateEditor.module.css";

export default function CrateEditor() {
    const { state, dispatch } = useCrate();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [fadeInError, setFadeInError] = useState(false);

    const handleSubmit = async () => {
        const complete = state.title.trim() !== "" && state.description.trim() !== "" &&
            state.toName.trim() !== "" && state.fromName.trim() !== "" &&
            state.releaseGroups.length !== 0;

        if (!complete) {
            setError("please complete all fields before submitting");
            return;
        }

        if (saving) return;
        setSaving(true);
        try {
            // save crate to supa db, then navigate to its page 
            const key = await supabase.newCrate(state);
            navigate(`/crate/${key}`);
        } catch (err) {
            setSaving(false);
            setError((err as Error).message);
        }
    }

    useEffect(() => {
        if (error) {
            setFadeInError(true);

            setTimeout(() => {
                setFadeInError(false);
                setTimeout(() => {
                    setError("");
                }, 600);
            }, 3000);
        }
    }, [error]);

    return (
        <div className={styles["main-container"]}>
            <input
                className={styles["title-input"]}
                type="text"
                id="title"
                placeholder="title"
                value={state.title}
                onChange={(e) => dispatch({ type: "SET_TITLE", payload: e.target.value })}
            />
            <input
                className={styles["to-name-input"]}
                type="text"
                id="to-name"
                placeholder="to:"
                value={state.toName}
                onChange={(e) => dispatch({ type: "SET_TO_NAME", payload: e.target.value })}
            />
            <input
                className={styles["from-name-input"]}
                type="text"
                id="from-name"
                placeholder="from:"
                value={state.fromName}
                onChange={(e) => dispatch({ type: "SET_FROM_NAME", payload: e.target.value })}
            />
            <textarea
                className={styles["description-input"]}
                id="description"
                placeholder="..."
                value={state.description}
                onChange={(e) => dispatch({ type: "SET_DESCRIPTION", payload: e.target.value })}
            />
                {
                    state.releaseGroups.map((r: ReleaseGroup) => (
                        <ReleaseGroupResult key={r.id} data={r} mode={0} />
                    ))
                }
            <AddRelease />
            {error &&
                <div
                    className={styles["error-message"]}
                    style={{
                        opacity: fadeInError ? 1 : 0,
                        transition: "opacity 0.5s ease-in-out"
                    }}
                >
                    {error}
                </div>
            }
            <div className={styles["submit-button"]} onClick={handleSubmit}>
                {saving ? "saving..." : "fin"}
            </div>
        </div>
    )
}