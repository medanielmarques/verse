# Verse

**Turn lyrics into cards.** Find a song, tap the lines you love and download a card that's ready to post.

## What it does

1. **Search** as you type, powered by the [lrclib.net](https://lrclib.net) lyrics API. Duplicates and songs without lyrics are filtered out.
2. **Pick lines** with a live preview next to the lyrics. Shift-click selects a range and tapping a section name like "Chorus" grabs the whole section. Tap a line on the card to highlight it.
3. **Style it** with five looks (Paper, Ink, Album, Tint and Poster). Album and Tint use the song's cover art, with a choice of blur and colors.
4. **Export** a 1080px PNG in Square (1:1), Post (4:5) or Story (9:16). Copy it, share it from your phone or copy a link to the card. Long quotes can be split into a carousel of up to three images.

Songs you open are remembered in your browser only, so you can get back to them from the home page.

## Tech stack

- **Framework:** [TanStack Start](https://tanstack.com/start) (React 19, Vite)
- **Routing:** TanStack Router
- **Data:** TanStack Query
- **Styling:** Tailwind CSS v4
- **Image export:** html-to-image with self-hosted fonts (Fontsource)
- **Package manager:** [bun](https://bun.sh)

## Getting started

```bash
# Install dependencies
bun install

# Start dev server (http://localhost:3400)
bun run dev

# Build for production
bun run build

# Preview production build
bun run preview
```

## Scripts

| Command | Description |
|---------|-------------|
| `bun run dev` | Start dev server on port 3400 |
| `bun run build` | Production build |
| `bun run preview` | Preview production build on port 3401 |
| `bun run test` | Run tests |
| `bun run check` | Lint and format with Biome |

## Project structure

```
src/
├── components/     # SongSearch, LyricsPicker, Card, CardEditor, Header
├── integrations/   # TanStack Query setup
├── lib/            # Lyrics parsing, card styles, export, API clients
├── routes/         # TanStack Router file-based routes
└── styles.css      # Tailwind entry
```

## License

MIT — do whatever you want with it. See [LICENSE](LICENSE) for details.
