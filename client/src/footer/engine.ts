import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import type { CritterConfig, FooterConfig } from "../../shared/footer-data.js";
import { EYE_ANCHORS, buildShapeGeometry } from "./shapes";

const WORLD_HEIGHT = 10;
const STRANDS_PER_SHAPE = 10000;
const STRAND_WIDTH = 0.016;
const STRAND_LENGTH = 0.19;

type EyePart = {
  white: THREE.Mesh;
  pupil: THREE.Mesh;
  baseX: number;
};

type Body = {
  cfg: CritterConfig;
  group: THREE.Group;
  body: THREE.Mesh;
  fur: THREE.Mesh;
  furMaterial: THREE.ShaderMaterial;
  eyes: THREE.Group;
  eyeParts: EyePart[];
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angular: number;
  squash: number;
  jolt: number;
  blinkAt: number;
  blinkUntil: number;
  dragging: boolean;
  dragOffsetX: number;
  dragOffsetY: number;
  throwVX: number;
  throwVY: number;
  phase: number;
  eyeBaseScale: number;
  disposables: Array<THREE.BufferGeometry | THREE.Material>;
};

export type FuzzyEngine = {
  setConfig: (config: FooterConfig) => void;
  redrop: () => void;
  dispose: () => void;
};

type EngineOptions = {
  autoDrop: boolean;
  onDrop?: () => void;
};

const FUR_VERTEX = /* glsl */ `
  attribute vec3 aOffset;
  attribute vec3 aNormal;
  attribute float aTint;
  attribute float aPhase;
  attribute float aLength;

  uniform float uTime;
  uniform float uWind;
  uniform float uJolt;
  uniform float uWidth;
  uniform float uLength;
  uniform float uPointerStrength;
  uniform float uPointerRadius;
  uniform vec2 uPointer;
  uniform vec3 uRoot;
  uniform vec3 uTip;

  varying vec3 vColor;
  varying float vTint;
  varying float vShade;

  void main() {
    float t = clamp(position.y, 0.0, 1.0);
    vec3 n = normalize(aNormal);
    vec3 up = abs(n.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
    vec3 side = normalize(cross(up, n));

    vec3 trans = aOffset;
    trans += side * (position.x * uWidth * (1.0 - t * 0.66));
    trans += n * (t * uLength * aLength);

    float sway = sin(uTime * 1.7 + aPhase + aOffset.x * 3.1 + aOffset.y * 2.3);
    trans.x += sway * uWind * 0.13 * t * t;
    trans.z += cos(uTime * 1.35 + aPhase * 1.7) * uWind * 0.06 * t * t;

    trans += n * uJolt * 0.17 * t;

    vec2 away = aOffset.xy - uPointer;
    float distanceToPointer = length(away);
    float push = smoothstep(uPointerRadius, 0.0, distanceToPointer) * uPointerStrength;
    trans.xy += normalize(away + vec2(0.0001)) * push * 0.30 * t;
    trans.z -= push * 0.05 * t;

    vColor = mix(uRoot, uTip, t);
    vTint = aTint;
    vShade = max(dot(n, normalize(vec3(0.35, 0.62, 0.72))), 0.0);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(trans, 1.0);
  }
`;

