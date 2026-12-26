---
name: "Robotics: VoltCraft"
description: "One drafting table you can build on, drawn in ink, seen from every side and driven by a real simulation"
colors:
  paper: "#f3efe6"
  rail: "#eae4d7"
  sheet: "#faf7f0"
  well: "#e4ddcd"
  ink: "#1b2430"
  ink-soft: "#4a5361"
  rule: "#c4bcab"
  rule-strong: "#8d8777"
  action: "#1f4fa3"
  action-tint: "#dde4ee"
  live: "#a8480a"
  bad: "#a92119"
  ok: "#2b6539"
  night-paper: "#0d131a"
  night-rail: "#111a23"
  night-sheet: "#15202b"
  night-ink: "#efeae0"
  night-action: "#8cc6e6"
  night-live: "#ffc94a"
typography:
  heading:
    fontFamily: "Recursive, ui-sans-serif, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.01em"
    fontVariation: "'CASL' var(--casl)"
  body:
    fontFamily: "Recursive, ui-sans-serif, sans-serif"
    fontSize: "1rem"
    fontWeight: 450
    lineHeight: 1.55
    fontVariation: "'CASL' var(--casl)"
  label:
    fontFamily: "Recursive, ui-sans-serif, sans-serif"
    fontSize: "0.9063rem"
    fontWeight: 600
  small:
    fontFamily: "Recursive, ui-sans-serif, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
  code:
    fontFamily: "Recursive Mono, ui-monospace, monospace"
    fontSize: "0.9063rem"
spacing:
  s1: "4px"
  s2: "8px"
  s3: "12px"
  s4: "16px"
  s5: "24px"
  s6: "36px"
  s7: "56px"
components:
  button:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    height: "40px"
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.paper}"
---

## Overview

The table, the instrument and the lesson are one drawing. Visitors land on an empty table in 3D and build on it. The default look is ink on paper; a second one, Realistis (Realistic), shows the same models with light and shadow. In the ink look a slider, Kasarnya garis (Line wobble), moves the line work and the lettering together, from a clean CAD plot at 0 to a pen sketch at 100. It sets `--k` for strokes and corners and `--casl` for the casual axis of the type.

Two worlds share every rule: drafting paper by day and a midnight blueprint by night. All colours live in `src/app/globals.css`; the materials of the models (steel, gold, solder mask) come from `src/lib/render/palette.ts`, and `src/lib/solid/paints.ts` hands them to the 3D engine.

## Colors

- Blue ink (`action`) marks what can be pressed or is selected. On each screen exactly one bench action is filled, and it is always the next sensible step.
- Amber (`live`) means energised: a powered board, a running sketch, current in a wire. It is used for nothing else.
- Red (`bad`) is a fault or a value past its limit, always with an icon and words beside it.
- `paper`, `rail`, `sheet` and `well` are four depths of the same paper. They replace shadows as the way to separate areas.

## Typography

One family, Recursive, in a sans and a mono cut. Hierarchy comes from weight and size, never from a second family. Labels, captions and table heads are sentence case and untracked. Only status readouts (MERAKIT, READY) are capitals, because they are instrument readouts. Numbers use tabular figures and stay on one line with their unit.

## Layout

- The header is the same on every device: the logo and the name, the club seal, then Bench, Guide, FAQ and the Menu button. On a phone those four move to a row at the bottom, and the bench has its own row there. Everything for the curious waits in the menu: the daily quiz, comparing parts, the reference, the controls, the club and the developer.
- The menu opens on the pages, with the language flags and the dark switch on top. Settings are a second page of the same drawer.
- Desktop from 1280 px: list of modes, shelf of parts, table with the actions beside it, control strip, then two decks side by side. This version is settled, so leave it as it is.
- Tablet from 768 px: the table takes the full width, and the shelf slides up over it.
- Phone from 320 px, and any phone lying on its side: the table is the screen. The top bar holds the logo, the name and the club seal, nothing else. A bottom row of five buttons does the work, with the next step filled in the middle. Everything else lives in sheets that slide up and in the menu.
- On a phone whatever floats over the table makes room for it: the picture moves into the free part when an instrument opens or when layers get their names.
- Actions are grouped as Rakit, Jalankan and Periksa. Parts are grouped by what they are for, never by a syllabus.

