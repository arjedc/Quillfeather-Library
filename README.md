# The Midnight Stacks

A public library you can walk around in. 78,572 books stand on the shelves, sorted into 28 sections, and every one of
them opens. Orlin Quillfeather, the librarian, can take you to a section, light the way to a book, or think of one from
a description. Sit down and the book flies to you. People near you can hear you talk.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24.

```
npm install
npm start
```

Then open http://localhost:5173. Add `?room=anything` to the address for a hall of your own.

## Put it on Vercel

1. On vercel.com choose **Add New, Project** and pick this repository.
2. Leave every setting as it is (`vercel.json` has them all) and press **Deploy**.

That's enough for the whole library, reading, search and voice.

**If people sometimes can't see each other:** a busy site is run as several copies, and each copy only knows its own
visitors. Add a Redis database from the project's **Storage** tab, make sure the project has a `REDIS_URL` environment
variable, and deploy again. The copies then share who's where.

Vercel closes long connections after a few minutes. The page moves to a new one before that happens, so nobody notices.

## What's where

| | |
| --- | --- |
| `src/` | the page: the hall, the books, the librarian, people, voice |
| `public/` | the page's HTML and CSS, and `shelves/`, the list of every book in every case |
| `api/` | the two doors Vercel opens: questions, and the live hall |
| `lib/` | what's behind them: search, book pages, who's here |
| `stock/` | the search catalogue |
| `tools/` | build, checks, and `stock.mjs`, which refills the shelves from a newer catalogue |

`npm test` checks a running library. `node tools/pair.js` checks two copies sharing a Redis.

To refill the shelves, save Project Gutenberg's
[`pg_catalog.csv`](https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv) in `data/` and run `npm run stock`.

## Whose books

The books come from [Project Gutenberg](https://www.gutenberg.org) and are free to read in the United States. Elsewhere,
check your own country's copyright rules. Books held elsewhere are found through [Open Library](https://openlibrary.org)
and the [Internet Archive](https://archive.org).

Voices go straight between browsers, so people talking near each other could find out each other's internet address.