const FUR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vTint;
  varying float vShade;

  void main() {
    vec3 color = vColor * (0.88 + vTint * 0.18) * (0.66 + vShade * 0.44);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

function color(hex: string) {
  return new THREE.Color(hex).convertSRGBToLinear();
}

function makeFur(geometry: THREE.BufferGeometry, cfg: CritterConfig, density: number, disposables: Array<THREE.BufferGeometry | THREE.Material>) {
  const count = Math.max(600, Math.round(STRANDS_PER_SHAPE * density));
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
  const offset = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const tint = new Float32Array(count);
  const phase = new Float32Array(count);
  const length = new Float32Array(count);
  const samplePosition = new THREE.Vector3();
  const sampleNormal = new THREE.Vector3();

  for (let index = 0; index < count; index += 1) {
    sampler.sample(samplePosition, sampleNormal);
    offset[index * 3] = samplePosition.x;
    offset[index * 3 + 1] = samplePosition.y;
    offset[index * 3 + 2] = samplePosition.z;
    normal[index * 3] = sampleNormal.x;
    normal[index * 3 + 1] = sampleNormal.y;
    normal[index * 3 + 2] = sampleNormal.z;
    tint[index] = Math.random();
    phase[index] = Math.random() * Math.PI * 2;
    length[index] = 0.72 + Math.random() * 0.62;
  }

  const base = new THREE.InstancedBufferGeometry();
  base.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    -0.5, 0, 0,
    0.5, 0, 0,
    0.28, 1, 0,
    -0.28, 1, 0,
  ]), 3));
  base.setIndex([0, 1, 2, 0, 2, 3]);
  base.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offset, 3));
  base.setAttribute("aNormal", new THREE.InstancedBufferAttribute(normal, 3));
  base.setAttribute("aTint", new THREE.InstancedBufferAttribute(tint, 1));
  base.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phase, 1));
  base.setAttribute("aLength", new THREE.InstancedBufferAttribute(length, 1));
  base.instanceCount = count;
  base.boundingSphere = geometry.boundingSphere?.clone() ?? new THREE.Sphere(new THREE.Vector3(), 1.4);
  base.boundingSphere.radius += 0.25;

  const material = new THREE.ShaderMaterial({
    vertexShader: FUR_VERTEX,
    fragmentShader: FUR_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uWind: { value: 0.3 },
      uJolt: { value: 0 },
      uWidth: { value: STRAND_WIDTH },
      uLength: { value: STRAND_LENGTH },
      uPointer: { value: new THREE.Vector2(999, 999) },
      uPointerStrength: { value: 0 },
      uPointerRadius: { value: 0.45 },
      uRoot: { value: color(cfg.colors[0]) },
      uTip: { value: color(cfg.colors[1]) },
    },
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(base, material);
  mesh.frustumCulled = false;
  disposables.push(base, material);
  return { mesh, material };
}