## Elevation & Depth

The page is flat. Depth belongs to the models, where strokes carry form, hatching carries tone and colour is a wash inside the lines. `--lift` is reserved for things that float over the page: dialogs, sheets, toasts, the bubble of Albatany and the note from the developer.

## Motion

- Motion explains where a thing came from: a page rises a little, a drawer comes from its own edge, a picked part grows out of the shelf. Nothing moves only to be looked at.
- Only `transform` and `opacity` are animated. Things that appear while scrolling move but never fade, so the text can be read at any moment.
- `--ease` is the one curve. A page change takes about a third of a second and the header stays still during it.
- `html[data-spare]` is set on slow devices and by the Light setting. It switches off scroll motion and the paper grain, and turns a page change into a plain fade.

## Picture quality

`src/lib/solid/quality.ts` holds four tiers. The gauge only looks while the whole table is turning, goes down when a picture takes longer than 26 ms, and goes back up when drawing less did not help. Sharpness goes first, then shadows and hatching, then the finest lines. Parts, wires and readings are never left out.

## Shapes

Corners use `--edge`, eight uneven radii that grow with the wobble slider, so controls look cut by hand at 100 and square at 0. Borders are 1.4 to 2 px of ink.

## Components

- `.btn` with `.primary` for the next step, `.quiet` for a way out and `.square` for an icon with a label for screen readers.
- `.seg` for a choice of a few, `.switch` for on and off, `Range` for a value, `Amount` for a value people type with units such as `4k7`.
- `Dock` is the bottom row of a phone, `Sheet` a panel that slides up, `Menu` the drawer. All three close with Escape and give the focus back.
- `Albatany` is the owl in the corner of the table. It guesses what is being built, says one thing at a time, offers at most one button and can be switched off. It stays small and never covers a control.
- `Slide` wraps every row that runs past its edge. Its arrow buttons only show while something is hidden on their side.
- `Shelf` is the list of parts with its search. The table and the picker on the compare page share it.
- `Join`, `Place` and `Code` are the hands-on questions of the quiz. Each can be answered by dragging, by tapping and by keyboard, and Albatany only speaks up when the hint button is pressed.
- `Scale` puts the parts being compared on one table at the same scale.
- `Thumb` shows a part from the picture sheet in `src/assets/parts`, rendered by the 3D engine itself.
- `Readings` lists numbers with their state. `Demo` plays a guide animation: one hand does exactly what the reader will do, and it stops when it leaves the screen.
- `Notes` shows the scorched character with a joke first and the repair under it.

## Do's and Don'ts

- Do use child selectors for text (`.card > span`). `<T>` keeps both languages in the page as two `span`s and CSS shows one, so a bare `.card span` also hits the words inside a title.
- Do write every text in both languages with `L('…', '…')`. `tests/copy.test.ts` holds the rules: no dashes or middle dots as separators, no full stop on a single sentence outside prose, and no syllabus words such as Materi.
- Do draw new parts with the functions in `src/lib/render`, so the table, the lab sheet and the pictures stay identical.
- Do give every animation a finished picture for people who ask for reduced motion, and every drag a tap and a key.
- Do keep the first script of a page small. The catalogue, the 3D engine and the quiz tables load when they are needed.
- Do write for somebody who has never held a resistor. The plain line comes first, the technical one second.
- Don't add anything to the top bar of a phone, or a fifth thing to the header.
- Don't use amber for decoration, and don't fill a second button beside the next step.
- Don't show a number the simulator did not work out or a datasheet does not state.
