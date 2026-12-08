# Stereo Arcade

**A collection of classic arcade and puzzle games hidden inside a live Magic Eye
autostereogram.**

## What is this?

Open the page and you are greeted by what looks like a rectangle of colored
static — nothing obviously game-like about it. Soften your gaze the way you
would for any Magic Eye poster, and the noise resolves into crisp layers of
depth: a playing field floats up out of the background, your cursor hovers
nearest of all, and pieces, paddles, walls, or letters rise at their own
distinct heights.

Stereo Arcade bundles eight playable modes inside that single depth-rendered
surface:

- **Tic-Tac-Toe** — classic two-player play on a floating 3×3 grid.
- **Tic-Tac-Toe (1-player)** — face a computer opponent as either X or O.
- **Tic-Tac-Toe (0-player)** — a relaxed auto-play trainer that plays itself so
  you can practice holding stereo fusion without worrying about moves.
- **Memory** — spot and match hidden shapes before they sink back into the noise.
- **Spot the Outlier** — scan a field of shapes at adjustable difficulty and
  click the odd one out.
- **Maze** — navigate a depth-carved labyrinth from start to finish.
- **Pong** — track a moving ball and bounce it with your paddle in real time.
- **Word Search** — hunt for hidden words sculpted out of raised letters.

## A little background

Autostereograms became a pop-culture phenomenon in the 1990s, built on a
remarkably elegant trick: a single flat image can carry 3D depth information if
you repeat a vertical pattern horizontally and subtly shift that repetition
based on how near or far each point should appear. Each eye locks onto a
neighboring copy of the pattern, your brain reconciles the horizontal mismatch
as distance, and a hidden 3D surface emerges from what looks like flat noise.

Stereo Arcade treats that hidden surface as a live *depth map* — a grayscale
height-field where the background sits far away, grids and walls sit closer,
active marks closer still, and the cursor nearest of all. The game never draws
pixels you can see directly; it draws *depth*, and the stereogram translates
that depth into the fusible image in front of you. Whenever you want to peek
behind the curtain, pressing <kbd>D</kbd> toggles the raw grayscale depth map.

## Why it's interesting

- **The medium is the interface.** Most games draw a picture and ask you to look
  at it. Stereo Arcade renders a *perceptual puzzle* and asks you to look *into*
  it, turning familiar classics into a quiet exercise in seeing differently.
- **Everything derives from one source of truth.** Every board, cursor, ball,
  maze wall, and letter is just a height value in a single depth buffer, viewed
  two ways — as a live autostereogram or as a diagnostic grayscale depth map.
- **Stability matters in a way it usually doesn't.** For a fused Magic Eye image
  to stay comfortable during active play, the background noise must hold steady
  while only the moving parts ripple locally. Keeping that steadiness intact —
  so moving your cursor or rallying a Pong ball does not scramble your lock — is
  what makes real-time play feel natural.
- **Endlessly tunable to your eyes.** Autostereograms are deeply personal:
  everyone's eyes fuse a little differently. The **Appearance** menu lets you
  dial in eye separation, pattern width, depth factor, noise style (RGB,
  grayscale, or black & white), depth contrast, canvas resolution, and visual
  theme live while playing.

## Who might enjoy this

- **The perceptually curious**, who enjoy optical illusions, Magic Eye posters,
  and the delight of watching their own visual system lock onto hidden depth.
- **Classic arcade and puzzle fans** looking for a genuinely strange twist on
  Tic-Tac-Toe, Memory, Maze, Pong, and Word Search.
- **Educators, students, and interaction tinkerers** looking for a hands-on way
  to explore how autostereograms encode depth — the live tuning knobs, 0-player
  trainer mode, and instant depth-map peek make the mechanics tangible.

## Playing a game

If Magic Eye images are new to you, let your eyes relax as though you are
looking *through* the screen at something behind it rather than focusing on the
surface. Give it a few seconds and the depth layers will drift forward and
settle.

Once the scene locks in, use your mouse, touch, or keyboard depending on the
active mode. Open the **Game** menu to switch between all eight modes and adjust
mode-specific settings (AI side, difficulty, maze or grid size, reveal time,
ball speed, and move delay), or open **Appearance** to customize stereogram
comfort, resolution, fullscreen mode, and color themes. Press <kbd>D</kbd> to
toggle the depth-map peek, <kbd>R</kbd> (or **New Game**) to restart, and use
the URL hash (such as `#pong` or `#maze`) to bookmark or share a specific mode
directly. Everything runs natively in the browser with zero installs.
