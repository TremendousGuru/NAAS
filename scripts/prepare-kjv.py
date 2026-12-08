#!/usr/bin/env python3
"""Extract the standard 66-book KJV canon from the supplied source PDF."""

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "kjv.pdf"
OUTPUT = ROOT / "public" / "data" / "kjv.json"
BOOKS = [
    ("Genesis", 50), ("Exodus", 40), ("Leviticus", 27), ("Numbers", 36),
    ("Deuteronomy", 34), ("Joshua", 24), ("Judges", 21), ("Ruth", 4),
    ("1 Samuel", 31), ("2 Samuel", 24), ("1 Kings", 22), ("2 Kings", 25),
    ("1 Chronicles", 29), ("2 Chronicles", 36), ("Ezra", 10), ("Nehemiah", 13),
    ("Esther", 10), ("Job", 42), ("Psalms", 150), ("Proverbs", 31),
    ("Ecclesiastes", 12), ("Song of Solomon", 8), ("Isaiah", 66),
    ("Jeremiah", 52), ("Lamentations", 5), ("Ezekiel", 48), ("Daniel", 12),
    ("Hosea", 14), ("Joel", 3), ("Amos", 9), ("Obadiah", 1), ("Jonah", 4),
    ("Micah", 7), ("Nahum", 3), ("Habakkuk", 3), ("Zephaniah", 3),
    ("Haggai", 2), ("Zechariah", 14), ("Malachi", 4), ("Matthew", 28),
    ("Mark", 16), ("Luke", 24), ("John", 21), ("Acts", 28), ("Romans", 16),
    ("1 Corinthians", 16), ("2 Corinthians", 13), ("Galatians", 6),
    ("Ephesians", 6), ("Philippians", 4), ("Colossians", 4),
    ("1 Thessalonians", 5), ("2 Thessalonians", 3), ("1 Timothy", 6),
    ("2 Timothy", 4), ("Titus", 3), ("Philemon", 1), ("Hebrews", 13),
    ("James", 5), ("1 Peter", 5), ("2 Peter", 3), ("1 John", 5),
    ("2 John", 1), ("3 John", 1), ("Jude", 1), ("Revelation", 22),
]
CHAPTER_COUNTS = dict(BOOKS)
ALIASES = {"Psalm": "Psalms"}
BOOK_PATTERN = re.compile(r"^\s*(.*?)\s+(\d{1,3})\s*$")
CHAPTER_PATTERN = re.compile(r"^\s*Chapter(?:\s+.*?)?\s+(\d{1,3})\s*$")
VERSE_PATTERN = re.compile(r"^\s*(\d{1,3})\s*$")


def canonical_book(page_lines: list[str], heading_index: int, chapter: int) -> str | None:
    for line in page_lines[max(0, heading_index - 12):heading_index]:
        match = BOOK_PATTERN.fullmatch(line)
        if not match or int(match.group(2)) != chapter:
            continue
        book = ALIASES.get(match.group(1).strip(), match.group(1).strip())
        if book in CHAPTER_COUNTS:
            return book

    # Song of Solomon uses a repeated book/chapter heading instead of
    # the standard "Chapter N" heading in this source PDF.
    for line in page_lines[max(0, heading_index - 12):heading_index]:
        match = BOOK_PATTERN.fullmatch(line)
        if match and match.group(1).strip() == "Song of Solomon" and int(match.group(2)) == chapter:
            return "Song of Solomon"
    return None


