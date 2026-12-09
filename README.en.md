<div align="center">
<img src="icons/icon-512.png" width="112" alt="">
<h1>Datum Degrees of Freedom Viewer (datum-dof)</h1>
<p><b>A web tool for learning step by step, in 3D, how datums constrain the 6 degrees of freedom of a part.</b><br>Besides the three-plane datum system (3-2-1), datum targets (how a part tips over or rocks when supported at points), cylinder axes, holes, the effect of datum order and over-constraint, it shows how the tolerance zones of position of a hole, profile of a surface and profile of a line are set by the datums they reference.</p>
<p><a href="https://kotaooka.github.io/datum-dof/en/"><b>Open the web app</b></a> · <a href="https://kotaooka.github.io/qc-workbench/en/">QC Workbench</a> · <a href="#features">Features</a> · <a href="#verification">Verification</a> · <a href="README.md" lang="ja">日本語</a></p>
<p><a href="https://github.com/kotaooka/datum-dof/actions/workflows/test.yml"><img src="https://img.shields.io/github/actions/workflow/status/kotaooka/datum-dof/test.yml?branch=main&style=flat&label=test&color=1d5c96" alt="test"></a> <img src="https://img.shields.io/badge/PWA-offline-1d5c96?style=flat" alt="PWA offline"> <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-1d5c96?style=flat" alt="MIT License"></a></p>
<img src="docs/screenshots/en-abc.png" alt="Three-plane datum system: the part placed against secondary datum B, with the 6 degrees of freedom table">
</div>

- No installation needed: open it in your browser.
- **Your data and files never leave this device.** All calculations for the view run in your browser.
- The fonts (BIZ UDPGothic, IBM Plex Mono) are loaded from Google Fonts, so opening the page connects to Google's servers.
- Once opened, it **works offline**. You can also add it to your phone or PC as an app.

<p>
<img src="docs/screenshots/en-order.png" width="49%" alt="Changing the order: placed in the order B | A | C, the corner of the top face is 43.4 mm high">
<img src="docs/screenshots/en-position.png" width="49%" alt="Position of a hole: the cylindrical tolerance zone set by datums A, B and C, and a hole axis that leaves it">
</p>
<p>
<img src="docs/screenshots/en-target.png" width="49%" alt="Datum targets: with the three points bunched together, the center of gravity is outside the triangle and the part tilts until a corner hits the surface plate">
<img src="docs/screenshots/en-profile.png" width="49%" alt="Profile of a surface: with only A referenced, the tolerance zone is free in sideways location and orientation">
</p>
<p>
<img src="docs/screenshots/en-overconstraint.png" width="49%" alt="Over-constraint: with two round pins, a plate whose hole spacing is slightly long hits pin C and cannot go down">
<img src="docs/screenshots/en-line-profile.png" width="49%" alt="Profile of a line: referencing A, B and C lines up the bands of each section, and the outline above the step leaves its band">
</p>
<p>
<img src="docs/screenshots/en-mobile.png" width="24%" alt="Phone screen (dark)">
</p>

## Features

### What you can learn

Pick a chapter tab and press Next to go through the steps. At each step the part moves until it contacts the datums (simulated datum features), and the 6 degrees of freedom table shows which degree of freedom each datum constrains.

