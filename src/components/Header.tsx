import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./Header.module.css";

// children sit at the right edge of the header
export default function Header({ children }: { children?: ReactNode }) {

    const navigate = useNavigate();

    const handleClick = () => {
        navigate("/");
    }

    return (
        <div className={styles["container"]}>
            <div className={styles["title"]} onClick={handleClick}>
                crater
            </div>
            {children}
        </div>
    );
}