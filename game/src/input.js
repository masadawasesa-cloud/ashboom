// ASHBOOM — keyboard & mouse state with edge detection.

export const Input = {
  keys: new Set(),
  just: new Set(),
  mx: 0, my: 0,
  mdown: false, mjust: false,
  wheel: 0,
  canvas: null,

  init(canvas){
    this.canvas = canvas;
    addEventListener('keydown', e => {
      if (!e.repeat) { this.keys.add(e.code); this.just.add(e.code); }
      if (['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mdown = false; });
    const move = e => {
      const r = canvas.getBoundingClientRect();
      this.mx = (e.clientX - r.left) * (canvas.width / r.width) / devicePixelRatio;
      this.my = (e.clientY - r.top) * (canvas.height / r.height) / devicePixelRatio;
    };
    canvas.addEventListener('mousemove', move);
    canvas.addEventListener('mousedown', e => {
      if (e.button === 0){ this.mdown = true; this.mjust = true; }
      // make sure keystrokes land inside the (possibly sandboxed) preview frame
      try { canvas.focus({ preventScroll: true }); } catch { try { canvas.focus(); } catch {} }
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mdown = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  },
  down(code){ return this.keys.has(code); },
  pressed(code){ return this.just.has(code); },
  clicked(){ return this.mjust; },
  endFrame(){ this.just.clear(); this.mjust = false; this.wheel = 0; },
};
