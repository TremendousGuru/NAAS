"use client";

import { useEffect, useMemo, useState } from "react";

type Chapter = { number: number; verses: Record<string, string> };
type BibleBook = { name: string; chapters: Chapter[] };
type BibleData = { books: BibleBook[] };
type SearchMatch = { book: string; chapter: number; verse: number; text: string };

export default function KJVReader() {
  const [bible, setBible] = useState<BibleData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [bookName, setBookName] = useState("Genesis");
  const [chapterNumber, setChapterNumber] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/data/kjv.json", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`Bible data request failed (${response.status})`);
        return response.json() as Promise<BibleData>;
      })
      .then(setBible)
      .catch(error => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError(true);
      });
    return () => controller.abort();
  }, []);

  const selectedBook = bible?.books.find(book => book.name === bookName);
  const selectedChapter = selectedBook?.chapters.find(chapter => chapter.number === chapterNumber);
  const searchResults = useMemo(() => {
    if (!bible || searchTerm.length < 3) return [];
    const needle = searchTerm.toLocaleLowerCase();
    const matches: SearchMatch[] = [];
    for (const book of bible.books) {
      for (const chapter of book.chapters) {
        for (const [verseNumber, text] of Object.entries(chapter.verses)) {
          if (text.toLocaleLowerCase().includes(needle)) {
            matches.push({ book: book.name, chapter: chapter.number, verse: Number(verseNumber), text });
            if (matches.length === 30) return matches;
          }
        }
      }
    }
    return matches;
  }, [bible, searchTerm]);

  const openMatch = (match: SearchMatch) => {
    setBookName(match.book);
    setChapterNumber(match.chapter);
    setSearchInput("");
    setSearchTerm("");
  };

  return (
    <section className="kjv-reader" aria-label="King James Version Bible reader">
      <div className="kjv-reader-controls">
        <label>
          Book
          <select
            value={bookName}
            disabled={!bible}
            onChange={event => {
              setBookName(event.target.value);
              setChapterNumber(1);
            }}
          >
            {(bible?.books ?? []).map(book => <option key={book.name}>{book.name}</option>)}
          </select>
        </label>
        <label>
          Chapter
          <select
            value={chapterNumber}
            disabled={!selectedBook}
            onChange={event => setChapterNumber(Number(event.target.value))}
          >
            {(selectedBook?.chapters ?? []).map(chapter => (
              <option key={chapter.number} value={chapter.number}>{chapter.number}</option>
            ))}
          </select>
        </label>
        <form
          className="kjv-search"
          onSubmit={event => {
            event.preventDefault();
            setSearchTerm(searchInput.trim());
          }}
        >
          <label htmlFor="kjv-search">Search scripture</label>
          <div>
            <input id="kjv-search" value={searchInput} onChange={event => setSearchInput(event.target.value)} minLength={3} placeholder="Search a word or phrase" />
            <button type="submit" disabled={!bible || searchInput.trim().length < 3}>Search</button>
          </div>
        </form>
      </div>
      {loadError ? (
        <p className="portal-inline-alert" role="alert">The Bible reader could not load its text. Refresh the page to try again.</p>
      ) : !bible ? (
        <p className="portal-empty-inline" role="status">Loading the Bible text…</p>
      ) : (
        <>
          {searchTerm && <section className="kjv-search-results" aria-live="polite">
            <div className="portal-card-heading"><span>SEARCH RESULTS</span><h2>“{searchTerm}”</h2><p>Showing up to 30 matching verses.</p></div>
            {searchResults.length ? searchResults.map(match => (
              <button type="button" key={`${match.book}-${match.chapter}-${match.verse}`} onClick={() => openMatch(match)}>
                <b>{match.book} {match.chapter}:{match.verse}</b><span>{match.text}</span>
              </button>
            )) : <p>No matching verse was found.</p>}
          </section>}
          <div className="kjv-chapter-heading">
            <div><span>HOLY BIBLE · KING JAMES VERSION</span><h2>{bookName} {chapterNumber}</h2></div>
            <nav aria-label="Chapter navigation">
              <button type="button" disabled={chapterNumber <= 1} onClick={() => setChapterNumber(value => value - 1)}>Previous</button>
              <button type="button" disabled={chapterNumber >= (selectedBook?.chapters.length ?? 1)} onClick={() => setChapterNumber(value => value + 1)}>Next</button>
            </nav>
          </div>
          <article className="kjv-verses">
            {selectedChapter && Object.entries(selectedChapter.verses).map(([number, text]) => (
              <p key={number}><sup>{number}</sup>{text}</p>
            ))}
          </article>
        </>
      )}
      <p className="kjv-attribution">King James Version. The supplied source edition includes the Apocrypha; this reader contains only the approved standard 66-book canon.</p>
    </section>
  );
}
