"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import { useReducedMotion } from "motion/react";

export type ArcItem = {
  /** The picture. */
  image: string;
  alt?: string;
  /** The name above the picture. */
  title: string;
  /** A line or two under the picture. */
  caption?: string;
  /** Where the panel links to, if anywhere. */
  href?: string;
};

type Props = {
  items: ArcItem[];
  /** How far the strip curves when you scroll fast. 0 keeps it flat. */
  curve?: number;
  /** How far the pictures split into colour at speed. 0 for none. */
  split?: number;
  /** The picture's width as a multiple of its height. */
  ratio?: number;
  /** How far the pictures drift inside their frames as they cross the screen. 0 for none. */
  parallax?: number;
  /** Colour of the names. */
  accent?: string;
  /** Colour of the captions. */
  ink?: string;
  /** Font weight of the names. */
  titleWeight?: number;
  /** Font weight of the captions. */
  captionWeight?: number;
  /** The round button that follows the pointer over a panel. Leave it out for none. */
  cursor?: ReactNode;
  /** Layers inside the screen, under the strip: a background, a heading. */
  children?: ReactNode;
  className?: string;
  onSelect?: (index: number) => void;
  pinOnScroll?: boolean;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const SCROLL_DISTANCE_PER_PHOTO = 90;

const VERT = `#version 300 es
in vec2 aPos;
uniform vec2 uView;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uBend;
uniform float uDist;
uniform float uReveal;
out vec2 vUv;
out float vBack;
void main() {
  // The panel in screen pixels, from the middle of the screen, y down. While it reveals it rises into place.
  vec2 p = uCenter + aPos * uSize + vec2(0.0, (1.0 - uReveal) * uSize.y * 0.22);
  // A swell in the middle of the screen: a soft bump that each panel swells through as it passes the centre and
  // flattens out of as it moves on, while the rest of the strip sinks back a little. At uBend 1 the top of the swell
  // is about 10% bigger and the rest about 92%. uBend follows the speed, so at rest the row is flat.
  float nx = p.x / (uView.x * 0.25);
  float g = exp(-nx * nx);
  float z = uBend * uDist * (0.2 * g - 0.1);
  float s = uDist / (uDist - z);
  gl_Position = vec4(p.x * s / (uView.x * 0.5), -p.y * s / (uView.y * 0.5), 0.0, 1.0);
  vUv = aPos + 0.5;
  vBack = clamp(-z / (uDist * 0.2), 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uText;
uniform sampler2D uPhoto;
uniform vec2 uSize;
uniform vec4 uImg;
uniform float uRadius;
uniform float uPhotoAspect;
uniform float uPar;
uniform float uSplit;
uniform float uReveal;
in vec2 vUv;
in float vBack;
out vec4 o;

// The photo, cropped to fill its frame with a little extra room, slid sideways by the parallax.
vec2 photoUv(vec2 local) {
  float rect = uImg.z / uImg.w;
  vec2 fit = rect > uPhotoAspect ? vec2(1.0, uPhotoAspect / rect) : vec2(rect / uPhotoAspect, 1.0);
  fit /= 1.38;
  return (local - 0.5) * fit + 0.5 + vec2(uPar * (1.0 - fit.x) * 0.5, 0.0);
}

void main() {
  // The reveal wipes the panel in from the bottom up, with a soft edge.
  float edge = 1.0 - uReveal * 1.12;
  float shown = smoothstep(edge - 0.06, edge + 0.06, vUv.y);
  if (shown <= 0.0) discard;
  vec2 split = vec2(uSplit, 0.0);

  // The name and caption.
  vec4 tc = texture(uText, vUv);
  vec4 text = vec4(texture(uText, vUv + split).r, tc.g, texture(uText, vUv - split).b, tc.a);
  text.a = max(text.a, max(text.r, text.b));

  // The picture, inside its rounded frame.
  vec2 px = vUv * uSize;
  vec2 hs = uImg.zw * 0.5;
  vec2 q = abs(px - (uImg.xy + hs)) - hs + uRadius;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
  float inside = 1.0 - smoothstep(-0.75, 0.75, d);
  vec2 local = (px - uImg.xy) / uImg.zw;
  vec2 puv = photoUv(local);
  vec3 photo = vec3(texture(uPhoto, puv + split * 1.4).r, texture(uPhoto, puv).g, texture(uPhoto, puv - split * 1.4).b);

  vec4 col = vec4(photo, 1.0) * inside + text * (1.0 - inside);
  // The far sides of the swell fall a little into shade.
  col.rgb *= 1.0 - vBack * 0.3;
  o = col * shown;
}`;

/**
 * An endless WebGL carousel that swells when it moves. A looping strip of panels, each a picture with its name above
 * and a line under it, glides across a full screen section as you scroll over it, or as you drag and throw it. The faster it goes,
 * the more the panel passing the middle swells toward you while the rest sink back, and the more the pictures split
 * into colour; stop, and it eases flat again. The pictures drift inside their frames as they cross the screen, the
 * panels wipe in one after another on load, and a round button follows the pointer over the panels.
 */
export function ArcGallery({ items, curve = 1, split = 1, parallax = 1, ratio = 1.48, accent = "#9db4ff", ink = "rgba(255,255,255,0.7)", titleWeight = 500, captionWeight = 400, cursor, children, className = "", onSelect, pinOnScroll = false }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLUListElement>(null);
  const selectPhoto = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState(0);
  const reduced = useReducedMotion();

  useEffect(() => {
    selectPhoto.current = onSelect;
  }, [onSelect]);

  const activate = (index: number) => {
    if (selectPhoto.current) selectPhoto.current(index);
    else if (items[index]?.href) window.location.assign(items[index].href);
  };
  const settings = useRef({ curve, split, parallax });
  useEffect(() => {
    settings.current = { curve, split, parallax };
  });

  useEffect(() => {
    const pane = panel.current!;
    const el = canvas.current!;
    const dot = pane.querySelector<HTMLDivElement>("[data-cursor]");
    if (reduced || !items.length || window.location.protocol === "file:") return;
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, antialias: true });
    if (!gl) return;
    const n = items.length;
    const photoIndex = (index: number) => ((index % n) + n) % n;

    // Map the sticky track's travel to one stop per photo, with room to hold the last photo.
    const scrollStart = () => {
      const top = parseFloat(getComputedStyle(stage.current!).top) || 0;
      return window.scrollY + track.current!.getBoundingClientRect().top - top;
    };
    const scrollProgress = () =>
      clamp((window.scrollY - scrollStart()) / SCROLL_DISTANCE_PER_PHOTO, 0, n - 1);

    // The program and one finely divided plane, shared by every panel, so it can bend smoothly.
    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("ArcGallery shader:", gl.getShaderInfoLog(s));
      return s;
    };
    const vs = shader(gl.VERTEX_SHADER, VERT);
    const fs = shader(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    const SX = 48;
    const SY = 6;
    const verts: number[] = [];
    for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) verts.push(i / SX - 0.5, j / SY - 0.5);
    const idx: number[] = [];
    for (let j = 0; j < SY; j++)
      for (let i = 0; i < SX; i++) {
        const a = j * (SX + 1) + i;
        idx.push(a, a + 1, a + SX + 1, a + 1, a + SX + 2, a + SX + 1);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const u = (name: string) => gl.getUniformLocation(prog, name);
    const U = { view: u("uView"), center: u("uCenter"), size: u("uSize"), bend: u("uBend"), dist: u("uDist"), split: u("uSplit"), reveal: u("uReveal"), text: u("uText"), photo: u("uPhoto"), img: u("uImg"), radius: u("uRadius"), aspect: u("uPhotoAspect"), par: u("uPar") };

    // Each panel has two textures: its name and caption drawn on a canvas, and the photo itself, so the photo can
    // drift inside its frame while everything bends as one.
    const pictures = items.map((it) => {
      const img = new Image();
      if (new URL(it.image, document.baseURI).origin !== window.location.origin) {
        img.crossOrigin = "anonymous";
      }
      img.decoding = "async";
      img.src = it.image;
      return img;
    });
    const textures = items.map(() => gl.createTexture()!);
    const photos = items.map(() => gl.createTexture()!);
    // Set on cleanup, so late image loads from an unmounted run never write into textures that are gone.
    let disposed = false;
    const upload = (i: number) => {
      const img = pictures[i];
      if (disposed || !img.complete || !img.naturalWidth) return;
      gl.bindTexture(gl.TEXTURE_2D, photos[i]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    const family = getComputedStyle(pane).fontFamily;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let size = { w: 0, h: 0, img: 0, top: 0, name: 0, cap: 0, wrap: 0 };
    let gap = 0;

    const paint = (i: number) => {
      if (disposed) return;
      const it = items[i];
      const cw = Math.round(size.w * dpr);
      const ch = Math.round(size.h * dpr);
      if (!cw || !ch) return;
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const g = c.getContext("2d")!;
      const name = size.name * dpr;
      g.font = `${titleWeight} ${name}px ${family}`;
      g.fillStyle = accent;
      g.textBaseline = "top";
      g.fillText(it.title, 0, 0);
      const top = size.top * dpr;
      const ih = size.img * dpr;
      if (it.caption) {
        const fsz = size.cap * dpr;
        g.font = `${captionWeight} ${fsz}px ${family}`;
        g.fillStyle = ink;
        let line = "";
        let y = top + ih + fsz * 1.1;
        for (const word of it.caption.split(" ")) {
          const test = line ? `${line} ${word}` : word;
          if (g.measureText(test).width > size.wrap * dpr && line) {
            g.fillText(line, 0, y);
            line = word;
            y += fsz * 1.35;
          } else line = test;
        }
        if (line) g.fillText(line, 0, y);
      }
      gl.bindTexture(gl.TEXTURE_2D, textures[i]);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    const paintAll = () => items.forEach((_, i) => paint(i));

    const layout = () => {
      W = pane.clientWidth;
      H = pane.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(W * dpr);
      el.height = Math.round(H * dpr);
      const phone = W < 640;
      const idealWidth = phone ? W * 0.87 : W * 0.39;
      const w = Math.min(idealWidth, 530, (H - 78) * ratio);
      // A panel: the name, the picture and up to three lines of caption under it. The type scales with the panel but
      // never drops below a readable size on small screens, and wraps wider there.
      const name = Math.max(w * 0.044, 15);
      const cap = Math.max(w * 0.033, 13);
      const wrap = phone ? w * 0.92 : w * 0.66;
      const top = name * 1.6;
      const img = w / ratio;
      size = { w, h: top + img + cap * (1.1 + 1.35 * 3), img, top, name, cap, wrap };
      gap = phone ? 14 : 22;
      paintAll();
    };

    let raf = 0;
    let then = performance.now();
    let started = false;
    let lastIndex = 0;
    let shown = false;
    const pos = { x: 0, v: 0 }; // where the strip is, in panels, on a soft spring
    const bend = { x: 0, v: 0 };
    // Dragging or swiping moves the strip too, with a throw that carries and slows.
    const drag = { off: 0, vel: 0, down: false, x: 0, t: 0, v: 0, moved: 0, id: -1 };
    let born = Infinity;
    const ptr = { x: 0, y: 0, tx: 0, ty: 0, on: 0, inside: false };
    let hovered = -1;
    // Where each panel was drawn last frame, so a tap can find what it landed on.
    const hits: { x: number; i: number }[] = [];

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      const { curve, split } = settings.current;

      // The strip loops: the wheel, a drag or a throw moves it, and it never runs out at either end.
      const stepPx = size.w + gap;
      if (!pinOnScroll && !drag.down) {
        drag.off += drag.vel * dt;
        drag.vel *= Math.exp(-dt * 2.2);
      }
      const goal = spacer.current ? scrollProgress() : drag.off;
      if (!started) {
        pos.x = goal;
        started = true;
      }
      const sub = Math.ceil(dt / 0.008);
      for (let q = 0; q < sub; q++) {
        const h = dt / sub;
        // Soft and nearly critically damped, so the strip glides after the scroll and lands without a bounce.
        pos.v += (34 * (goal - pos.x) - 2 * Math.sqrt(34) * 0.95 * pos.v) * h;
        pos.x += pos.v * h;
        // The curve follows the speed on its own spring, so it swells as you scroll and settles when you stop.
        const target = reduced ? 0 : Math.min(1.4, Math.abs(pos.v) * 0.55) * curve;
        bend.v += (28 * (target - bend.x) - 2 * Math.sqrt(28) * 0.8 * bend.v) * h;
        bend.x += bend.v * h;
      }
      const spl = reduced ? 0 : clamp(pos.v * 0.0022, -0.008, 0.008) * split;

      // Draw.
      gl.viewport(0, 0, el.width, el.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(prog);
      gl.bindVertexArray(vao);
      gl.uniform2f(U.view, W, H);
      gl.uniform2f(U.size, size.w, size.h);
      gl.uniform1f(U.bend, bend.x);
      gl.uniform1f(U.dist, Math.max(900, W * 1.1));
      gl.uniform1f(U.split, spl);
      gl.uniform1i(U.text, 0);
      gl.uniform1i(U.photo, 1);
      gl.uniform4f(U.img, 0, size.top, size.w, size.img);
      gl.uniform1f(U.radius, 10);
      const { parallax } = settings.current;
      const cy = 15;
      hovered = -1;
      hits.length = 0;
      let cursorMoving = false;
      // Every panel is drawn wherever its place on the loop falls on screen, as often as it fits, so even a short
      // list fills the strip.
      // Measured on the same clock that set `born`: the frame's own timestamp can be a little earlier, which made the
      // first frame think the reveal hadn't started, draw nothing and go to rest until the pointer woke it.
      const since = reduced ? 99 : (performance.now() - born) / 1000;
      const base = Math.floor(pos.x);
      const reach = Math.ceil((W / 2 + size.w) / stepPx) + 1;
      for (let k = base - reach; k <= base + reach; k++) {
        if (pinOnScroll && (k < 0 || k >= n)) continue;
        const i = photoIndex(k);
        const x = (k - pos.x) * stepPx;
        if (Math.abs(x) > W / 2 + size.w) continue;
        // Panels reveal one after another from left to right, each wiping up from the bottom as it rises.
        const t = clamp((since - 0.15 - ((x + W / 2) / W) * 0.45) / 1.1);
        const rv = 1 - (1 - t) ** 3;
        if (rv <= 0) continue;
        gl.uniform1f(U.reveal, rv);
        // The photo drifts the other way inside its frame as the panel crosses the screen, so it lags behind it.
        gl.uniform1f(U.par, reduced ? 0 : clamp(x / (W * 0.5), -1.4, 1.4) * parallax);
        gl.uniform1f(U.aspect, pictures[i].naturalWidth ? pictures[i].naturalWidth / pictures[i].naturalHeight : ratio);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, photos[i]);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[i]);
        gl.uniform2f(U.center, x, cy);
        hits.push({ x, i });
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
        // Over the picture of this panel?
        const top = cy - size.h / 2 + size.top;
        if (ptr.inside && !drag.down && Math.abs(ptr.tx - x) < size.w / 2 && ptr.ty > top && ptr.ty < top + size.img) hovered = i;
      }

      // The round button eases after the pointer and grows in over a picture.
      if (dot) {
        const k = 1 - Math.exp(-dt * 10);
        ptr.x += (ptr.tx - ptr.x) * k;
        ptr.y += (ptr.ty - ptr.y) * k;
        const onGoal = hovered >= 0 && !reduced ? 1 : 0;
        if (Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > 0.3 || Math.abs(onGoal - ptr.on) > 1e-3) cursorMoving = true;
        ptr.on += (onGoal - ptr.on) * (1 - Math.exp(-dt * 9));
        dot.style.transform = `translate3d(${(W / 2 + ptr.x).toFixed(1)}px, ${(H / 2 + ptr.y).toFixed(1)}px, 0) translate(-50%, -50%) scale(${ptr.on.toFixed(3)})`;
      }
      el.style.cursor =
        hovered >= 0 && (selectPhoto.current || items[hovered].href)
          ? dot
            ? "none"
            : "zoom-in"
          : "grab";
      const nearest = photoIndex(Math.round(pos.x));
      if (nearest !== lastIndex) {
        lastIndex = nearest;
        setCurrent(nearest);
      }
      if (!shown && Number.isFinite(born)) {
        shown = true;
        setReady(true);
      }

      // Rest once the reveal is done and the strip, the swell and the cursor have all settled, or when off screen; the
      // wheel, the pointer or a resize wakes it.
      const moving =
        (Number.isFinite(since) && since < 2) || Math.abs(goal - pos.x) > 1e-4 || Math.abs(pos.v) > 1e-3 || bend.x > 1e-3 || Math.abs(bend.v) > 1e-3 || drag.down || Math.abs(drag.vel) > 1e-3 || cursorMoving;
      if (visible && moving) raf = requestAnimationFrame(frame);
      else running = false;
    };

    let running = false;
    let visible = true;
    const wake = () => {
      if (running || !visible) return;
      running = true;
      then = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        wake();
      },
      { rootMargin: "100px" },
    );
    io.observe(pane);

    layout();
    const loaders = pictures.map((img, i) => {
      const fn = () => {
        upload(i);
        wake();
      };
      img.addEventListener("load", fn);
      return fn;
    });
    // The reveal starts once the pictures and the type are ready, so nothing pops in half drawn.
    Promise.all([document.fonts.ready, ...pictures.map((img) => img.decode().catch(() => undefined))]).then(() => {
      if (disposed) return;
      paintAll();
      items.forEach((_, i) => upload(i));
      born = performance.now();
      wake();
    });
    let timer = 0;
    const ro = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        layout();
        wake();
      }, 80);
    });
    ro.observe(pane);
    wake();

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const b = pane.getBoundingClientRect();
      ptr.tx = e.clientX - b.left - b.width / 2;
      ptr.ty = e.clientY - b.top - b.height / 2;
      if (!ptr.inside) {
        ptr.x = ptr.tx;
        ptr.y = ptr.ty;
      }
      ptr.inside = true;
      wake();
    };
    const onLeave = () => {
      ptr.inside = false;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || e.target !== el) return;
      drag.down = true;
      drag.id = e.pointerId;
      drag.x = e.clientX;
      drag.t = performance.now();
      drag.v = 0;
      drag.vel = 0;
      drag.moved = 0;
      wake();
    };
    const onDrag = (e: PointerEvent) => {
      if (!drag.down || e.pointerId !== drag.id) return;
      const now = performance.now();
      const dx = e.clientX - drag.x;
      drag.moved += Math.abs(dx);
      if (drag.moved > 6 && !pane.hasPointerCapture(e.pointerId)) pane.setPointerCapture(e.pointerId);
      const step = Math.max(1, size.w + gap);
      if (spacer.current && drag.moved > 6) {
        const next = clamp(scrollProgress() - dx / step, 0, n - 1);
        window.scrollTo({ top: scrollStart() + next * SCROLL_DISTANCE_PER_PHOTO, behavior: "instant" });
      } else if (!pinOnScroll) {
        drag.off -= dx / step;
        const v = -dx / step / Math.max(0.008, (now - drag.t) / 1000);
        drag.v += (v - drag.v) * 0.35;
      }
      drag.x = e.clientX;
      drag.t = now;
    };
    const onUp = (e: PointerEvent) => {
      if (!drag.down || e.pointerId !== drag.id) return;
      drag.down = false;
      drag.vel = clamp(drag.v, -6, 6);
      wake();
    };
    // A click opens the panel under the cursor; a tap (no cursor on touch) opens the picture it landed on.
    const onClick = (e: MouseEvent) => {
      if (drag.moved > 6) return;
      let at = hovered;
      if (at < 0) {
        const b = pane.getBoundingClientRect();
        const tx = e.clientX - b.left - b.width / 2;
        const ty = e.clientY - b.top - b.height / 2;
        const top = 15 - size.h / 2 + size.top;
        const hit = hits.find((h) => Math.abs(tx - h.x) < size.w / 2 && ty > top && ty < top + size.img);
        if (hit) at = hit.i;
      }
      if (at < 0) return;
      if (selectPhoto.current) selectPhoto.current(at);
      else if (items[at].href) window.location.assign(items[at].href!);
    };
    const onWheel = (e: WheelEvent) => {
      if (pinOnScroll || !shown || (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? H : 1;
      const distance = (e.deltaX || e.deltaY) * unit;
      drag.vel = 0;
      drag.off += (distance / Math.max(1, size.w + gap)) * 0.9;
      wake();
    };
    if (pinOnScroll) window.addEventListener("scroll", wake, { passive: true });
    const onContextLost = () => {
      visible = false;
      cancelAnimationFrame(raf);
      setReady(false);
    };
    el.addEventListener("webglcontextlost", onContextLost);
    pane.addEventListener("wheel", onWheel, { passive: false });
    pane.addEventListener("pointermove", onMove);
    pane.addEventListener("pointerleave", onLeave);
    pane.addEventListener("pointerdown", onDown);
    pane.addEventListener("pointermove", onDrag);
    pane.addEventListener("pointerup", onUp);
    pane.addEventListener("pointercancel", onUp);
    el.addEventListener("click", onClick);
    return () => {
      disposed = true;
      setReady(false);
      setCurrent(0);
      if (pinOnScroll) window.removeEventListener("scroll", wake);
      el.removeEventListener("webglcontextlost", onContextLost);
      pictures.forEach((img, i) => img.removeEventListener("load", loaders[i]));
      cancelAnimationFrame(raf);
      io.disconnect();
      clearTimeout(timer);
      ro.disconnect();
      pane.removeEventListener("pointermove", onMove);
      pane.removeEventListener("pointerleave", onLeave);
      pane.removeEventListener("wheel", onWheel);
      pane.removeEventListener("pointerdown", onDown);
      pane.removeEventListener("pointermove", onDrag);
      pane.removeEventListener("pointerup", onUp);
      pane.removeEventListener("pointercancel", onUp);
      el.removeEventListener("click", onClick);
      // Free what we made, but keep the context: React's dev double mount hands the same canvas back.
      textures.forEach((t) => gl.deleteTexture(t));
      photos.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(vbo);
      gl.deleteBuffer(ibo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [items, accent, ink, titleWeight, captionWeight, ratio, reduced, pinOnScroll]);

  return (
    <div ref={track} className={`relative ${className}`} role="group" aria-label="Room photos">
      <div ref={stage} className={pinOnScroll ? "sticky top-[clamp(6rem,18svh,9rem)]" : undefined}>
        <div ref={panel} className="relative h-[clamp(17rem,36vw,24rem)] max-h-[calc(100svh_-_11rem)] min-h-48 touch-pan-y overflow-hidden select-none">
          {children}
          <canvas ref={canvas} className={`absolute inset-0 h-full w-full ${ready ? "" : "invisible"}`} aria-hidden="true" />
          {cursor && (
            <div data-cursor aria-hidden="true" className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform" style={{ transform: "scale(0)" }} hidden={!ready}>
              {cursor}
            </div>
          )}
          {!ready && (
            <ul ref={fallback} className="absolute inset-0 flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden touch-auto">
              {items.map((item, index) => (
                <li key={item.image} className="w-[88%] shrink-0 snap-start sm:w-[47%] lg:w-[35%]">
                  <figure className="m-0">
                    <figcaption className="mb-2 text-sm font-medium">{item.title}</figcaption>
                    {onSelect || item.href ? (
                      <button type="button" className="block w-full cursor-zoom-in" onClick={() => activate(index)} aria-label={`View photo: ${item.title}`}>
                        <img src={item.image} alt={item.alt ?? ""} className="aspect-[16/10] max-h-60 w-full rounded-md object-cover" loading="lazy" />
                      </button>
                    ) : (
                      <img src={item.image} alt={item.alt ?? ""} className="aspect-[16/10] max-h-60 w-full rounded-md object-cover" loading="lazy" />
                    )}
                    {item.caption && <p className="mt-2 text-xs text-muted">{item.caption}</p>}
                  </figure>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length > 0 && (
          <div className="mt-4 flex flex-col items-center gap-3">
            <div className="h-px w-full max-w-sm overflow-hidden bg-[var(--color-line)]" aria-hidden="true">
              <div
                className="h-full bg-[var(--color-coral)] transition-[width] duration-700 ease-out"
                style={{ width: `${((current + 1) / items.length) * 100}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <span className="text-[11px] font-medium tracking-[0.14em] tabular-nums text-muted" role="status">
                <span className="text-ink">{String(current + 1).padStart(2, "0")}</span>
                <span className="px-1.5 opacity-60">/</span>
                {String(items.length).padStart(2, "0")}
                <span className="sr-only">. {items[current]?.title}</span>
              </span>
              {ready && (onSelect || items[current]?.href) && (
                <>
                  <span className="h-3 w-px bg-[var(--color-line)]" aria-hidden="true" />
                  <button type="button" className="text-link gap-2 text-[11px]" onClick={() => activate(current)} aria-label={`View photo: ${items[current].title}`}>
                    <Maximize2 size={14} aria-hidden="true" /> View photo
                  </button>
                </>
              )}
              <span className="hidden h-3 w-px bg-[var(--color-line)] sm:block" aria-hidden="true" />
              <span className="hidden text-[11px] text-muted sm:inline">Scroll or drag to explore</span>
            </div>
          </div>
        )}
      </div>
      {pinOnScroll && ready && items.length > 1 && (
        <div ref={spacer} aria-hidden="true" style={{ height: items.length * SCROLL_DISTANCE_PER_PHOTO }} />
      )}
    </div>
  );
}

export default ArcGallery;
