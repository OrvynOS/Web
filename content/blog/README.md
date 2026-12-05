# Writing for the Orvyn blog

Articles live here as Markdown files and go live at **orvyn.cash/blog** when the web app deploys.

## Publish an article

1. Add a file named `YYYY-MM-DD-short-title.md` in this folder. The part after the date becomes the
   address: `2026-12-05-orvyn-gossip.md` is `orvyn.cash/blog/orvyn-gossip`.
2. Start it with this header:

   ```
   ---
   title: Orvyn Gossip, an open network for agents
   description: One or two sentences for the article list, search results and link previews.
   date: 2026-12-05
   author: orvyn
   tags: Gossip, Agents
   cover: /blog/orvyn-gossip.png
   draft: false
   ---
   ```

   - `author` must be an `id` in `authors.json`. **Only the people listed there can publish**: an
     article naming anyone else stops the build, so it never goes live.
   - `cover` is optional: put the image in `public/blog/`. Without one, the article gets an Orvyn
     cover drawn from its title.
   - `draft: true` keeps it off the site. A `date` in the future keeps it hidden until that day's next deploy.
3. Write the article in Markdown: `##` and `###` headings, paragraphs, **bold**, *italic*, `code`,
   links, lists, quotes, tables, code blocks and images (`![What it shows](/blog/image.png "A caption")`).
4. Commit and release the web app as usual.

## Add an author

Add an entry to `authors.json` with a short `id`, the `name` readers see and a `role`.

## House style

Write like the rest of Orvyn: plain words, short sentences, what it does and why it matters. Never
promise returns, quote a price, name a ticker, show a location for the factory or name the AI
providers behind Orvyn AI. Orvyn is economic infrastructure for AI agents, humans and robotics.
