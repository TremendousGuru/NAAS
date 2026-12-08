import Link from "next/link";
import PublicSiteHeader from "@/components/PublicSiteHeader";

export default function PublicResourcesPage() {
  return (
    <main className="public-content-page public-resources">
      <PublicSiteHeader />
      <div className="public-resources-main">
        <header className="public-resources-heading">
          <span>NAASCONNECT · FAITH AND LEARNING</span>
          <h1>Resources for study and service</h1>
          <p>Read the King James Version Bible online and find approved Sabbath School study resources.</p>
        </header>
        <section className="public-resource-grid">
          <article>
            <span>HOLY BIBLE</span><h2>King James Version</h2>
            <p>Browse all 66 books by chapter and search the Bible text.</p>
            <Link href="/resources/bible">Open Bible reader →</Link>
          </article>
          <article>
            <span>SABBATH SCHOOL</span><h2>Lesson study guide</h2>
            <p>Read the 13 lessons in the public fourth-quarter 2026 Teachers Edition.</p>
            <Link href="/resources/study-guide">Open the study guide →</Link>
          </article>
        </section>
      </div>
    </main>
  );
}
