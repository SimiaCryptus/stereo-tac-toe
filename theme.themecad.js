// ThemeCAD theme module for Stereo Arcade — open in https://pcad.cognotik.com/
// or solve directly with: npm run solve:theme
export default {
  project: 'Stereo Arcade',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `# Stereo Arcade — parametric OKLab colour system
# 8 Canonical Core Cognotik themes with all 14 Core UI Tokens.
space oklab
units none deg
gamut srgb

var canvasL    = 0.16  locked
var canvasC    = 0.016 locked
var canvasH    = 265   locked
var brandL     = 0.72  locked
var brandC     = 0.14  locked
var brandH     = 230   locked
var stepL      = 0.05  locked
var hoverStep  = 0.07  locked
var textL      = 0.94  locked
var mutedL     = 0.74  locked
var borderL    = 0.56  locked
var accentDH   = 145   locked
var accentC    = 0.14  locked
var onAccentL  = 0.16  locked
var statusL    = 0.78  locked

# orientation references (not exported)
point readingGray at oklch(86% 0.015 255) orientation
point dangerRef   at oklch(76% 0.17 25)   orientation
point warningRef  at oklch(80% 0.14 75)   orientation
point successRef  at oklch(79% 0.15 148)  orientation

# primary tokens
point canvas      at oklch(16% 0.016 265) derived
point brand       at oklch(72% 0.14 230)  derived
point brandHover  at oklch(79% 0.12 230)  derived

# UI surfaces & typography
point surface1    at oklch(21% 0.016 265) derived
point surface2    at oklch(26% 0.016 265) derived
point text        at oklch(94% 0.015 255) derived
point textMuted   at oklch(74% 0.015 255) derived
point border      at oklch(56% 0.025 255) derived
point link        at oklch(72% 0.14 230)  derived

# accent & semantic status tokens
point accent      at oklch(74% 0.14 15)   derived
point onAccent    at oklch(16% 0.015 265) derived
point success     at oklch(78% 0.15 148)  derived
point warning     at oklch(78% 0.14 75)   derived
point danger      at oklch(76% 0.17 25)   derived

# anchor targets (soft in L so contrast + gamut win; strong in C/H)
L canvas = canvasL weight 0.8
C canvas = canvasC weight 6
H canvas = canvasH weight 5
L brand  = brandL  weight 0.6
C brand  = brandC  weight 4
H brand  = brandH  weight 5

# strict sRGB gamut enforcement on all 14 exported tokens
gamut canvas     <= 0 weight 30
gamut surface1   <= 0 weight 30
gamut surface2   <= 0 weight 30
gamut text       <= 0 weight 30
gamut textMuted  <= 0 weight 30
gamut border     <= 0 weight 30
gamut brand      <= 0 weight 30
gamut brandHover <= 0 weight 30
gamut accent     <= 0 weight 30
gamut onAccent   <= 0 weight 30
gamut link       <= 0 weight 30
gamut success    <= 0 weight 30
gamut warning    <= 0 weight 30
gamut danger     <= 0 weight 30

# surface ramp
dL canvas surface1   = stepL weight 2.5
dL surface1 surface2 = stepL weight 2.5
distance canvas surface1   >= 0.04 weight 5
distance surface1 surface2 >= 0.04 weight 5
lock H canvas surface1 surface2 weight 1.2
lock C canvas surface1 surface2 weight 1.2

# reading family
lock H readingGray text textMuted weight 1.5
lock C readingGray text textMuted weight 1.5
L text      = textL  weight 0.3
L textMuted = mutedL weight 0.3
contrast text canvas        >= 7   weight 5
contrast text surface1      >= 5.5 weight 4
contrast text surface2      >= 4.5 weight 4
contrast textMuted canvas   >= 4.5 weight 4
contrast textMuted surface1 >= 4   weight 3
contrast textMuted surface2 >= 3.5 weight 3

# borders
lock H readingGray border weight 1.0
L border = borderL weight 0.3
C border = 0.03 weight 0.8
contrast border canvas >= 3 weight 3

# brand, brandHover & link
contrast brand canvas >= 4.5 weight 4
dL brand brandHover = hoverStep weight 1.5
lock H brand brandHover weight 1.5
contrast brandHover canvas >= 4.5 weight 4

lock H brand link weight 1.5
lock L brand link weight 0.5
lock C brand link weight 0.5
contrast link canvas   >= 4.5 weight 4
contrast link surface1 >= 4   weight 3

# accent & onAccent
dH brand accent = accentDH weight 1.5
lock L brand accent weight 0.5
C accent = accentC weight 2
contrast accent canvas >= 4.5 weight 4

lock H canvas onAccent weight 0.5
C onAccent = 0.015 weight 1.0
L onAccent = onAccentL weight 0.5
contrast onAccent brand  >= 4.5 weight 5
contrast onAccent accent >= 4.5 weight 5

# semantic status
lock H dangerRef danger weight 2
L danger = statusL weight 0.5
C danger = 0.15 weight 2
contrast danger canvas >= 4.5 weight 4

lock H warningRef warning weight 2
L warning = statusL weight 0.5
C warning = 0.13 weight 2
contrast warning canvas >= 4.5 weight 4

lock H successRef success weight 2
L success = statusL weight 0.5
C success = 0.14 weight 2
contrast success canvas >= 4.5 weight 4

# ---- 8 Canonical Core Cognotik Themes -----------------------------------

theme mainMenu {
  var canvasL   = 0.16
  var canvasC   = 0.016
  var canvasH   = 265
  var brandL    = 0.74
  var brandC    = 0.14
  var brandH    = 230
  var stepL     = 0.05
  var hoverStep = 0.07
  var textL     = 0.94
  var mutedL    = 0.72
  var borderL   = 0.56
  var accentDH  = 145
  var accentC   = 0.14
  var onAccentL = 0.16
  var statusL   = 0.78
  canvas      at oklch(16% 0.016 265)
  brand       at oklch(74% 0.14 230)
  brandHover  at oklch(81% 0.12 230)
  readingGray at oklch(86% 0.015 255)
  surface1    at oklch(21% 0.016 265)
  surface2    at oklch(26% 0.016 265)
  text        at oklch(94% 0.015 255)
  textMuted   at oklch(72% 0.015 255)
  border      at oklch(56% 0.03 255)
  link        at oklch(74% 0.14 230)
  accent      at oklch(74% 0.14 15)
  onAccent    at oklch(16% 0.015 265)
  success     at oklch(78% 0.14 148)
  warning     at oklch(78% 0.13 75)
  danger      at oklch(78% 0.15 25)
}

theme newGame {
  var canvasL   = 0.98
  var canvasC   = 0.008
  var canvasH   = 250
  var brandL    = 0.48
  var brandC    = 0.16
  var brandH    = 252
  var stepL     = -0.05
  var hoverStep = -0.07
  var textL     = 0.22
  var mutedL    = 0.44
  var borderL   = 0.54
  var accentDH  = 52
  var accentC   = 0.15
  var onAccentL = 0.98
  var statusL   = 0.47
  canvas      at oklch(98% 0.008 250)
  brand       at oklch(48% 0.16 252)
  brandHover  at oklch(41% 0.15 252)
  readingGray at oklch(30% 0.02 255)
  surface1    at oklch(93% 0.008 250)
  surface2    at oklch(88% 0.008 250)
  text        at oklch(22% 0.02 255)
  textMuted   at oklch(44% 0.02 255)
  border      at oklch(54% 0.03 255)
  link        at oklch(48% 0.16 252)
  accent      at oklch(48% 0.15 304)
  onAccent    at oklch(98% 0.008 250)
  success     at oklch(47% 0.14 148)
  warning     at oklch(47% 0.13 75)
  danger      at oklch(47% 0.15 25)
}

theme hardcoreMode {
  var canvasL   = 0.08
  var canvasC   = 0.004
  var canvasH   = 260
  var brandL    = 0.88
  var brandC    = 0.16
  var brandH    = 95
  var stepL     = 0.06
  var hoverStep = 0.05
  var textL     = 0.98
  var mutedL    = 0.84
  var borderL   = 0.72
  var accentDH  = 175
  var accentC   = 0.13
  var onAccentL = 0.08
  var statusL   = 0.80
  canvas      at oklch(8% 0.004 260)
  brand       at oklch(88% 0.16 95)
  brandHover  at oklch(93% 0.13 95)
  readingGray at oklch(96% 0.004 260)
  surface1    at oklch(14% 0.004 260)
  surface2    at oklch(20% 0.004 260)
  text        at oklch(98% 0.004 260)
  textMuted   at oklch(84% 0.004 260)
  border      at oklch(72% 0.02 260)
  link        at oklch(88% 0.16 95)
  accent      at oklch(86% 0.13 270)
  onAccent    at oklch(8% 0.004 260)
  success     at oklch(80% 0.14 148)
  warning     at oklch(80% 0.13 75)
  danger      at oklch(80% 0.15 25)
}

theme synthwave {
  var canvasL   = 0.22
  var canvasC   = 0.09
  var canvasH   = 302
  var brandL    = 0.78
  var brandC    = 0.16
  var brandH    = 338
  var stepL     = 0.05
  var hoverStep = 0.06
  var textL     = 0.94
  var mutedL    = 0.76
  var borderL   = 0.62
  var accentDH  = 175
  var accentC   = 0.15
  var onAccentL = 0.18
  var statusL   = 0.79
  canvas      at oklch(22% 0.09 302)
  brand       at oklch(78% 0.16 338)
  brandHover  at oklch(84% 0.14 338)
  readingGray at oklch(88% 0.03 310)
  surface1    at oklch(27% 0.09 302)
  surface2    at oklch(32% 0.09 302)
  text        at oklch(94% 0.03 310)
  textMuted   at oklch(76% 0.03 310)
  border      at oklch(62% 0.04 310)
  link        at oklch(78% 0.16 338)
  accent      at oklch(78% 0.15 153)
  onAccent    at oklch(18% 0.02 302)
  success     at oklch(79% 0.14 148)
  warning     at oklch(79% 0.13 75)
  danger      at oklch(79% 0.15 25)
}

theme hydroZone {
  var canvasL   = 0.21
  var canvasC   = 0.065
  var canvasH   = 235
  var brandL    = 0.80
  var brandC    = 0.14
  var brandH    = 195
  var stepL     = 0.05
  var hoverStep = 0.06
  var textL     = 0.94
  var mutedL    = 0.76
  var borderL   = 0.60
  var accentDH  = 130
  var accentC   = 0.14
  var onAccentL = 0.18
  var statusL   = 0.79
  canvas      at oklch(21% 0.065 235)
  brand       at oklch(80% 0.14 195)
  brandHover  at oklch(86% 0.12 195)
  readingGray at oklch(88% 0.025 225)
  surface1    at oklch(26% 0.065 235)
  surface2    at oklch(31% 0.065 235)
  text        at oklch(94% 0.025 225)
  textMuted   at oklch(76% 0.025 225)
  border      at oklch(60% 0.03 225)
  link        at oklch(80% 0.14 195)
  accent      at oklch(80% 0.14 65)
  onAccent    at oklch(18% 0.02 235)
  success     at oklch(79% 0.14 148)
  warning     at oklch(79% 0.13 75)
  danger      at oklch(79% 0.15 25)
}

theme jungleBiome {
  var canvasL   = 0.21
  var canvasC   = 0.06
  var canvasH   = 162
  var brandL    = 0.80
  var brandC    = 0.15
  var brandH    = 138
  var stepL     = 0.05
  var hoverStep = 0.06
  var textL     = 0.94
  var mutedL    = 0.76
  var borderL   = 0.60
  var accentDH  = 165
  var accentC   = 0.14
  var onAccentL = 0.18
  var statusL   = 0.79
  canvas      at oklch(21% 0.06 162)
  brand       at oklch(80% 0.15 138)
  brandHover  at oklch(86% 0.13 138)
  readingGray at oklch(88% 0.025 150)
  surface1    at oklch(26% 0.06 162)
  surface2    at oklch(31% 0.06 162)
  text        at oklch(94% 0.025 150)
  textMuted   at oklch(76% 0.025 150)
  border      at oklch(60% 0.03 150)
  link        at oklch(80% 0.15 138)
  accent      at oklch(80% 0.14 303)
  onAccent    at oklch(18% 0.02 162)
  success     at oklch(79% 0.14 148)
  warning     at oklch(79% 0.13 75)
  danger      at oklch(79% 0.15 25)
}

theme questLog {
  var canvasL   = 0.95
  var canvasC   = 0.032
  var canvasH   = 78
  var brandL    = 0.46
  var brandC    = 0.15
  var brandH    = 32
  var stepL     = -0.05
  var hoverStep = -0.06
  var textL     = 0.23
  var mutedL    = 0.43
  var borderL   = 0.54
  var accentDH  = 175
  var accentC   = 0.13
  var onAccentL = 0.96
  var statusL   = 0.47
  canvas      at oklch(95% 0.032 78)
  brand       at oklch(46% 0.15 32)
  brandHover  at oklch(40% 0.14 32)
  readingGray at oklch(28% 0.028 65)
  surface1    at oklch(90% 0.032 78)
  surface2    at oklch(85% 0.032 78)
  text        at oklch(23% 0.028 65)
  textMuted   at oklch(43% 0.028 65)
  border      at oklch(54% 0.03 65)
  link        at oklch(46% 0.15 32)
  accent      at oklch(46% 0.13 207)
  onAccent    at oklch(96% 0.02 78)
  success     at oklch(47% 0.14 148)
  warning     at oklch(47% 0.12 75)
  danger      at oklch(47% 0.15 25)
}

theme powerUp {
  var canvasL   = 0.95
  var canvasC   = 0.034
  var canvasH   = 140
  var brandL    = 0.45
  var brandC    = 0.14
  var brandH    = 152
  var stepL     = -0.05
  var hoverStep = -0.06
  var textL     = 0.22
  var mutedL    = 0.42
  var borderL   = 0.53
  var accentDH  = 175
  var accentC   = 0.14
  var onAccentL = 0.96
  var statusL   = 0.46
  canvas      at oklch(95% 0.034 140)
  brand       at oklch(45% 0.14 152)
  brandHover  at oklch(39% 0.13 152)
  readingGray at oklch(28% 0.025 145)
  surface1    at oklch(90% 0.034 140)
  surface2    at oklch(85% 0.034 140)
  text        at oklch(22% 0.025 145)
  textMuted   at oklch(42% 0.025 145)
  border      at oklch(53% 0.03 145)
  link        at oklch(45% 0.14 152)
  accent      at oklch(45% 0.14 327)
  onAccent    at oklch(96% 0.02 140)
  success     at oklch(46% 0.14 148)
  warning     at oklch(46% 0.12 75)
  danger      at oklch(46% 0.15 25)
}

solver gauss-newton iterations 250 tolerance 1e-6`,

  preview: {
    html: `<h2>Stereo Arcade</h2>
<p>Autostereogram arcade HUD on <code>canvas</code>. <span class="muted">Muted hint label.</span></p>
<div class="card"><b>surface1</b><div class="card"><b>surface2</b></div></div>
<p><span class="btn">New Game</span> <span class="badge">Accent</span></p>`,
    css: `body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; background: var(--color-canvas); color: var(--color-text); }
.muted { color: var(--color-text-muted); }
.card { background: var(--color-surface-1); border: 1px solid var(--color-border); border-radius: 8px; padding: 12px; margin: 12px 0; }
.card .card { background: var(--color-surface-2); }
.btn { display: inline-block; background: var(--color-brand); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }
.badge { display: inline-block; background: var(--color-accent); color: var(--color-on-accent); border-radius: 6px; padding: 6px 12px; font-weight: 700; }`,
  },
};
