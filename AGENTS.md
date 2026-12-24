# Notes for agents

Browser port of the X11R5 `xgas` client: TypeScript, no runtime dependencies,
built into one static HTML file. `INSTALL.md` covers building and serving it.
`README.md` is the user documentation and
lists every deliberate difference from the original.

## Branches

- `main`: this port.
- `X11R5`: the original C source, for reference only. Do not change or merge it;
  the branches share no history. Read it with `git show X11R5:dynamics.c`.

## Commands

- `npm run check`: type check, tests and build. Run it before every commit.
  `dist/index.html` is committed: include the rebuilt file with source changes.
- `npm run dev`: local server that rebuilds on every page load.
- `node --test test/sim.test.ts`: one test file. Node runs TypeScript directly.

## Layout

| File | Contents | Original |
| --- | --- | --- |
| `src/sim.ts` | All physics. No DOM; the random source can be injected | `chamber.c`, `dynamics.c`, `molecule.c`, `util.c` |
| `src/render.ts` | Canvas drawing, both motion modes | `labExpose()`, `oneTimestep()` |
| `src/main.ts` | Page wiring and the run loop | `main.c`, `timestep.c` |
| `src/scrollbar.ts` | Temperature control | Xaw Scrollbar, `changeTemp()` |
| `src/params.ts` | URL parameters | X resources, `XGas.ad` |
| `src/help.ts`, `src/help/*.txt` | Help popup and its texts | `help.c`, `quick.c`, `doc.c` |
| `src/icon.ts` | Favicon | `xgas.icon` |
| `src/index.html`, `src/style.css` | Page template and Athena look | |
| `build.mjs` | Bundles with esbuild and inlines everything | `Imakefile` |

## Things to know

- Units in `sim.ts` are mm, microseconds and Kelvin; y points down. Pixels
  appear only in `resize()`, `addMolecule()` and `render.ts`, through `SCALE`.
- `Math.trunc()` in `sim.ts` reproduces C's float-to-int assignment. The integer
  collision points keep long runs stable. Do not round differently or remove it.
- The wall tests depend on each other: the hole test excludes its end points and
  the wall tests include them, so exactly one matches.
- The simulation always advances in whole timesteps. Smooth motion only replays
  `Molecule.path`, so drawing never affects the physics.
- Imports need the `.ts` extension, and only erasable TypeScript syntax is
  allowed (no `enum`, no parameter properties), because Node runs the tests
  without compiling them.
- `.txt` imports work only through esbuild, so tests cannot import `help.ts`.
- The built page must work from `file://` and from any path: no external
  requests and no separate assets.
- `src/help/doc.txt` is the original text with page breaks removed. The man page
  is left out on purpose. Put new documentation in `README.md`, and new controls
  also in `quick.txt`.
- Record any new deviation from the original in the README table.

## Conventions

- No AI attribution in commits or pull requests.
- Keep `LICENSE` intact. The build copies it into the page, because the licence
  requires the notice in all copies.

## Status

Feature complete against the X11R5 source. There are no automated browser
tests: check UI changes by hand or with a headless browser. Ideas, none started:

- Keep the molecules when the chamber is resized (listed under BUGS in the
  original man page).
- Different kinds of molecules (`#ifdef ENHANCEMENT` in the original `xgas.h`).
- Automatic publishing to a static host. No remote is configured yet.
