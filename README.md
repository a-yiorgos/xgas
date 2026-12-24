# xgas

An animated simulation of an ideal gas in a heated box, running in the browser.

This is a TypeScript port of `xgas`, a demo client from X11 Release 5 written by
Larry Medwin, with the Athena widget port by Dave Sternlicht. The original C
source is on the `X11R5` branch.

Gas molecules fly around a chamber made of two boxes joined by a hole. Each box
has its own temperature. When a molecule hits a wall, its temperature moves
towards that of the box, which changes its speed. Molecules do not collide with
each other. Heat one box and cool the other, and the molecules gather in the
cold one.

## Use

| Control | Action |
| --- | --- |
| Click or tap in the chamber | Add one molecule |
| Middle-click or Shift+click | Add as many molecules as still fit |
| Left and right scrollbars | Set the temperature of each box, 0 to 500 K. Drag, or use the arrow, Page Up/Down, Home and End keys |
| run / pause | Start and stop the simulation |
| step | Advance one timestep |
| help | Show the quick help and the original documentation |
| quit | Stop, remove the molecules, and reset the clock and temperatures |
| Bottom right corner of the chamber | Drag to resize. This removes the molecules |

## Settings

URL parameters replace the X resources and command-line options, for example
`index.html?autoStart&maxMolecules=200&delay=20`. Names ignore case. Values out
of range are clamped, and invalid ones are ignored.

| Parameter | Short | Default | Meaning |
| --- | --- | --- | --- |
| `timestepSize` | `ts` | 3 | Simulated microseconds per timestep |
| `delay` | `d` | 30 | Real milliseconds between timesteps |
| `randomBounce` | `rb` | 0.2 | Randomness of the bounce angle: 0 is elastic, 1 is fully random |
| `equilibrium` | `eq` | 0.5 | How far a molecule moves to the wall temperature at each bounce: 0 not at all, 1 immediately |
| `maxMolecules` | `mm` | 50 | Maximum number of molecules, up to 10000 |
| `autoStart` | `as` | off | Fill the chamber and run at once |
| `motion` | | `smooth` | `original` restores the 1991 drawing, see below |
| `width`, `height` | | 300 | Chamber size in pixels |
| `foreground` | `fg` | black | Any CSS colour. Write `#` as `%23` |
| `background` | `bg` | white | Any CSS colour |

With `motion=original`, positions are rounded to whole millimetres (3 pixels)
and change once per timestep. Molecules are drawn with XOR, so two in the same
place cancel out, and a freshly filled chamber can look empty until it runs.
`smooth` animates between timesteps. The physics is the same in both.

## Build and publish

Needs Node.js 22.18 or later.

```sh
npm install
npm run build    # writes dist/index.html
npm run dev      # http://localhost:8000, rebuilt on every page load
HOST=0.0.0.0 PORT=8081 npm run dev   # reachable from other machines
npm run check    # type check, tests and build
```

`dist/index.html` is the whole application: one file with no external requests.
Copy it to any static web host, or open it directly from disk. See
[INSTALL.md](INSTALL.md) for serving it with Python. `dist/` is
committed, so a checkout works without building.

## Differences from the original

The physics follows the C code, including whole-millimetre collision points and
new molecules always starting at the temperature of the left box. These things
were changed on purpose:

| Original | This version |
| --- | --- |
| Exits with "couldn't find a wall to hit", for example after some clicks on the edge of the chamber | Points the molecule back into its box |
| Same exit for a molecule flying exactly level through the hole from left to right | It passes through |
| Hangs if the timestep is longer than every flight between walls | At most 100 bounces per molecule per timestep |
| At 0 K molecules cannot move or ever warm up | Speed is never below that of 1 K. The temperature itself still reaches 0 |
| Scrollbars start at the 200 K position while showing 300 K | They start at 300 K |
| All numbers are 32-bit floats | 64-bit |
| Pixels per millimetre come from the display | Always 3, the value for a 96 dpi display |
| Quit ends the program | Quit resets, because a page cannot close its own tab |
| Help opens empty | Help opens with the quick help |
| Help also shows the man page | Left out as redundant. It is on the `X11R5` branch |

`autoStart` appears in the later man page but not in the source on the `X11R5`
branch, so filling the chamber is this port's interpretation of "good for canned
demos".

## Licence

The original MIT X Consortium terms, see [LICENSE](LICENSE).
