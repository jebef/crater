// Page on discogs.com for a release id such as "master:123"
export function discogsUrl(id: string): string {
    return id.startsWith("mb:")
        ? `https://musicbrainz.org/release-group/${id.slice(3)}`
        : `https://www.discogs.com/${id.replace(":", "/")}`;
}
