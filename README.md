# Stereo Arcade

**Play eight classic arcade and puzzle games hidden inside a live Magic
Eye–style 3D illusion.**

## What is this?

Open the page and you see what looks like a rectangle of colored static —
nothing obviously game-like about it. Soften your gaze the way you would for a
Magic Eye poster, and the static snaps into crisp layers of 3D depth: a playing
field floats up out of the background, your cursor hovers closest to you, and
pieces, paddles, walls, or letters rise at their own distinct heights.

Stereo Arcade bundles eight playable modes inside that single hidden 3D surface:

- **Tic-Tac-Toe** — two players take turns placing X and O on a floating 3×3
  grid, aiming to get three in a row.
- **Tic-Tac-Toe (1-player)** — take on a computer opponent as either X or O.
- **Tic-Tac-Toe (0-player)** — a relaxed practice mode that plays itself so you
  can get comfortable holding the 3D view without worrying about making moves.
- **Memory** — spot and match hidden pairs of shapes before they sink back into
  the static.
- **Spot the Outlier** — scan a grid of floating shapes at adjustable difficulty
  and click the odd one out.
- **Maze** — guide your marker through a 3D-carved labyrinth from start to
  finish.
- **Pong** — move your paddle in real time to bounce a fast-moving ball past
  your opponent.
- **Word Search** — hunt for hidden words sculpted out of raised letters.

## The idea in brief

Magic Eye pictures became a 1990s favorite thanks to a clever visual trick: a
single flat image can hold 3D depth if a vertical pattern repeats across the
screen and shifts slightly sideways wherever something should sit closer. When
you relax your eyes, each eye locks onto a neighboring copy of the pattern, your
brain reads the tiny sideways shift as distance, and a hidden 3D scene rises out
of what looked like flat static.

Stereo Arcade turns that trick into a live game screen. Underneath the static
sits a simple height map where the background is far away, grids and walls sit
closer, active pieces sit closer still, and your cursor floats nearest of all.
The game draws *height* rather than flat pictures, and translates that height
into the live 3D illusion in front of you. Whenever you want to peek behind the
curtain, press <kbd>D</kbd> to see the plain black-and-white height view.

## Why it's interesting

- **The illusion is the screen.** Most games draw a picture and ask you to look
  at it. Stereo Arcade hides the whole game in depth and asks you to look *into*
  it, turning familiar classics into a quiet, playful trick of the eyes.
- **One hidden height map powers everything.** Every board, cursor, ball, maze
  wall, and letter is simply a height floating above the background. You can
  play inside the live 3D static or press <kbd>D</kbd> to toggle the plain
  black-and-white height view at any time.
- **Built to stay easy on the eyes.** For a hidden 3D image to stay comfortable
  while things move, the background static has to hold steady while only the
  moving pieces ripple locally. Keeping that steadiness intact — so moving your
  cursor or rallying a Pong ball doesn't break your lock — is what makes live
  play feel natural.
- **Tunable to how your eyes see.** Everyone's eyes lock onto 3D illusions a
  little differently. The **Appearance** menu lets you adjust eye spacing,
  pattern width, depth strength, static style (theme-colored, RGB, grayscale, or
  black & white), procedural noise-field textures (stripes, waves, checkerboard,
  polka dots, rings, bricks, honeycomb, plasma, marble, wood grain, Voronoi
  cells, and Truchet arcs) with optional drift and pulse animation, contrast,
  and visual theme live while playing.

## Who might enjoy this

- **Curious eyes**, who enjoy optical illusions, Magic Eye posters, and the
  thrill of watching a hidden 3D scene suddenly pop into focus.
- **Fans of quick arcade and puzzle rounds**, looking for a genuinely surprising
  twist on Tic-Tac-Toe, Memory, Mazes, Pong, and Word Search.
- **Tinkerers, teachers, and students**, looking for a hands-on way to see how
  hidden 3D pictures work — the live tuning sliders, self-playing trainer mode,
  and instant height-view peek make the whole trick tangible.

## Playing a game

If Magic Eye pictures are new to you, let your eyes relax as though you are
looking *through* the screen at something behind it rather than focusing on the
glass. Give it a few seconds and the floating layers will drift forward and
settle.

Once the scene locks in, play with your mouse, touch screen, or keyboard
depending on the active mode. Open the **Game** menu to switch between all eight
modes and adjust settings like difficulty, computer side, maze or grid size,
reveal time, ball speed, and move delay. Open **Appearance** to fine-tune
viewing comfort, sharpness, fullscreen mode, and color themes. Press <kbd>D</kbd>
to peek at the height view, <kbd>R</kbd> (or **New Game**) to restart, and share
or bookmark the page URL (such as `#pong` or `#maze`) to jump straight back to a
specific mode. Everything runs right in your browser with no installs and no
accounts.

## Have an idea? Make it real on GitHub

Stereo Arcade is open source on
[GitHub](https://github.com/Simiacryptus/stereo-tac-toe). Whether you spotted a
bug, want to share feedback, have an idea for a new hidden-3D game mode or
twist, or want to fork the repo and bring your own idea to life, you're warmly
invited to jump in — opening an issue with a rough idea from a non-coder is just
as welcome as a pull request.