| Chapter | Content | Constrained degrees of freedom (primary → secondary → tertiary) |
|---|---|---|
| 6 degrees of freedom | Translations x, y, z and rotations u, v, w | ― |
| Three-plane datum system | Bottom face A, back face B and side face C of a block | A: y, u, w → B: z, v → C: x (3-2-1) |
| Changing the order | A part whose back face leans, placed in the order A \| B \| C and B \| A \| C | With B \| A \| C, B: z, u, v → A: y, w → C: x. The height of a corner of the top face changes from 40.0 mm to 43.4 mm |
| Datum targets | A block supported on pins (datum target points) standing on a surface plate. Compares 3 points, 2 points, 4 points, 3 bunched points and 6 points in a 3-2-1 pattern, and animates the part tipping over (2 points, 3 bunched points) or rocking (4 points). Also draws the shape connecting the points and the point directly below the center of gravity | 3 points: A: y, u, w. 2 points: A: y, w (the rotation u about the line through the points is not constrained, so the part tips over). 4 points: A: y, u, w (one point is redundant). 6 points: A: y, u, w → B: z, v → C: x |
| Cylinder axis | A shaft with a flat: outside diameter A, end face B, flat C | A: y, z, v, w → B: x → C: u (4-1-1) |
| Plane and two holes | Bottom face A of a plate, hole B, hole C | A: y, u, w → B: x, z → C: v (3-2-1) |
| Over-constraint | Examples of constraining the same degree of freedom with two features: seating two non-perpendicular faces fully on both, clamping between two parallel faces, placing a plate with two holes on two round pins, and making pin C a diamond pin. Animates the rocking or the plate failing to go down, and shows which degrees of freedom are constrained twice | Two round pins: A: y, u, w → B: x, z → C: v, and C also constrains location along the line from B to C (twice). With a diamond pin, C constrains only v and the plate fits |
| Position of a hole | The cylindrical position tolerance zone referencing A only, A and B, and A, B and C. An example where the axis is inside the zone and one where it leaves it. The hole is drawn at its actual location, and the points where its axis passes through the top and bottom faces of the plate are green inside the zone and red outside | Of x, z, u and w of the tolerance zone, those constrained by the referenced datums |
| Profile of a surface | The tolerance zone of an arc-shaped surface with no datum, A, and A and B | Of x, y, u, v and w of the tolerance zone, those constrained by the referenced datums |
| Profile of a line | A plate with sharp corners and a 0.6 mm step on its sides. Compares profile of a line (intersection plane indicator ∥ A) and profile of a surface (all around), with no datum and with A, B and C. With profile of a line and no datum, the band of each section moves independently. Finally shows that applying profile of a line only to the edge (where the side meets the top) leaves the side face below it uncontrolled | Of x, z and v for the profile of a line zone, and x, z, u, v and w for the profile of a surface zone, those constrained by the referenced datums |

### Controls

- In the position and profile chapters, the view draws the feature control frame with its leader line, showing which feature (hole, curved surface, side face, edge) it applies to. All around is shown by a small circle at the bend of the leader line
- The view keeps moving on its own when a step opens. It rocks the part (or the tolerance zone in the position and profile chapters) in each degree of freedom that is still free, one at a time. In the unstable steps of the datum targets chapter, it repeats the part tipping over under its own weight until it hits the surface plate, or rocking. In the over-constraint chapter, it repeats the rocking between two positions or the plate coming down onto the pins
- **Pause / Play**: stops the motion. Once paused, the view stays paused when you change steps. If your device is set to reduce motion, the view starts paused
- Drag the view to rotate it, and use the wheel or a pinch to zoom. Reset view returns to the initial orientation
- The ← → keys also move through the steps. A URL part such as `#abc-2` opens that step directly

## Calculation definitions

- The degrees of freedom each datum constrains follow these rules, counting only those not already constrained by an earlier datum
  - Plane: one translation along its normal and two rotations about the two axes perpendicular to the normal
  - Cylinder axis: two translations perpendicular to the axis and two rotations about the two axes perpendicular to the axis
  - A second axis parallel to an axis already established: one rotation about the axis
  - Datum target points: one point constrains one translation along the normal; two points in a line add one rotation about the axis perpendicular to that line; three points not in a line constrain the same three as a plane. A fourth point and beyond count as redundant
- Whether the part tips over is decided by whether the point directly below its center of gravity is inside the shape connecting the contact points (for two points, the line). When it lies exactly on an edge (for two points, on the line), the part is treated as balanced and does not tip over. Pin tips are treated as points. The tipping angle θ is sin θ = h / d, from the distance d from the turning line to the farthest corner of the part and the pin height h (6 mm). The rocking angle is tan θ = g / r, from the gap g at the point with clearance and its distance r from the turning line
- For the degrees of freedom of a tolerance zone, the directions in which the zone shape does not change (for the cylinder of position, translation along and rotation about its axis; for the curved surface of profile, translation in the direction in which it is straight) are treated as not applicable, and of the rest, those constrained by the referenced datums are counted as constrained. The profile surface is an arc of part of a circle (about 84°) with two ends, so rotation about the arc center is treated as applicable
- The profile of a line tolerance zone is, in each intersection plane (here, sections parallel to A), the space between the two envelopes of circles of diameter t centered on the true profile (JIS B 0021, ISO 1660). The deviation is the largest distance between the actual outline and the center line of the zone over the sections, and the part is acceptable if it is at most t / 2. Profile of a line with no datum refits the zone in each section; profile of a surface with no datum uses one zone fitted best, tilt included (half the difference between the maximum and the minimum)
- Whether the plate fits the round pins in the over-constraint chapter is decided from the remaining offset c of the center of hole C after shifting the plate by the clearance at B, and the pin radius r: it fits if c + r is at most the hole radius. For a diamond pin (half width h along the line from B to C), √(c² + 2ch + r²) is used
- The rotation symbols u, v, w (about the x, y and z axes) follow ASME Y14.5. The terms follow JIS B 0022 (datums) and JIS B 0021 (geometrical tolerancing), which are Japanese Industrial Standards
- The height in the Changing the order chapter is the height of the corner of the top face, H cos 4° + D sin 4° (H = 40 mm, D = 50 mm), for a part whose back face leans 4° when it is placed on its back face first

