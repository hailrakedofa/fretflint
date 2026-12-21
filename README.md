# Fretflint

An offline guitar capo planner that compares chord shapes, preserves the sounding key, and prints a playable chord sheet with fretting diagrams.

A singer hands you a chart in A♭. You want to keep their key but play fewer closed grips. Load the chart into Fretflint and compare every capo position at once. In the included example, **capo 1 turns A♭ · E♭ · Fm · D♭ into G · D · Em · C**: all eight chord cues use open voicings, and not one sounding pitch changes.

![The running Fretflint workbench recommends capo 1 for four open guitar shapes, displays their fret diagrams and rewrites the original song below.](docs/workbench.webp)

## Quick start

1. Open [**fretflint.html**](fretflint.html) in this repository, choose **Download raw file**, then double-click the downloaded HTML. No install, account, local server, or internet connection is needed. GitHub's file viewer displays source, not the application.
2. Try the loaded song. Choose **0** in **Compare positions** to see the original grips; choose **1** to return to G, D, Em and C. You can also move between positions using the left/right arrow keys.
3. Select **Edit song**. Paste your *sounding* chords inside square brackets, or open a local chart. Example: `[Ab]Keys in the bowl, [Eb]boots by the door,`.
4. Choose **Download play sheet** for UTF-8 text, or **Print / PDF** for the clean chart and diagrams. **Save editable session** in the editor saves the source and all settings for later; edits are otherwise tab-local.

**Try the files:** [original concert chart](examples/low-winter-sun.txt) · [generated play sheet](examples/low-winter-sun-play-sheet.txt) · [one-page PDF](examples/low-winter-sun.pdf) · [phone view](docs/pocket.webp). The sample lyrics are original to this project.

## One chart, two sets of names

The rack says **what to play** in large type and **what it sounds like** underneath. Diagrams use standard six-string tuning, from low E on the left to high e on the right. Fret numbers and open-string circles are relative to the capo.

| Original sounding chord | With capo 1, play | Still sounds |
| --- | --- | --- |
| A♭ | G | A♭ |
| E♭ | D | E♭ |
| Fm | Em | Fm |
| D♭ | C | D♭ |

Changing capo position never changes the intended key. To take a song up or down for a singer, adjust **Sounding shift** independently (−12 to +12 semitones). A slash bass moves by the same interval as its root. For example, with D♭/G♭ in the source, a +2 sounding shift and capo 3 produce the **C/F shape**, sounding E♭/A♭. The chord label remains correct even when the library has no fingering for the inversion.

## What makes a position easier?

For every permitted fret (zero through your limit, up to 11), each chord cue contributes:

| Voicing available for this shape | Points |
| --- | ---: |
| Open-string grip | 0 |
| Movable power-chord grip | 1 |
| Closed grip | 2 |
| No mapped diagram | 4 |

The lowest sum wins; a tie goes to the lower fret. A repeated symbol counts every time it occurs. The bars show the count of **open cues**, not the complete weighted score. You can always choose a different fret. This is a practical heuristic, not a claim about what your hands find easy: an open chord can still require a stretch, and many chords have alternate fingerings.

## Chart format and boundaries

- Use UTF-8 plain text: `[C]`, `[Fm7]`, `[D/F#]`, Unicode flats/sharps, plain lyrics and standard headings such as `[Verse 1]` and `[Chorus]`. `[N.C.]` is a rest. This is **not** a full ChordPro renderer: directives, tab, Nashville numbers and chords lined up above lyrics are not interpreted.
- Major, minor, dominant/major/minor sevenths, power chords and selected extensions, alterations and slash chords transpose by pitch class. You choose flat or sharp spellings, not a theoretical key-aware enharmonic analysis.
- The library has **87** mapped chord shapes, including seven slash voicings, plus root-over-root aliases. Diagrams mark frets and muted/open strings, not finger numbers. Some valid chords transpose without a diagram; the sheet says so rather than inventing one.
- Unrecognized bracket entries or mismatched brackets produce line-specific warnings and prevent play-sheet export. Lyrics and unknown notation remain visible in the editor. Input limits: 30,000 characters, 400 lines, 1,200 bracket entries and 200,000 bytes per file.
- Saved session JSON preserves the **concert** chart, intentional sounding shift, selected fret or automatic mode, fret limit and spelling. Exported play sheets are for rehearsal, not concert input: Fretflint refuses its own play-sheet header on reimport so a capo is not applied twice.
- Files are read and generated in your browser. There are no accounts, requests, telemetry, external fonts, runtime packages or persistent browser storage.

## Development

Node.js 18+ is sufficient for building and unit tests; there are zero npm dependencies.

```sh
node build.cjs
npm test
```

The static HTML is reproducibly built from the four files in `src/`. The optional [offline browser suite](tests/browser.py) needs Playwright with Chromium, Pillow and PyMuPDF; axe-core is optional. See [verification and limitations](docs/verification.md).
