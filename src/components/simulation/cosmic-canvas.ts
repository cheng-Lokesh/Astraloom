import { cosmicDuration, pairKey, type CosmicScene } from "./cosmic-scene";

type Point = { key: string; x: number; y: number; z: number };
type Star = Point & { size: number };
type Screen = { x: number; y: number; d: number; scale: number };
type Settings = { playing: boolean; orbit: boolean; bubbles: boolean; hiddenOnly: boolean; speed: number; reduced: boolean };
type Camera = { yaw: number; pitch: number; distance: number; x: number; y: number; focus: Point };
const origin = { key: "", x: 0, y: 0, z: 0 };
const palette = { light: "#eed197", core: "#fff8e6", blue: "#92acd9", ink: "#f6f2ea" };
const initialCamera = (): Camera => ({ yaw: -0.22, pitch: 0.26, distance: 940, x: 0, y: 0, focus: origin });
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function makeStars(count: number, near: number, far: number, seed: number): Star[] {
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  return Array.from({ length: count }, (_, index) => {
    const y = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = near + random() ** 0.66 * (far - near);
    const plane = Math.sqrt(1 - y * y);
    return { key: `star-${index}`, x: radius * plane * Math.cos(angle), y: radius * y * 0.68,
      z: radius * plane * Math.sin(angle), size: 0.36 + random() * 1.1 };
  });
}

const background = makeStars(1400, 1100, 2500, 24681);
const foreground = makeStars(950, 35, 690, 19811);
const clouds = [
  { x: -380, y: -210, z: -290, r: 510, color: "#30497a39" },
  { x: 380, y: 130, z: 220, r: 420, color: "#9f795226" },
  { x: -250, y: 230, z: 220, r: 370, color: "#354d7930" },
  { x: 250, y: -280, z: -320, r: 420, color: "#41517c2a" },
];

function placePeople(scene: CosmicScene) {
  return scene.people.map((person, index) => {
    if (!index) return { ...person, ...origin, key: person.key };
    const angle = index * 2.399963;
    const radius = 168 + ((index * 83) % 210);
    return { ...person, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * 0.73,
      z: ((index * 101) % 360) - 180 };
  });
}

function buildMesh(points: Point[], born: Map<string, number>) {
  const links = new Map<string, { from: Point; to: Point; at: number }>();
  const lit = new Set<Star>();
  function add(from: Point, to: Point, at: number) {
    const key = pairKey(from.key, to.key);
    if (key && !links.has(key)) links.set(key, { from, to, at });
  }
  const distance = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
  for (const point of points) {
    const at = born.get(point.key);
    if (at === undefined) continue;
    const batch = [...foreground].sort((a, b) => distance(a, point) - distance(b, point)).slice(0, 36);
    batch.forEach((star, index) => {
      const time = at + index * 0.028;
      add(point, star, time);
      batch.filter((peer) => peer !== star).sort((a, b) => distance(a, star) - distance(b, star))
        .slice(0, 3).forEach((peer) => add(star, peer, time + 0.22));
      const bridge = Array.from(lit).find((peer) => distance(peer, star) > 90 ** 2 && distance(peer, star) < 240 ** 2);
      if (bridge && index % 3 === 0) add(star, bridge, time + 0.48);
      lit.add(star);
    });
  }
  return Array.from(links.values());
}