## Notes on use

- The views are for learning. The dimensions are illustrative and not of a real part. Tolerance zones and face tilts are exaggerated for visibility (the position tolerance zone diameter and hole deviation 40 times, the zone in the profile of a surface chapter 10 times, the step and zone in the profile of a line chapter 20 times, the pin clearance and hole offset in the over-constraint chapter 5 times, the gap under the clamp plate 3 mm, the back face tilt 4°, and the bottom face warp in the datum targets chapter 3 mm)
- The tipping and rocking motions in the datum targets chapter are for a part of uniform material (center of gravity at the center of the block) resting under its own weight, without being held down
- The simulated datum features are drawn as a surface plate or square face for planes, the smallest circumscribed cylinder for outside diameters, and the largest inscribed cylinder for holes. Actual setups (clamping force, constraint conditions, datums with the maximum material requirement Ⓜ, and so on) are not covered
- The intersection plane indicator (∥ A) is an ISO 1101 symbol (since 2012) that JIS B 0021:1998 does not have. Nor does JIS B 0021:1998 have modifiers such as CZ for all-around profile tolerances (ISO 1101:2017)
- Points where ASME Y14.5 and JIS (ISO) establish datums differently (such as conditions that allow datum shift) are not covered

## Verification

- `node tests/test.mjs` (124 checks): compares the degrees of freedom constrained in each chapter with the 3-2-1 explanations in JIS B 0022 and ASME Y14.5 (planes 3-2-1, a cylinder axis 4-1-1, a plane and two holes 3-2-1, and 3-2-1 with the order swapped). The height in the Changing the order chapter matches the value computed independently with the formula above (43.39 mm) within 1×10⁻⁹ mm. It also checks that the acceptable and unacceptable position examples are inside and outside the tolerance zone, where the actual hole axis passes through the top and bottom faces of the plate (within 1×10⁻⁴ mm of hand-calculated values), the deviation as a diameter (φ0.1048, φ0.2510) and whether each end is inside or outside. For the datum targets chapter, it compares the constrained degrees of freedom by number and arrangement of points (1 point, 2 points, 3 points in a line, 3 points, 4 points, 6 points in a 3-2-1 pattern), whether the part tips over, the tipping angles (2 points asin(6 / 32) = 10.81°, 3 bunched points 7.37°) and the rocking angle (4.47°) with hand-calculated values. For the over-constraint chapter, it checks the degrees of freedom constrained twice and the verdicts for round pins (does not fit) and a diamond pin (fits at 5.92 mm); for the profile of a line chapter, the hand-calculated deviations (profile of a line: 0 with no datum, 0.6 with A B C; profile of a surface: 0.3 with no datum, 0.6 with A B C; the edge: 0) and the degrees of freedom of the zones. It also checks the English version (every Japanese string has a translation, the generated files are up to date, no Japanese remains in the English page)
- `python tests/e2e.py` (141 checks): opens all 34 steps in a browser and checks that the 6 degrees of freedom table is as expected at every step, that the motion never moves in a constrained direction (and, for steps that turn about a pin, that the center of rotation stays put), the height display, the position view (the top edge of the hole surrounds the top of the actual axis, the color of the end points, the deviation shown matches the verdict), the motion in the datum targets chapter (the angle at the largest tilt, the tipped corner touching the surface plate, the points in contact in the two rocking positions, returning to the initial position and repeating), the verdicts and notes of the over-constraint chapter, the height where the plate stops on the pins, the diamond pin fitting the offset hole, the verdicts of the profile of a line chapter, the number of section bands, the bands moving independently and being fixed by datums, that the view keeps moving on its own and Pause / Play, that the view starts paused with reduced motion, the phone-width layout, that the Next button stays in place across steps, Back to start at the last step, theme switching, offline use (every file listed in `sw.js` is cached, and the Japanese and English pages open offline) and the display without WebGL
- `node tools/check-en.js`: opens the Japanese and English pages with the same steps and checks that the table, verdicts and figures in the view match at all 34 steps, that no Japanese remains in the English page after any button, the language links and the phone-width layout of the English page

## For developers

The file layout, tests and publishing steps are in [docs/development.md](docs/development.md) (in Japanese).

## License

MIT License. 3D rendering uses [three.js](https://threejs.org/) (MIT License, Copyright 2010-2026 Three.js Authors).
