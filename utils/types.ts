export type Artist = {
    id: number;         // Discogs artist id, 0 when unknown
    name: string;
    imageUrl?: string;  // only set on artist search results
}

export type Track = {
    position: string;   // "1", "A1", ...
    title: string;
    duration: string;   // "4:44", or "" when Discogs has none
}

export type Label = {
    name: string;
}

export interface ReleasePopupProps {
    data: ReleaseGroup;
    onClose: () => void;
}

export type SupaCrate = {
    title: string;
    to_name: string;
    from_name: string;
    description: string;
}

export type ReleaseGroup = {
    id: string;         // "master:123", "release:456", or "mb:<mbid>" for unmatched older entries
    title: string;
    type: string;       // "Album" | "EP" | "Single" | ""
    coverUrl: string;   // large image, for popups
    thumbUrl: string;   // small image, for lists
    artists: Artist[];
    firstReleaseYear: string;
    tracks: Track[];
    labels: Label[];
    hasDetails: boolean; // false for search results, which carry no tracks
}

export type ArtistReleasesPage = {
    results: ReleaseGroup[];
    next: string | null; // cursor for the next page
}

export type ReleaseNote = {
    mbid: string;
    content: string;
}

export type Crate = {
    title: string;
    toName: string;
    fromName: string;
    description: string;
    releaseGroups: ReleaseGroup[];
    notes: ReleaseNote[];
}
