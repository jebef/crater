import { useState } from "react";
import SearchResult from "./SearchResult";
import type { Artist } from "../../utils/types";
import ArtistReleases from "./ArtistReleases";

export default function ArtistResult({ data }: { data: Artist }) {
    const [showReleases, setShowReleases] = useState(false);

    const handleClick = async () => {
        setShowReleases(true);
    }

    const handleClose = () => {
        setShowReleases(false);
    }

    return (
        <>
            <SearchResult
                img={data.imageUrl}
                title={data.name}
                subTitle={undefined}
                onClick={handleClick}
                mode={1}
            />
            { showReleases && 
                <ArtistReleases artistId={data.id} name={data.name} handleClose={handleClose}/>
            }
        </>
    )
}