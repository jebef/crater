// Discogs' API terms require this notice, with a followable link, next to any data it provides
export default function DiscogsCredit({ href }: { href: string }) {
    return (
        <div style={{ flex: "0 0 auto", fontSize: "14px", padding: "6px 0px", color: "whitesmoke" }}>
            <a href={href} target="_blank" rel="noopener" style={{ color: "inherit" }}>
                Data provided by Discogs.
            </a>
        </div>
    );
}