def extract() -> dict:
    text = subprocess.check_output(
        ["pdftotext", "-layout", str(SOURCE), "-"],
        text=True,
        encoding="utf-8",
    )
    pages = text.split("\f")
    chapter_records: list[dict] = []
    active: dict | None = None
    seen: set[tuple[str, int]] = set()

    def finish_chapter() -> None:
        if active is None:
            return
        verses = active["verses"]
        normalized = {
            str(number): re.sub(r"\s+", " ", " ".join(lines)).strip()
            for number, lines in verses.items()
        }
        chapter_records.append({
            "book": active["book"],
            "number": active["number"],
            "verses": normalized,
        })

    for page in pages:
        lines = page.splitlines()
        nonempty = [i for i, line in enumerate(lines) if line.strip()]
        footer_index = nonempty[-1] if nonempty and re.fullmatch(r"\d+", lines[nonempty[-1]].strip()) else -1
        chapter_starts = {}
        for index, line in enumerate(lines):
            marker = CHAPTER_PATTERN.fullmatch(line)
            if marker:
                number = int(marker.group(1))
                book = canonical_book(lines, index, number)
                if book:
                    chapter_starts[index] = (book, number)
            elif "Song of Solomon" in line:
                marker = BOOK_PATTERN.fullmatch(line)
                if marker and marker.group(1).strip() == "Song of Solomon":
                    number = int(marker.group(2))
                    if number <= CHAPTER_COUNTS["Song of Solomon"]:
                        occurrences = sum(
                            1 for candidate in lines
                            if (match := BOOK_PATTERN.fullmatch(candidate))
                            and match.group(1).strip() == "Song of Solomon"
                            and int(match.group(2)) == number
                        )
                        if occurrences > 1:
                            chapter_starts[index] = ("Song of Solomon", number)

        for index, line in enumerate(lines):
            marker = CHAPTER_PATTERN.fullmatch(line)
            if (
                marker
                and index not in chapter_starts
                and active is not None
                and active["number"] == CHAPTER_COUNTS[active["book"]]
            ):
                finish_chapter()
                active = None
            if index in chapter_starts:
                book, number = chapter_starts[index]
                key = (book, number)
                if key in seen:
                    continue
                finish_chapter()
                seen.add(key)
                active = {"book": book, "number": number, "verses": {}}
                continue
            if active is None or index == footer_index:
                continue
            verse_marker = VERSE_PATTERN.fullmatch(line)
            if verse_marker:
                verse = int(verse_marker.group(1))
                if verse <= 176:
                    active["verses"].setdefault(verse, [])
                continue
            if BOOK_PATTERN.fullmatch(line) or CHAPTER_PATTERN.fullmatch(line):
                continue
            content = line.strip()
            if not content:
                continue
            if not active["verses"]:
                active["verses"][1] = [content]
            else:
                active["verses"][max(active["verses"])].append(content)

    finish_chapter()
    expected_chapters = sum(count for _, count in BOOKS)
    if len(seen) != expected_chapters:
        raise ValueError(f"Expected {expected_chapters} canonical chapters, found {len(seen)}")

    by_book = {name: [] for name, _ in BOOKS}
    for record in chapter_records:
        by_book[record["book"]].append({
            "number": record["number"],
            "verses": record["verses"],
        })

    total_verses = 0
    output_books = []
    for name, expected_count in BOOKS:
        chapters = sorted(by_book[name], key=lambda chapter: chapter["number"])
        if [chapter["number"] for chapter in chapters] != list(range(1, expected_count + 1)):
            raise ValueError(f"Chapter sequence is incomplete for {name}")
        for chapter in chapters:
            numbers = sorted(int(number) for number in chapter["verses"])
            if not numbers or numbers != list(range(1, max(numbers) + 1)):
                raise ValueError(f"Verse sequence is incomplete for {name} {chapter['number']}: {numbers[:5]}")
            total_verses += len(numbers)
        output_books.append({"name": name, "chapters": chapters})

    if total_verses != 31102:
        raise ValueError(f"Expected 31,102 verses in the 66-book KJV canon, found {total_verses}")

    return {
        "translation": "King James Version",
        "canon": "Protestant 66-book canon",
        "source": "Supplied KJV PDF (CCEL edition)",
        "verseCount": total_verses,
        "books": output_books,
    }


if __name__ == "__main__":
    data = extract()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Wrote {len(data['books'])} books and {data['verseCount']} verses to {OUTPUT.relative_to(ROOT)}")
