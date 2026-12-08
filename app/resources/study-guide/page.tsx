import Link from "next/link";
import PublicSiteHeader from "@/components/PublicSiteHeader";

const guideUrl = "/literature/adult-sabbath-school-study-guide-2026-q4.pdf";
const lessons = [
  ["The Creator Speaks", "September 26–October 2", 5],
  ["The Call of a Prophet", "October 3–9", 18],
  ["Old Testament Prophets", "October 10–16", 31],
  ["New Testament Prophets", "October 17–23", 44],
  ["Revelation and Inspiration", "October 24–30", 57],
  ["The Prophetic Writings", "October 31–November 6", 72],
  ["Now Hear This!", "November 7–13", 85],
  ["Interpreting Prophetic Writings", "November 14–20", 98],
  ["Testing the Prophets", "November 21–27", 111],
  ["Prophetic Authority and Relevance", "November 28–December 4", 124],
  ["Prophetic Manifestation in Crucial Moments", "December 5–11", 137],
  ["End-Time Prophetic Revelations", "December 12–18", 150],
  ["Blessings From the Prophetic Word", "December 19–25", 163],
] as const;

export default function StudyGuidePage() {
  return (
    <main className="public-content-page public-resources">
      <PublicSiteHeader />
      <div className="public-resources-main">
        <Link className="public-resource-back" href="/resources">← All resources</Link>
        <header className="public-resources-heading">
          <span>SABBATH SCHOOL · LESSON STUDY</span>
          <h1>Study guide library</h1>
          <p>Fourth Quarter 2026 · The Gift of Prophecy · Teachers Edition</p>
        </header>
        <section className="study-guide-notice">
          <h2>Read the complete quarterly guide</h2>
          <p>This guide is available to read publicly online or download for offline study.</p>
          <div className="study-guide-actions">
            <a href={guideUrl} download>Download the complete guide (PDF)</a>
            <a href={guideUrl} target="_blank" rel="noreferrer">Open PDF in a new tab</a>
          </div>
          <h3>Quarter lessons</h3>
          <ol className="study-guide-lessons">
            {lessons.map(([title, dates, page]) => (
              <li key={title}>
                <a href={`${guideUrl}#page=${page}`} target="study-guide-reader">
                  <span>{title}</span>
                  <small>{dates}</small>
                </a>
              </li>
            ))}
          </ol>
          <p id="study-guide-reader-help" className="study-guide-reader-help">
            If the PDF does not display in your browser, use “Open PDF in a new tab” or download the guide above.
          </p>
          <iframe
            className="study-guide-document"
            name="study-guide-reader"
            title="Fourth Quarter 2026 Adult Sabbath School Bible Study Guide"
            aria-describedby="study-guide-reader-help"
            src={`${guideUrl}#view=FitH`}
          />
        </section>
      </div>
    </main>
  );
}
