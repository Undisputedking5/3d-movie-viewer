"use client";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Hall } from "@/lib/types";
import { EYE_HEIGHT, findSeat, hallHalfWidth, rowSeatWidth, screenCentreY, seatId, seatPose } from "@/lib/geometry";

export interface Cinema3DViewerProps {
  hall: Hall;
  /** YouTube id of the trailer to play on the screen. */
  trailerId?: string | null;
  trailerOn?: boolean;
  muted?: boolean;
  picked: Set<string>;
  recommended: Set<string>;
  focus: string | null;
  onSeatClick: (id: string) => void;
}

const COLORS = {
  booked: new THREE.Color("#3b4557"),
  available: new THREE.Color("#10b981"),
  vip: new THREE.Color("#14b8a6"),
  couple: new THREE.Color("#2dd4bf"),
  recommended: new THREE.Color("#22d3ee"),
  picked: new THREE.Color("#f59e0b"),
  focus: new THREE.Color("#fde047"),
};

interface SeatInstance {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  tier: string;
  status: string;
}

function useSeatInstances(hall: Hall) {
  return useMemo(() => {
    const out: SeatInstance[] = [];
    hall.rows.forEach((row, i) => {
      const w = rowSeatWidth(hall, row);
      for (const s of row.seats) {
        if (s.number == null) continue;
        const p = seatPose(hall, i, s);
        out.push({ id: seatId(row.label, s.number), x: p.x, y: p.floorY, z: p.z, width: w * (s.span ?? 1), tier: row.tier, status: s.status });
      }
    });
    return out;
  }, [hall]);
}

/** One merged chair mesh, 1m wide (scaled per instance), facing the screen (-z). */
function makeChairGeometry() {
  const parts = [
    new THREE.BoxGeometry(0.86, 0.14, 0.5).translate(0, 0.44, 0.02), // cushion
    new THREE.BoxGeometry(0.86, 0.66, 0.1).translate(0, 0.78, 0.28).rotateX(0), // backrest
    new THREE.BoxGeometry(0.07, 0.24, 0.52).translate(-0.46, 0.6, 0.03), // arm L
    new THREE.BoxGeometry(0.07, 0.24, 0.52).translate(0.46, 0.6, 0.03), // arm R
    new THREE.BoxGeometry(0.6, 0.36, 0.3).translate(0, 0.18, 0.08), // base
  ];
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}

