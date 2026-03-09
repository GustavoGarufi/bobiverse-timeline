# Bobiverse Timeline

A spoiler-safe, interactive timeline for **We Are Legion (We Are Bob)** and the rest of the Bobiverse series (Dennis E. Taylor). Choose how far you've read (by chapter or by Bob / year / star system), and the page shows only events up to that point.

**This timeline currently includes only Book 1.** Books 2–5 will be added later without spoilers.

## Try it

- **GitHub Pages:** After pushing to GitHub, enable Pages (Settings → Pages → Source: main branch, root or `/docs`) and open the site URL.
- **Local:** Open `index.html` in a browser, or serve the folder locally (e.g. `npx serve .` or XAMPP) so `data/events.json` loads correctly.

## How to use

1. **Show timeline for** – Pick one book (1–5) or "All books". Only books that have data will show events; others show "No events added yet for this book."
2. **Where are you?** – Optionally narrow the chapter list by **Bob**, **Year**, or **Star system**, then choose **Show events up to chapter**. The timeline and event list update to only include events up to that chapter (by narrative order).

## Data source

Event data is sourced from (or can be imported from) the **[Bobiverse Timeline Enhanced](https://docs.google.com/spreadsheets/d/14y-p8LIa2CK87mbTefCNQwRNgrNNUlB0/edit?gid=1783599125)** Google Sheet. Filter by the "Book" column to avoid spoilers when copying rows into `data/events.json`. In the sheet, a **star in the Bob column** (e.g. `*Milo*`) indicates a death event; when importing, set `death: true` and store the name without the star in `bob`.

### Reimport from Google Sheet

To replace `data/events.json` with all events from the sheet (~300 events across all books):

1. Open the [Bobiverse Timeline Enhanced](https://docs.google.com/spreadsheets/d/14y-p8LIa2CK87mbTefCNQwRNgrNNUlB0/edit?gid=1783599125) sheet, then **File → Download → Comma-separated values (.csv)**.
2. Save the CSV (e.g. as `sheet-export.csv`) in the project root, or note its path.
3. Run: `node scripts/sheet-to-json.js sheet-export.csv` (or pass your CSV path as the first argument). Default path if omitted is `./sheet-export.csv`.
4. The script overwrites `data/events.json` with all events. Use the app’s **Show timeline for** and **Show events up to chapter** to avoid spoilers (e.g. choose Book 1 and a chapter you’ve read).

## Adding events

Events are stored in **`data/events.json`**.

- **Schema:** Each event has: `id`, `book`, `chapter`, `bookOrder`, `timeOrder`, `year`, `month`, `bob`, `replicants` (array), `system`, `planet`, `city`, `description`. Optional: `death` (boolean) — set to `true` when the event is a replicant death (sheet marks these with a star in the Bob cell).
- **Book 1 only (no spoilers):** Add or edit events under the `events` array. Use `book: 1` and set `bookOrder` to narrative order and `timeOrder` to in-universe chronological order. Use the sheet's Chapter values as-is so ordering matches the source.
- **Later books:** When you've read more, filter the sheet by "Book" and copy only those rows into `events.json`.

## Tech

- Static HTML/CSS/JS; no build step.
- Timeline: vanilla JS + SVG (time axis, one lane per Bob, event dots, polylines, tooltips).

## License

Fan project; book series and world are © Dennis E. Taylor.