function makeEyes(cfg: CritterConfig, geometry: THREE.BufferGeometry, disposables: Array<THREE.BufferGeometry | THREE.Material>) {
  const group = new THREE.Group();
  const anchor = EYE_ANCHORS[cfg.shape];
  const box = geometry.boundingBox ?? new THREE.Box3(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
  group.position.set(0, anchor.y, box.max.z + 0.05);

  const whiteGeometry = new THREE.SphereGeometry(1, 18, 14);
  const pupilGeometry = new THREE.SphereGeometry(1, 14, 10);
  const glintGeometry = new THREE.SphereGeometry(1, 8, 6);
  const whiteMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const pupilMaterial = new THREE.MeshStandardMaterial({ color: 0x101416, roughness: 0.22, metalness: 0.05 });
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(whiteGeometry, pupilGeometry, glintGeometry, whiteMaterial, pupilMaterial, glintMaterial);

  const big = cfg.eyes === "big";
  const dash = cfg.eyes === "dashes";
  const short = cfg.eyes === "short";
  const eyeWidth = dash ? 0.18 : big ? 0.16 : short ? 0.12 : 0.13;
  const eyeHeight = dash ? 0.055 : big ? 0.18 : short ? 0.13 : 0.165;
  const eyeDepth = dash ? 0.085 : 0.12;
  const pupilSize = dash ? 0.03 : big ? 0.075 : 0.06;
  const spread = anchor.x + (big ? 0.035 : 0);
  const parts: EyePart[] = [];

  [-1, 1].forEach((side) => {
    const x = side * spread;
    const white = new THREE.Mesh(whiteGeometry, whiteMaterial);
    white.scale.set(eyeWidth, eyeHeight, eyeDepth);
    white.position.set(x, 0, 0);

    const pupil = new THREE.Mesh(pupilGeometry, pupilMaterial);
    pupil.scale.setScalar(pupilSize);
    pupil.position.set(x, 0, eyeDepth * 0.86);

    const glint = new THREE.Mesh(glintGeometry, glintMaterial);
    glint.scale.setScalar(pupilSize * 0.34);
    glint.position.set(-pupilSize * 0.35, pupilSize * 0.38, pupilSize * 0.9);
    pupil.add(glint);

    group.add(white, pupil);
    parts.push({ white, pupil, baseX: x });
  });

  group.scale.setScalar(anchor.scale);
  return { group, parts, scale: anchor.scale };
}

export function createFuzzyEngine(
  container: HTMLElement,
  initialConfig: FooterConfig,
  options: EngineOptions,
): FuzzyEngine {
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reducedMotion = reducedQuery.matches;
  let config = initialConfig;

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 100);
  camera.position.z = 20;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = "fuzzy-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  const ambient = new THREE.AmbientLight(0xffffff, 1.5);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(4, 8, 10);
  const rim = new THREE.DirectionalLight(0x9be8f2, 1.1);
  rim.position.set(-7, -3, 6);
  scene.add(ambient, key, rim);

  const root = new THREE.Group();
  scene.add(root);

  let worldWidth = 16;
  let baseScale = 0.62;
  let bodies: Body[] = [];
  let dropped = false;
  let disposed = false;
  let raf = 0;
  let lastFrame = performance.now();
  let pointer = new THREE.Vector2(999, 999);
  let pointerStrength = 0;
  let pointerX = 999;
  let pointerY = 999;
  let drag: Body | null = null;
  let pointerDownAt = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastMoveAt = 0;
  let lastMoveX = 0;
  let lastMoveY = 0;
  let audioContext: AudioContext | null = null;
  let lastLandingSound = 0;

  function resize() {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    worldWidth = WORLD_HEIGHT * (width / height);
    camera.left = -worldWidth / 2;
    camera.right = worldWidth / 2;
    camera.top = WORLD_HEIGHT / 2;
    camera.bottom = -WORLD_HEIGHT / 2;
    camera.updateProjectionMatrix();
    baseScale = Math.min(0.66, Math.max(0.38, worldWidth / 26));
    bodies.forEach((body) => {
      body.radius = 0.8 * baseScale * body.cfg.size;
    });
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  function floorY() {
    return -WORLD_HEIGHT / 2 + 2.1;
  }

  function ensureAudio() {
    if (!config.sound) return null;
    if (!audioContext) {
      try {
        audioContext = new AudioContext();
      } catch {
        return null;
      }
    }
    if (audioContext.state === "suspended") void audioContext.resume();
    return audioContext;
  }

  function blip(frequency: number, duration = 0.12, type: OscillatorType = "sine", level = 0.055) {
    const context = ensureAudio();
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(60, frequency * 0.7), context.currentTime + duration);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(level, context.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration + 0.02);
  }

  function landingSound(impact: number) {
    if (!config.sound) return;
    const now = performance.now();
    if (now - lastLandingSound < 90) return;
    lastLandingSound = now;
    blip(90 + Math.min(90, impact * 4), 0.16, "triangle", 0.035);
  }

  function disposeBodies() {
    bodies.forEach((body) => {
      root.remove(body.group);
      body.disposables.forEach((item) => item.dispose());
    });
    bodies = [];
    drag = null;
  }

  function createBody(cfg: CritterConfig, position: { x: number; y: number }) {
    const geometry = buildShapeGeometry(cfg.shape);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: color(cfg.colors[0]),
      roughness: 0.9,
      metalness: 0.02,
    });
    const bodyMesh = new THREE.Mesh(geometry, bodyMaterial);
    bodyMesh.frustumCulled = false;
    const disposables: Array<THREE.BufferGeometry | THREE.Material> = [geometry, bodyMaterial];
    const fur = makeFur(geometry, cfg, config.density, disposables);
    const eyes = makeEyes(cfg, geometry, disposables);

    const group = new THREE.Group();
    group.add(bodyMesh, fur.mesh, eyes.group);
    root.add(group);

    const body: Body = {
      cfg,
      group,
      body: bodyMesh,
      fur: fur.mesh,
      furMaterial: fur.material,
      eyes: eyes.group,
      eyeParts: eyes.parts,
      eyeBaseScale: eyes.scale,
      radius: 0.8 * baseScale * cfg.size,
      x: position.x,
      y: position.y,
      vx: 0,
      vy: 0,
      angle: (Math.random() - 0.5) * 0.5,
      angular: (Math.random() - 0.5) * 0.8,
      squash: 0,
      jolt: 0,
      blinkAt: performance.now() + 1500 + Math.random() * 4000,
      blinkUntil: 0,
      dragging: false,
      dragOffsetX: 0,
      dragOffsetY: 0,
      throwVX: 0,
      throwVY: 0,
      phase: Math.random() * Math.PI * 2,
      disposables,
    };
    group.position.set(body.x, body.y, 0);
    group.rotation.z = body.angle;
    group.scale.setScalar(baseScale * cfg.size);
    bodies.push(body);
  }

  function distribute(dropFromSky: boolean) {
    disposeBodies();
    const count = config.critters.length;
    config.critters.forEach((cfg, index) => {
      const spread = Math.max(0.5, worldWidth - 2);
      const x = count <= 1 ? 0 : -spread / 2 + (spread * index) / (count - 1) + (Math.random() - 0.5) * 0.5;
      const y = dropFromSky ? WORLD_HEIGHT / 2 + 1.5 + Math.random() * 6 : floorY() + 1 + index * 0.3;
      createBody(cfg, { x, y });
    });
    if (!dropFromSky) {
      settle();
    }
  }

  function settle() {
    const floor = floorY();
    const sorted = [...bodies].sort((a, b) => a.radius - b.radius);
    sorted.forEach((body, index) => {
      body.y = floor + body.radius + Math.floor(index / 5) * 0.9;
      body.x = -worldWidth / 2 + 0.8 + ((index * 1.7) % Math.max(1, worldWidth - 1.6));
      body.vx = 0;
      body.vy = 0;
      body.group.position.set(body.x, body.y, 0);
      body.group.scale.setScalar(baseScale * body.cfg.size);
    });
  }

  function drop() {
    dropped = true;
    distribute(true);
    if (reducedMotion) settle();
    blip(220, 0.18, "sine", 0.02);
    options.onDrop?.();
  }

  function redrop() {
    dropped = true;
    distribute(true);
    if (reducedMotion) settle();
    blip(260, 0.16, "sine", 0.025);
  }

  function signature(next: FooterConfig) {
    return JSON.stringify([
      next.density,
      next.critters.map((critter) => [
        critter.id,
        critter.shape,
        critter.colors[0],
        critter.colors[1],
        critter.eyes,
        critter.size,
      ]),
    ]);
  }

  function setConfig(next: FooterConfig) {
    const rebuild = signature(next) !== signature(config);
    config = next;
    if (rebuild) {
      distribute(true);
      if (!dropped) bodies.forEach((body) => { body.group.visible = false; });
      if (reducedMotion) settle();
    }
  }

  function pointerToWorld(clientX: number, clientY: number) {
    const rect = renderer.domElement.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    return { x: (nx * worldWidth) / 2, y: (ny * WORLD_HEIGHT) / 2, nx, ny };
  }

  function hitTest(point: { x: number; y: number }): Body | null {
    let best: Body | null = null;
    let bestDistance = Infinity;
    for (const body of bodies) {
      const distance = Math.hypot(body.x - point.x, body.y - point.y);
      if (distance < body.radius * 1.7 && distance < bestDistance) {
        best = body;
        bestDistance = distance;
      }
    }
    return best;
  }

  function updateCursor() {
    if (drag) renderer.domElement.style.cursor = "grabbing";
    else if (hitTest({ x: pointerX, y: pointerY })) renderer.domElement.style.cursor = "grab";
    else renderer.domElement.style.cursor = "default";
  }

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    const point = pointerToWorld(event.clientX, event.clientY);
    pointerX = point.x;
    pointerY = point.y;
    const body = hitTest(point);
    if (!body) return;
    if (event.pointerType === "mouse") event.preventDefault();
    drag = body;
    body.dragging = true;
    body.dragOffsetX = body.x - point.x;
    body.dragOffsetY = body.y - point.y;
    body.vx = 0;
    body.vy = 0;
    pointerDownAt = performance.now();
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
    lastMoveAt = performance.now();
    lastMoveX = event.clientX;
    lastMoveY = event.clientY;
    renderer.domElement.setPointerCapture(event.pointerId);
    updateCursor();
    blip(330, 0.1, "sine", 0.04);
  }

  function onPointerMove(event: PointerEvent) {
    const point = pointerToWorld(event.clientX, event.clientY);
    pointerX = point.x;
    pointerY = point.y;
    pointerStrength = 0.95;
    pointer.set(point.x, point.y);
    if (drag) {
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveAt) / 1000;
      drag.throwVX = THREE.MathUtils.clamp((event.clientX - lastMoveX) / dt * 0.5, -32, 32);
      drag.throwVY = THREE.MathUtils.clamp(-(event.clientY - lastMoveY) / dt * 0.5, -32, 32);
      lastMoveAt = now;
      lastMoveX = event.clientX;
      lastMoveY = event.clientY;
      drag.x = THREE.MathUtils.clamp(point.x + drag.dragOffsetX, -worldWidth / 2 + drag.radius, worldWidth / 2 - drag.radius);
      drag.y = point.y + drag.dragOffsetY;
    } else {
      updateCursor();
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (drag) {
      const body = drag;
      const now = performance.now();
      const quick = now - pointerDownAt < 260 && Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY) < 8;
      body.dragging = false;
      if (quick) {
        body.vy = 10 + Math.random() * 5;
        body.angular += (Math.random() - 0.5) * 8;
        blip(500 + Math.random() * 180, 0.12, "sine", 0.05);
      } else {
        body.vx = body.throwVX;
        body.vy = body.throwVY;
      }
      drag = null;
    }
    pointerStrength = 0;
    updateCursor();
  }

  function onPointerLeave() {
    pointerStrength = 0;
    pointer.set(999, 999);
    if (!drag) renderer.domElement.style.cursor = "default";
  }

  renderer.domElement.addEventListener("pointerdown", onPointerDown);
  renderer.domElement.addEventListener("pointermove", onPointerMove);
  renderer.domElement.addEventListener("pointerup", onPointerUp);
  renderer.domElement.addEventListener("pointercancel", onPointerUp);
  renderer.domElement.addEventListener("pointerleave", onPointerLeave);

  function step(dt: number, time: number) {
    if (reducedMotion) {
      if (!dropped) return;
      bodies.forEach((body) => {
        body.group.position.set(body.x, body.y, 0);
        body.group.rotation.z = body.angle;
        body.group.scale.setScalar(baseScale * body.cfg.size);
        body.furMaterial.uniforms.uTime.value = 0;
        body.furMaterial.uniforms.uWind.value = 0;
        body.furMaterial.uniforms.uJolt.value = 0;
        body.furMaterial.uniforms.uPointerStrength.value = 0;
      });
      return;
    }

    const floor = floorY();
    const gravity = config.gravity * 0.022;
    const wind = config.wind * 2.4;
    const wall = worldWidth / 2;

    bodies.forEach((body) => {
      if (body.dragging) {
        body.vx = 0;
        body.vy = 0;
      } else {
        body.vy -= gravity * dt;
        body.vx += Math.sin(time * 0.75 + body.phase) * wind * dt;
        body.x += body.vx * dt;
        body.y += body.vy * dt;
      }
      body.angle += body.angular * dt;
      body.angular *= 1 - Math.min(0.9, dt * 1.2);

      if (body.y - body.radius < floor) {
        body.y = floor + body.radius;
        const impact = Math.max(0, -body.vy);
        if (impact > 0.8) {
          body.vy = impact * config.bounce;
          body.vx *= 0.9;
          body.squash = Math.min(0.38, impact * 0.024);
          body.jolt = Math.min(1.2, impact * 0.075);
          body.angular += (Math.random() - 0.5) * impact * 0.2;
          if (impact > 4) landingSound(impact);
        } else {
          body.vy = 0;
          body.vx *= 1 - Math.min(0.9, dt * 3);
        }
        if (config.idleHops && !reducedMotion && body.y <= floor + body.radius + 0.02 && Math.random() < dt * 0.22) {
          body.vy = 5 + Math.random() * 4;
          body.angular += (Math.random() - 0.5) * 4;
        }
      }

      if (body.x - body.radius < -wall) {
        body.x = -wall + body.radius;
        body.vx = Math.abs(body.vx) * config.bounce;
      } else if (body.x + body.radius > wall) {
        body.x = wall - body.radius;
        body.vx = -Math.abs(body.vx) * config.bounce;
      }

      body.squash += (0 - body.squash) * Math.min(1, dt * 9);
      body.jolt *= Math.exp(-dt * 7);

      const scale = baseScale * body.cfg.size;
      body.group.position.set(body.x, body.y, 0);
      body.group.rotation.z = body.angle;
      body.group.scale.set(scale * (1 + body.squash * 0.75), scale * (1 - body.squash * 0.62), scale);

      body.furMaterial.uniforms.uTime.value = time;
      body.furMaterial.uniforms.uWind.value = config.wind;
      body.furMaterial.uniforms.uJolt.value = body.jolt;
      // The fur shader works in the body's local space, so translate the
      // pointer back into local coordinates before parting the strands.
      body.furMaterial.uniforms.uPointer.value.set(
        (pointer.x - body.x) / scale,
        (pointer.y - body.y) / scale,
      );
      body.furMaterial.uniforms.uPointerStrength.value = body.dragging ? 0.3 : pointerStrength;

      const blink = time * 1000 > body.blinkAt;
      if (blink) {
        body.blinkUntil = time * 1000 + 130;
        body.blinkAt = time * 1000 + 2400 + Math.random() * 3600;
      }
      const blinking = time * 1000 < body.blinkUntil ? 0.14 : 1;
      const eyeTarget = body.eyeBaseScale * blinking;
      body.eyes.scale.y += (eyeTarget - body.eyes.scale.y) * Math.min(1, dt * 26);
      const gazeX = THREE.MathUtils.clamp((pointer.x - body.x) / (scale * 2.2), -1, 1);
      const gazeY = THREE.MathUtils.clamp((pointer.y - body.y) / (scale * 2.2), -1, 1);
      body.eyeParts.forEach((part) => {
        part.pupil.position.x = part.baseX + gazeX * 0.03;
        part.pupil.position.y = gazeY * 0.03;
      });
    });

    // Soft circle collisions between critters.
    for (let i = 0; i < bodies.length; i += 1) {
      for (let j = i + 1; j < bodies.length; j += 1) {
        const a = bodies[i];
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        const minimum = a.radius + b.radius;
        if (distance > 0 && distance < minimum) {
          const overlap = (minimum - distance) / 2;
          const nx = dx / distance;
          const ny = dy / distance;
          if (!a.dragging) {
            a.x -= nx * overlap;
            a.y -= ny * overlap;
          }
          if (!b.dragging) {
            b.x += nx * overlap;
            b.y += ny * overlap;
          }
          const relative = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relative < 0) {
            const impulse = -relative * (1 + config.bounce) * 0.5;
            if (!a.dragging) {
              a.vx -= impulse * nx;
              a.vy -= impulse * ny;
            }
            if (!b.dragging) {
              b.vx += impulse * nx;
              b.vy += impulse * ny;
            }
          }
        }
      }
    }
  }

  function frame(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    if (!dropped) {
      renderer.render(scene, camera);
      return;
    }
    step(dt, now / 1000);
    renderer.render(scene, camera);
  }

  distribute(false);
  bodies.forEach((body) => { body.group.visible = false; });

  const intersectionObserver = new IntersectionObserver((entries) => {
    if (dropped) return;
    if (entries.some((entry) => entry.isIntersecting)) {
      intersectionObserver.disconnect();
      bodies.forEach((body) => { body.group.visible = true; });
      drop();
    }
  }, { threshold: 0.12 });

  if (options.autoDrop) {
    bodies.forEach((body) => { body.group.visible = true; });
    drop();
  } else {
    intersectionObserver.observe(container);
  }

  const onMotionChange = (event: MediaQueryListEvent) => {
    reducedMotion = event.matches;
    if (reducedMotion) settle();
  };
  reducedQuery.addEventListener("change", onMotionChange);

  raf = requestAnimationFrame(frame);

  return {
    setConfig,
    redrop,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      reducedQuery.removeEventListener("change", onMotionChange);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointercancel", onPointerUp);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      disposeBodies();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      audioContext?.close();
    },
  };
}
