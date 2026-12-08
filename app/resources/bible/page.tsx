import Link from "next/link";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import KJVReader from "@/components/resources/KJVReader";

export default function BibleReaderPage() {
  return (
    <main className="public-resources">
      <PublicSiteHeader />
      <div className="public-resources-main">
        <Link className="public-resource-back" href="/resources">← All resources</Link>
        <header className="public-resources-heading">
          <span>HOLY BIBLE · KING JAMES VERSION</span>
          <h1>Read and search scripture</h1>
          <p>Choose a book and chapter, or search for a word or phrase across the 66-book canon.</p>
        </header>
        <KJVReader />
      </div>
    </main>
  );
}