export function mountCosmicCanvas(canvas: HTMLCanvasElement, callout: HTMLDivElement, scene: CosmicScene,
  onTime: (time: number) => void, onFocus: (key: string) => void) {
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return null;
  const people = placePeople(scene);
  const byKey = new Map(people.map((point) => [point.key, point]));
  const born = new Map<string, number>();
  if (people[0]) born.set(people[0].key, 0);
  for (const event of scene.events) {
    for (const key of [...event.people, ...event.links.flat()]) if (!born.has(key)) born.set(key, event.at);
  }
  const mesh = buildMesh(people, born);
  const duration = cosmicDuration(scene);
  let w = 0, h = 0, time = 0, lastFrame = 0, lastUpdate = 0, frame = 0;
  let visible = true;
  let dirty = true, selected = people[0]?.key, camera = initialCamera();
  let settings: Settings = { playing: false, orbit: false, bubbles: true, hiddenOnly: false, speed: 1, reduced: false };
  let aim = initialCamera();
  let drag: { x: number; y: number; moved: number; pan: boolean; id: number } | null = null;
  let projected = new Map<string, Screen>();

  const resize = new ResizeObserver(() => {
    const bounds = canvas.getBoundingClientRect();
    w = bounds.width;
    h = bounds.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dirty = true;
  });
  resize.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    dirty = true;
  });
  visibility.observe(canvas);

  function draw(context: CanvasRenderingContext2D, timestamp: number) {
    const sy = Math.sin(camera.yaw), cy = Math.cos(camera.yaw);
    const sp = Math.sin(camera.pitch), cp = Math.cos(camera.pitch);
    function project(p: Pick<Point, "x" | "y" | "z">): Screen | null {
      const x = p.x - camera.focus.x, y = p.y - camera.focus.y, z = p.z - camera.focus.z;
      const rz = x * sy + z * cy;
      const depth = y * sp + rz * cp + camera.distance;
      if (depth < 38) return null;
      const scale = clamp(Math.min(w, h) * 1.46, 460, 850) / depth;
      return { x: w / 2 + camera.x + (x * cy - z * sy) * scale,
        y: h / 2 + camera.y + (y * cp - rz * sp) * scale, d: depth, scale };
    }
    context.fillStyle = "#050711";
    context.fillRect(0, 0, w, h);
    for (const cloud of clouds) {
      const p = project(cloud);
      if (!p) continue;
      const r = cloud.r * p.scale;
      const fog = context.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      fog.addColorStop(0, cloud.color);
      fog.addColorStop(1, "#05071100");
      context.fillStyle = fog;
      context.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    context.strokeStyle = "#92acd929";
    context.lineWidth = 0.7;
    for (const radius of [176, 290, 420, 576]) {
      context.beginPath();
      let start = true;
      for (let index = 0; index <= 96; index++) {
        const angle = index * Math.PI / 48;
        const p = project({ x: Math.cos(angle) * radius, y: 0, z: Math.sin(angle) * radius });
        if (!p) { start = true; continue; }
        if (start) context.moveTo(p.x, p.y);
        else context.lineTo(p.x, p.y);
        start = false;
      }
      context.stroke();
    }
    projected = new Map();
    for (const group of [background, foreground]) {
      context.fillStyle = group === background ? palette.ink : palette.blue;
      const blinking = !settings.reduced && settings.playing;
      group.forEach((star, index) => {
        const p = project(star);
        if (!p || p.x < 0 || p.x > w || p.y < 0 || p.y > h) return;
        const r = clamp(star.size * p.scale, 0.4, 1.8);
        context.globalAlpha = group === foreground ? 0.28 : 0.48;
        if (blinking && index % 13 === 0) context.globalAlpha *= 0.72 + Math.sin(timestamp * 0.001 + index) * 0.27;
        context.fillRect(p.x, p.y, r, r);
        if (group === foreground) projected.set(star.key, p);
      });
    }
    for (const person of people) {
      const p = project(person);
      if (p) projected.set(person.key, p);
    }
    context.globalAlpha = 1;
    function trace(a: Screen, b: Screen, progress: number, bend = 0) {
      const x = a.x + (b.x - a.x) * progress, y = a.y + (b.y - a.y) * progress;
      context.moveTo(a.x, a.y);
      context.quadraticCurveTo((a.x + x) / 2, (a.y + y) / 2 - bend * progress, x, y);
    }
    context.beginPath();
    context.strokeStyle = "#92acd930";
    context.lineWidth = 0.65;
    for (const link of mesh) {
      if (link.at > time) continue;
      const a = projected.get(link.from.key), b = projected.get(link.to.key);
      if (a && b) trace(a, b, clamp((time - link.at) / 0.65, 0, 1), 6);
    }
    context.stroke();

    const links = new Map<string, { a: string; b: string; at: number }>();
    let current: CosmicScene["events"][number] | undefined;
    for (const event of scene.events) {
      if (event.at > time || (settings.hiddenOnly && !event.hidden)) continue;
      current = event;
      for (const [a, b] of event.links) {
        const key = pairKey(a, b);
        if (key) links.set(key, { a, b, at: event.at });
      }
    }
    for (const link of links.values()) {
      const a = projected.get(link.a), b = projected.get(link.b);
      if (!a || !b) continue;
      const progress = clamp((time - link.at) / 0.55, 0.04, 1);
      const fresh = time - link.at < 1.4;
      context.beginPath();
      trace(a, b, progress, 20);
      context.strokeStyle = fresh ? palette.light : "#eed1978d";
      context.lineWidth = fresh ? 1.45 : 0.85;
      context.stroke();
    }

    for (const person of people) {
      const p = projected.get(person.key);
      if (!p || time < (born.get(person.key) ?? Infinity)) continue;
      const focused = person.key === selected;
      const active = current?.people.includes(person.key);
      const r = focused ? 4.5 : 3;
      const glow = context.createRadialGradient(p.x, p.y, 0, p.x, p.y, focused ? 32 : 18);
      glow.addColorStop(0, focused || active ? "#eed197b8" : "#92acd983");
      glow.addColorStop(1, "#05071100");
      context.fillStyle = glow;
      context.fillRect(p.x - 32, p.y - 32, 64, 64);
      context.beginPath();
      context.arc(p.x, p.y, r, 0, Math.PI * 2);
      context.fillStyle = active || focused ? palette.core : palette.blue;
      context.fill();
      if (focused) {
        context.beginPath();
        context.arc(p.x, p.y, 16, 0, Math.PI * 2);
        context.setLineDash([2, 5]);
        context.strokeStyle = palette.light;
        context.stroke();
        context.setLineDash([]);
      }
      context.fillStyle = palette.ink;
      context.font = "13px Optima, PingFang SC, sans-serif";
      context.textAlign = "center";
      if (p.x > 8 && p.x < w - 8 && p.y > 5 && p.y < h - 5) {
        const labelMax = Math.min(136, w * 0.44);
        const halfLabel = Math.min(labelMax, context.measureText(person.label).width) / 2;
        context.fillText(person.label, clamp(p.x, halfLabel + 10, w - halfLabel - 10),
          clamp(p.y + (focused ? 32 : 20), 42, h - 12), labelMax);
      }
    }

    const anchor = current && projected.get(current.people.find((key) => key !== people[0]?.key) ?? current.people[0]);
    callout.hidden = !settings.bubbles || !anchor || !current || time - current.at > 2.65;
    if (!callout.hidden && anchor && current) {
      if (callout.textContent !== current.label) callout.textContent = current.label;
      callout.style.left = `${clamp(anchor.x, 65, Math.max(65, w - Math.min(238, w * 0.65) - 12))}px`;
      callout.style.top = `${clamp(anchor.y - 76, 80, Math.max(80, h - 136))}px`;
    }
  }

  function tick(timestamp: number) {
    frame = requestAnimationFrame(tick);
    const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
    lastFrame = timestamp;
    if (!visible) return;
    if (settings.playing && time < duration) {
      time = Math.min(duration, time + dt * settings.speed);
      dirty = true;
      if (timestamp - lastUpdate > 80 || time >= duration) { onTime(time); lastUpdate = timestamp; }
    }
    if (settings.orbit && !settings.reduced) aim.yaw += dt * 0.2;
    function ease(prev: number, next: number) {
      if (Math.abs(prev - next) < 0.002) return next;
      dirty = true;
      return settings.reduced ? next : prev + (next - prev) * (1 - Math.exp(-13 * Math.max(dt, 0.016)));
    }
    camera = { yaw: ease(camera.yaw, aim.yaw), pitch: ease(camera.pitch, aim.pitch),
      distance: ease(camera.distance, aim.distance), x: aim.x, y: aim.y, focus: {
        key: aim.focus.key, x: ease(camera.focus.x, aim.focus.x), y: ease(camera.focus.y, aim.focus.y), z: ease(camera.focus.z, aim.focus.z),
      } };
    if (dirty && w && h && ctx) { draw(ctx, timestamp); dirty = false; }
  }

  function zoom(factor: number) { aim.distance = clamp(aim.distance * factor, 220, 1950); dirty = true; }
  function focus(key: string) {
    const point = byKey.get(key);
    if (!point) return;
    selected = key;
    aim = { ...aim, x: 0, y: 0, focus: point, distance: key === people[0]?.key ? 940 : 570 };
    dirty = true;
    onFocus(key);
  }
  function pointerDown(event: PointerEvent) {
    if (event.button !== 0 && event.button !== 2) return;
    drag = { x: event.clientX, y: event.clientY, pan: event.button === 2 || event.shiftKey, id: event.pointerId, moved: 0 };
    canvas.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (drag.pan) { aim.x += dx; aim.y += dy; }
    else { aim.yaw += dx * 0.006; aim.pitch = clamp(aim.pitch + dy * 0.005, -1.36, 1.36); }
    dirty = true;
  }
  function pointerUp(event: PointerEvent) {
    if (!drag || drag.id !== event.pointerId) return;
    const click = drag.moved < 6 && !drag.pan && event.type === "pointerup";
    drag = null;
    if (!click) return;
    const bounds = canvas.getBoundingClientRect();
    const candidates = people.flatMap((person) => {
      const p = projected.get(person.key);
      if (!p || time < (born.get(person.key) ?? Infinity)) return [];
      return [{ key: person.key, distance: Math.hypot(p.x - event.clientX + bounds.left, p.y - event.clientY + bounds.top) }];
    }).sort((a, b) => a.distance - b.distance);
    if (candidates[0]?.distance < 23) focus(candidates[0].key);
  }
  const wheel = (event: WheelEvent) => { event.preventDefault(); zoom(event.deltaY < 0 ? 0.89 : 1.12); };
  const contextMenu = (event: MouseEvent) => event.preventDefault();
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointermove", pointerMove);
  canvas.addEventListener("pointerup", pointerUp);
  canvas.addEventListener("pointercancel", pointerUp);
  canvas.addEventListener("wheel", wheel, { passive: false });
  canvas.addEventListener("contextmenu", contextMenu);
  frame = requestAnimationFrame(tick);
  return {
    update(next: Settings) { settings = next; dirty = true; },
    seek(value: number) { time = clamp(value, 0, duration); onTime(time); dirty = true; },
    focus,
    zoom,
    reset() { aim = initialCamera(); selected = people[0]?.key; dirty = true; },
    top() { aim.pitch = 1.24; aim.distance = 1050; dirty = true; },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointermove", pointerMove);
      canvas.removeEventListener("pointerup", pointerUp);
      canvas.removeEventListener("pointercancel", pointerUp);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("contextmenu", contextMenu);
      callout.hidden = true;
    },
  };
}
