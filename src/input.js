// Routes canvas pointer/touch events and document keyboard events to the active
// game mode. Every mode handler returns true when a redraw is needed.

function inFormField(e) {
  const t = e.target;
  if (!t) return false;
  if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return true;
  if (t.isContentEditable) return true;
  return false;
}

const SWIPE_THRESHOLD_PX = 24;

export class Input {
  // getMode(): returns the currently active mode.
  // onChange(): mark dirty.
  // isBlocked(): returns true when a blocking modal/pause overlay is active.
  constructor(canvas, getMode, onChange, isBlocked = () => false) {
    this.canvas = canvas;
    this.getMode = getMode;
    this.onChange = onChange;
    this.isBlocked = isBlocked;
    this.cursorPixel = null; // { x, y } in canvas coords, or null

    let activePointerId = null;
    let downClientX = 0;
    let downClientY = 0;
    let swiped = false;

    canvas.addEventListener('pointerdown', (e) => {
      if (this.isBlocked()) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      activePointerId = e.pointerId;
      downClientX = e.clientX;
      downClientY = e.clientY;
      swiped = false;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore if capture unsupported */
      }
      const { x, y } = this._toCanvas(e);
      this.cursorPixel = { x, y };
      if (this.getMode().onMove(x, y)) this.onChange();
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.isBlocked()) return;
      const { x, y } = this._toCanvas(e);
      this.cursorPixel = { x, y };

      // Touch swipe detection for directional modes (e.g., Maze).
      if (activePointerId === e.pointerId && e.pointerType !== 'mouse') {
        const dx = e.clientX - downClientX;
        const dy = e.clientY - downClientY;
        const mode = this.getMode();
        if (typeof mode.onSwipe === 'function' && Math.hypot(dx, dy) >= SWIPE_THRESHOLD_PX) {
          const dir =
            Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
          if (mode.onSwipe(dir)) this.onChange();
          downClientX = e.clientX;
          downClientY = e.clientY;
          swiped = true;
          return;
        }
      }

      if (this.getMode().onMove(x, y)) this.onChange();
    });

    canvas.addEventListener('pointerup', (e) => {
      if (activePointerId === e.pointerId) {
        activePointerId = null;
        try {
          if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
      }
      if (this.isBlocked() || swiped) {
        swiped = false;
        return;
      }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const { x, y } = this._toCanvas(e);
      if (this.getMode().onClick(x, y)) this.onChange();
    });

    canvas.addEventListener('pointercancel', (e) => {
      if (activePointerId === e.pointerId) {
        activePointerId = null;
        swiped = false;
      }
      this.cursorPixel = null;
      if (this.getMode().onLeave()) this.onChange();
    });

    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      this.cursorPixel = null;
      if (this.getMode().onLeave()) this.onChange();
    });

    document.addEventListener('keydown', (e) => {
      if (this.isBlocked() || inFormField(e)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.getMode().onKeyDown(e)) {
        e.preventDefault();
        this.onChange();
      }
    });

    document.addEventListener('keyup', (e) => {
      if (inFormField(e)) return;
      if (this.getMode().onKeyUp(e)) {
        e.preventDefault();
        this.onChange();
      }
    });
  }

  // Convert a client event into canvas-space pixel coordinates,
  // accounting for CSS scaling of the canvas element.
  _toCanvas(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }
}
