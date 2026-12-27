# Quillfeather’s Library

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

**Suggestion box:** it needs the same Redis database to keep what people write. Until there's one, it offers to post the
suggestion on this repository's Issues page instead. To read the box, put your `REDIS_URL` in front of
`npm run suggestions`. On your own computer it's kept in `data/suggestions.jsonl` and the same command reads it.

**Books from readers:** anyone can press **Give the library a book** in the catalogue and hand in an EPUB or a text file.
It waits, out of sight, until you let it in. On Vercel this needs the Redis database, and an `OWNER_KEY` environment
variable (a long password you make up, at least 8 characters). Then open `/keeper.html` on your site, type the key, and
read, add or turn down what's waiting. On your own computer, `npm run review` prints a link that's already unlocked. You
decide what's published, so only let in books you're satisfied are free to share.

Vercel closes long connections after a few minutes. The page moves to a new one before that happens, so nobody notices.

## What's where

| | |
| --- | --- |
| `src/` | the page: the hall, the books, the librarian, people, voice |
| `public/` | the page's HTML and CSS, the sounds, and `shelves/`, the list of every book in every case |
| `api/` | the two doors Vercel opens: questions, and the live hall |
| `lib/` | what's behind them: search, book pages, who's here |
| `stock/` | the search catalogue |
| `public/keeper.html` | the page where you approve books readers have given |
| `tools/` | build, checks, and `stock.mjs`, which refills the shelves from a newer catalogue |

Add `?trailer` to the address to start on the trailer. `node tools/film.mjs out.mp4` films it (needs Chrome and ffmpeg).

`npm test` checks a running library. `node tools/load.mjs` times how long the doors take to open. `node tools/pair.js` checks two copies sharing a Redis.

To refill the shelves, save Project Gutenberg's
[`pg_catalog.csv`](https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv) in `data/` and run `npm run stock`.

## Whose sounds

All real recordings, public domain or CC0, from [Wikimedia Commons](https://commons.wikimedia.org): Bach's Goldberg Aria
(Musopen version, CC0) in the hall, Grieg's *In the Hall of the Mountain King* (Musopen Symphony Orchestra) in the
trailer, "Rain against the window" by cori, and "Turning a page" by planish. They've been trimmed, levelled and looped.

## Whose books

The books come from [Project Gutenberg](https://www.gutenberg.org) and are free to read in the United States. Elsewhere,
check your own country's copyright rules. Books held elsewhere are found through [Open Library](https://openlibrary.org)
and the [Internet Archive](https://archive.org).

Voices go straight between browsers, so people talking near each other could find out each other's internet address.