const Seats = memo(function Seats({ hall, picked, recommended, focus, onSeatClick }: Cinema3DViewerProps) {
  const seats = useSeatInstances(hall);
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const geometry = useMemo(() => makeChairGeometry(), []);
  const [hover, setHover] = useState<number | null>(null);
  const colorArray = useMemo(() => new Float32Array(seats.length * 3), [seats.length]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    seats.forEach((s, i) => {
      v.set(s.x, s.y, s.z);
      // Couple sofas get a lower, deeper look by scaling only width
      sc.set(s.width * 0.96, s.tier === "VIP" ? 1.08 : 1, s.tier === "VIP" ? 1.15 : 1);
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [seats]);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const c = new THREE.Color();
    seats.forEach((s, i) => {
      if (s.id === focus) c.copy(COLORS.focus);
      else if (picked.has(s.id)) c.copy(COLORS.picked);
      else if (s.status === "booked") c.copy(COLORS.booked);
      else if (recommended.has(s.id)) c.copy(COLORS.recommended);
      else c.copy(s.tier === "VIP" ? COLORS.vip : s.tier === "Couple" ? COLORS.couple : COLORS.available);
      if (i === hover) c.offsetHSL(0, 0, 0.12);
      c.toArray(colorArray, i * 3);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [seats, picked, recommended, focus, hover, colorArray]);

  const hovered = hover != null ? seats[hover] : null;

  return (
    <>
      <instancedMesh
        ref={meshRef}
        args={[geometry, undefined, seats.length]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 6 || e.instanceId == null) return; // was a drag, not a click
          onSeatClick(seats[e.instanceId].id);
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (e.instanceId != null && e.instanceId !== hover) setHover(e.instanceId);
        }}
        onPointerOut={() => setHover(null)}
      >
        <instancedBufferAttribute attach="instanceColor" args={[colorArray, 3]} />
        <meshStandardMaterial roughness={0.65} metalness={0.05} />
      </instancedMesh>
      {hovered && hovered.id !== focus && (
        <Html position={[hovered.x, hovered.y + 1.3, hovered.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-md bg-black/80 px-2 py-0.5 font-mono text-xs text-white">
            {hovered.id.replace(":", "")}
            {hovered.status === "booked" ? " · booked" : ""}
          </div>
        </Html>
      )}
    </>
  );
});

function labelTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(15,23,42,0.85)";
  ctx.beginPath();
  ctx.roundRect(14, 14, 100, 100, 22);
  ctx.fill();
  ctx.strokeStyle = "rgba(103,232,249,0.6)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#e2e8f0";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function RowLabels({ hall }: { hall: Hall }) {
  const labels = useMemo(
    () =>
      hall.rows.map((row, i) => {
        const w = rowSeatWidth(hall, row);
        const real = row.seats.filter((s) => s.number != null);
        const minX = Math.min(...real.map((s) => s.xOffset - ((s.span ?? 1) * w) / 2));
        const maxX = Math.max(...real.map((s) => s.xOffset + ((s.span ?? 1) * w) / 2));
        const pose = seatPose(hall, i, real[0]);
        return { label: row.label, minX, maxX, y: pose.floorY, z: pose.z, tex: labelTexture(row.label) };
      }),
    [hall],
  );
  useEffect(() => () => labels.forEach((l) => l.tex.dispose()), [labels]);
  return (
    <>
      {labels.map((l) =>
        [l.minX - 0.45, l.maxX + 0.45].map((x) => (
          <sprite key={`${l.label}${x}`} position={[x, l.y + 0.35, l.z - 0.1]} scale={[0.42, 0.42, 1]}>
            <spriteMaterial map={l.tex} transparent depthWrite={false} />
          </sprite>
        )),
      )}
    </>
  );
}

const screenVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

// Animated test frame: SMPTE-like bars, a centre target, safe-area guides and a slow scan sweep.
const screenFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  float line(float d, float w) { return 1.0 - smoothstep(0.0, w, abs(d)); }
  void main() {
    vec2 uv = vUv;
    vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
    vec3 col = mix(vec3(0.02, 0.05, 0.10), vec3(0.04, 0.10, 0.18), uv.y);

    // colour bars band
    if (uv.y > 0.38 && uv.y < 0.62) {
      float i = floor(uv.x * 7.0);
      vec3 bars[7];
      bars[0] = vec3(0.75); bars[1] = vec3(0.75,0.75,0.0); bars[2] = vec3(0.0,0.75,0.75);
      bars[3] = vec3(0.0,0.75,0.0); bars[4] = vec3(0.75,0.0,0.75); bars[5] = vec3(0.75,0.0,0.0);
      bars[6] = vec3(0.0,0.0,0.75);
      for (int k = 0; k < 7; k++) if (float(k) == i) col = bars[k] * 0.55;
    }
    // fine grid
    vec2 g = abs(fract(p * 8.0) - 0.5);
    col += vec3(0.25, 0.6, 0.7) * 0.10 * (line(g.x, 0.02) + line(g.y, 0.02));
    // centre target
    float r = length(p);
    col += vec3(0.6, 0.95, 1.0) * (line(r - 0.32, 0.004) + line(r - 0.16, 0.003)) * 0.9;
    col += vec3(0.6, 0.95, 1.0) * (line(p.x, 0.002) * step(r, 0.36) + line(p.y, 0.002) * step(r, 0.36)) * 0.8;
    // safe-area guides (90% / 80%)
    vec2 a = abs(uv - 0.5);
    float safe90 = line(max(a.x, a.y * 1.0) - 0.45, 0.002);
    float safe80 = line(max(a.x, a.y) - 0.40, 0.0015);
    col += vec3(1.0, 0.75, 0.25) * (safe90 * 0.7 + safe80 * 0.35);
    // corner ticks
    col += vec3(0.9) * line(a.x - 0.495, 0.004) * step(0.45, a.y);
    col += vec3(0.9) * line(a.y - 0.49, 0.006) * step(0.45, a.x);
    // scanning sweep
    float sweep = fract(uTime * 0.08);
    col += vec3(0.2, 0.8, 1.0) * 0.25 * exp(-pow((uv.x - sweep) * 60.0, 2.0));
    // pulse in the centre
    col += vec3(0.95, 0.7, 0.2) * 0.35 * (1.0 - smoothstep(0.0, 0.03 + 0.01 * sin(uTime * 2.0), r));
    // vignette
    col *= 0.85 + 0.15 * (1.0 - r);
    gl_FragColor = vec4(col * 1.15, 1.0);
  }
`;

function Screen({ hall }: { hall: Hall }) {
  const d = hall.dimensions;
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(d.screenWidthMeters, d.screenHeightMeters, 64, 1);
    if (d.screenCurvature > 0) {
      const theta = (d.screenCurvature * Math.PI) / 180;
      const R = d.screenWidthMeters / theta;
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const a = pos.getX(i) / R;
        pos.setX(i, R * Math.sin(a));
        pos.setZ(i, R * (1 - Math.cos(a))); // edges bow towards the audience
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
    }
    return g;
  }, [d.screenWidthMeters, d.screenHeightMeters, d.screenCurvature]);
  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uAspect: { value: d.screenWidthMeters / d.screenHeightMeters } }),
    [d.screenWidthMeters, d.screenHeightMeters],
  );
  useFrame((_, dt) => {
    if (matRef.current) matRef.current.uniforms.uTime.value += dt;
  });
  const cy = screenCentreY(hall);
  return (
    <group position={[0, cy, 0]}>
      <mesh geometry={geometry}>
        <shaderMaterial ref={matRef} vertexShader={screenVertex} fragmentShader={screenFragment} uniforms={uniforms} toneMapped={false} />
      </mesh>
      {/* masking frame */}
      <mesh position={[0, 0, -0.05]}>
        <planeGeometry args={[d.screenWidthMeters + 0.8, d.screenHeightMeters + 0.8]} />
        <meshBasicMaterial color="#020203" />
      </mesh>
      <pointLight position={[0, 0, 3]} intensity={18} distance={30} color="#7dd3fc" decay={1.4} />
    </group>
  );
}

/** CSS pixels per metre for drei <Html transform> at the default distanceFactor (10 / 400 m per px). */
const HTML_PX_PER_M = 40;

/**
 * The trailer is a YouTube iframe placed on the screen plane with CSS 3D transforms.
 * (A cross-origin video can't be used as a WebGL texture, so the iframe floats exactly over the screen mesh.)
 */
function TrailerOnScreen({ hall, videoId, muted }: { hall: Hall; videoId: string; muted: boolean }) {
  const d = hall.dimensions;
  const ref = useRef<HTMLIFrameElement>(null);
  const w = Math.round(d.screenWidthMeters * HTML_PX_PER_M);
  const h = Math.round(d.screenHeightMeters * HTML_PX_PER_M);
  const send = (func: string) =>
    ref.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
  useEffect(() => {
    send(muted ? "mute" : "unMute");
  }, [muted]);
  // drei's <Html> loses its content if it mounts before the canvas finishes wiring events, so mount it a beat later.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(t);
  }, []);
  if (!ready) return null;
  const src =
    `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&controls=0&loop=1&playlist=${videoId}` +
    `&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&enablejsapi=1`;
  return (
    <Html
      transform
      pointerEvents="none"
      position={[0, screenCentreY(hall), 0.03]}
      zIndexRange={[5, 0]}
      style={{ width: w, height: h, pointerEvents: "none", background: "#000" }}
    >
      <iframe
        ref={ref}
        src={src}
        width={w}
        height={h}
        title="Trailer"
        allow="autoplay; encrypted-media"
        style={{ border: 0, pointerEvents: "none", display: "block" }}
        onLoad={() => setTimeout(() => send(muted ? "mute" : "unMute"), 600)}
      />
    </Html>
  );
}

function Room({ hall }: { hall: Hall }) {
  const d = hall.dimensions;
  const half = hallHalfWidth(hall) + 1.4;
  const n = hall.rows.length;
  const zFirst = d.distanceFirstRowMeters;
  const zLast = zFirst + (n - 1) * d.rowSpacingMeters;
  const zBack = zLast + d.rowSpacingMeters / 2 + 1.2;
  const topRow = (n - 1) * d.rowRiseMeters;
  const ceil = Math.max(d.screenBottomHeightMeters + d.screenHeightMeters + 1.6, topRow + 3.6);
  const len = zBack + 1.5;
  const zMid = len / 2 - 1.5;

  const aisleXs = useMemo(() => {
    const xs = new Set<number>();
    hall.rows.forEach((r) => r.seats.forEach((s) => s.status === "aisle_gap" && xs.add(Math.round(s.xOffset * 10) / 10)));
    return [...xs];
  }, [hall]);

  const sconceZs = useMemo(() => {
    const out: number[] = [];
    for (let z = 2; z < zBack - 1; z += 3.2) out.push(z);
    return out;
  }, [zBack]);

  return (
    <group>
      {/* front floor */}
      <mesh position={[0, -0.25, (zFirst - d.rowSpacingMeters / 2 - 1.5) / 2]} receiveShadow>
        <boxGeometry args={[half * 2, 0.5, zFirst - d.rowSpacingMeters / 2 + 1.5]} />
        <meshStandardMaterial color="#141221" roughness={0.95} />
      </mesh>
      {/* stadium steps */}
      {hall.rows.map((_, i) => {
        const y = i * d.rowRiseMeters;
        const z = zFirst + i * d.rowSpacingMeters;
        const depth = i === n - 1 ? d.rowSpacingMeters + 1.4 : d.rowSpacingMeters;
        return (
          <group key={i}>
            <mesh position={[0, (y - 0.5) / 2, z + (depth - d.rowSpacingMeters) / 2]}>
              <boxGeometry args={[half * 2, y + 0.5, depth]} />
              <meshStandardMaterial color={i % 2 ? "#1a1729" : "#1d1a2e"} roughness={0.95} />
            </mesh>
            {/* aisle step lights on each riser */}
            {aisleXs.map((x) => (
              <mesh key={x} position={[x, y - 0.03, z - d.rowSpacingMeters / 2 - 0.001]}>
                <planeGeometry args={[0.7, 0.025]} />
                <meshBasicMaterial color="#fbbf24" toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* side walls */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * half, ceil / 2 - 0.5, zMid]}>
            <boxGeometry args={[0.2, ceil + 1, len]} />
            <meshStandardMaterial color="#17142a" roughness={0.9} />
          </mesh>
          {/* acoustic panels */}
          {sconceZs.map((z) => (
            <mesh key={z} position={[side * (half - 0.11), ceil * 0.55, z + 1.6]}>
              <boxGeometry args={[0.04, ceil * 0.6, 2.6]} />
              <meshStandardMaterial color="#231d3b" roughness={1} />
            </mesh>
          ))}
          {/* warm sconces */}
          {sconceZs.map((z) => (
            <mesh key={`s${z}`} position={[side * (half - 0.12), Math.min(3.2, ceil - 1), z]}>
              <boxGeometry args={[0.05, 0.5, 0.18]} />
              <meshBasicMaterial color="#fcd34d" toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
      {sconceZs
        .filter((_, i) => i % 2 === 0)
        .flatMap((z) => [-1, 1].map((side) => (
          <pointLight key={`${side}${z}`} position={[side * (half - 0.6), Math.min(3.2, ceil - 1), z]} intensity={3} distance={7} color="#fbbf24" decay={1.6} />
        )))}
      {/* back wall, ceiling, front wall */}
      <mesh position={[0, ceil / 2 - 0.5, zBack + 0.1]}>
        <boxGeometry args={[half * 2, ceil + 1, 0.2]} />
        <meshStandardMaterial color="#120f20" />
      </mesh>
      {/* projector booth window */}
      <mesh position={[0, topRow + 2.4, zBack - 0.01]}>
        <planeGeometry args={[1.2, 0.5]} />
        <meshBasicMaterial color="#e0f2fe" toneMapped={false} />
      </mesh>
      <mesh position={[0, ceil, zMid]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[half * 2, len]} />
        <meshStandardMaterial color="#0c0a16" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, ceil / 2 - 0.5, -0.4]}>
        <boxGeometry args={[half * 2, ceil + 1, 0.2]} />
        <meshStandardMaterial color="#09080f" />
      </mesh>
    </group>
  );
}

function FovGuides({ hall, focus }: { hall: Hall; focus: string | null }) {
  const geometry = useMemo(() => {
    if (!focus) return null;
    const f = findSeat(hall, focus);
    if (!f) return null;
    const p = seatPose(hall, f.rowIndex, f.seat);
    const d = hall.dimensions;
    const cy = screenCentreY(hall);
    const hw = d.screenWidthMeters / 2;
    const hh = d.screenHeightMeters / 2;
    const theta = (d.screenCurvature * Math.PI) / 180;
    const edgeZ = d.screenCurvature > 0 ? (d.screenWidthMeters / theta) * (1 - Math.cos(theta / 2)) : 0;
    const edgeX = d.screenCurvature > 0 ? (d.screenWidthMeters / theta) * Math.sin(theta / 2) : hw;
    const eye = new THREE.Vector3(p.x, p.eyeY, p.z);
    const corners = [
      [-edgeX, cy - hh, edgeZ],
      [edgeX, cy - hh, edgeZ],
      [edgeX, cy + hh, edgeZ],
      [-edgeX, cy + hh, edgeZ],
      [0, cy, 0],
    ];
    const pts: number[] = [];
    corners.forEach((c) => pts.push(eye.x, eye.y, eye.z, c[0], c[1], c[2]));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return { g, eye };
  }, [hall, focus]);
  if (!geometry) return null;
  return (
    <group>
      <lineSegments geometry={geometry.g}>
        <lineBasicMaterial color="#fde047" transparent opacity={0.35} />
      </lineSegments>
      <mesh position={[geometry.eye.x, geometry.eye.y - EYE_HEIGHT + 1.6, geometry.eye.z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.03, 8, 32]} />
        <meshBasicMaterial color="#fde047" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Lerps the camera between the overview and a seat's eye point; drag to look around, wheel to zoom. */
function CameraRig({ hall, focus }: { hall: Hall; focus: string | null }) {
  const gl = useThree((s) => s.gl);
  const target = useMemo(() => {
    const d = hall.dimensions;
    const cy = screenCentreY(hall);
    const f = focus ? findSeat(hall, focus) : null;
    if (f) {
      const p = seatPose(hall, f.rowIndex, f.seat);
      return { pos: new THREE.Vector3(p.x, p.eyeY, p.z), look: new THREE.Vector3(0, cy, 0), seat: true };
    }
    const zLast = d.distanceFirstRowMeters + (hall.rows.length - 1) * d.rowSpacingMeters;
    const top = (hall.rows.length - 1) * d.rowRiseMeters;
    return {
      pos: new THREE.Vector3(0, top + 3.2, zLast + 1.2),
      look: new THREE.Vector3(0, cy * 0.55, d.distanceFirstRowMeters * 0.6),
      seat: false,
    };
  }, [hall, focus]);

  const pos = useRef(target.pos.clone());
  const look = useRef(target.look.clone());
  const offset = useRef({ yaw: 0, pitch: 0, returning: false });
  const fov = useRef(60);

  useEffect(() => {
    offset.current.returning = true;
  }, [target]);

  useEffect(() => {
    const el = gl.domElement;
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      const dy = e.clientY - down.y;
      down = { x: e.clientX, y: e.clientY };
      const o = offset.current;
      o.returning = false;
      const k = 0.0035 * (fov.current / 60);
      o.yaw = THREE.MathUtils.clamp(o.yaw + dx * k, -1.05, 1.05);
      o.pitch = THREE.MathUtils.clamp(o.pitch + dy * k, -0.5, 0.45);
    };
    const onUp = () => {
      down = null;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      fov.current = THREE.MathUtils.clamp(fov.current + e.deltaY * 0.03, 30, 80);
    };
    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  useFrame((state, dt) => {
    const cam = state.camera as THREE.PerspectiveCamera;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 3.2);
    pos.current.lerp(target.pos, k);
    look.current.lerp(target.look, k);
    const o = offset.current;
    if (o.returning) {
      o.yaw *= 1 - k;
      o.pitch *= 1 - k;
    }
    cam.position.copy(pos.current);
    cam.rotation.order = "YXZ";
    cam.lookAt(look.current);
    cam.rotation.y += o.yaw;
    cam.rotation.x += o.pitch;
    if (Math.abs(cam.fov - fov.current) > 0.01) {
      cam.fov += (fov.current - cam.fov) * k * 2;
      cam.updateProjectionMatrix();
    }
  });
  return null;
}

export default function Cinema3DViewer(props: Cinema3DViewerProps) {
  const { hall, focus } = props;
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 60, near: 0.05, far: 200, position: [0, 6, 20] }}
      gl={{ antialias: true }}
      style={{ touchAction: "none" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
    >
      <color attach="background" args={["#05060a"]} />
      <fog attach="fog" args={["#05060a", 18, 55]} />
      <ambientLight intensity={0.6} color="#a5b4fc" />
      <hemisphereLight args={["#475569", "#0b0d14", 0.9]} />
      <Room hall={hall} />
      <Screen hall={hall} />
      {props.trailerId && props.trailerOn && <TrailerOnScreen hall={hall} videoId={props.trailerId} muted={props.muted ?? true} />}
      <RowLabels hall={hall} />
      <Seats {...props} />
      <FovGuides hall={hall} focus={focus} />
      <CameraRig hall={hall} focus={focus} />
    </Canvas>
  );
}
