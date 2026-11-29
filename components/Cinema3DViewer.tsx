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
  booked: new THREE.Color("#4a1418"),
  available: new THREE.Color("#a3222c"),
  vip: new THREE.Color("#8c1d3a"),
  couple: new THREE.Color("#9b1d45"),
  recommended: new THREE.Color("#f59e0b"),
  picked: new THREE.Color("#10b981"),
  focus: new THREE.Color("#6ee7b7"),
};

const PEOPLE = ["#1f2937", "#3f2a1d", "#27303f", "#4b1d1d", "#1e3a2f", "#3b2f4a", "#2b2b2b", "#5b4636"].map((c) => new THREE.Color(c));
const SKIN = ["#3b2416", "#5a3825", "#7a4e33", "#2e1b10", "#8d5b3d"].map((c) => new THREE.Color(c));

interface SeatInstance {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  span: number;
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
        out.push({ id: seatId(row.label, s.number), x: p.x, y: p.floorY, z: p.z, width: w * (s.span ?? 1), span: s.span ?? 1, tier: row.tier, status: s.status });
      }
    });
    return out;
  }, [hall]);
}

/** One merged chair mesh, 1m wide (scaled per instance), facing the screen (-z). */
function makeChairGeometry() {
  const parts = [
    new THREE.BoxGeometry(0.84, 0.16, 0.52, 2, 1, 2).translate(0, 0.45, 0.02), // cushion
    new THREE.BoxGeometry(0.84, 0.72, 0.16, 2, 2, 1).translate(0, 0.86, 0.3), // backrest
    new THREE.CylinderGeometry(0.42, 0.42, 0.16, 20).rotateX(Math.PI / 2).scale(1, 0.26, 1).translate(0, 1.22, 0.3), // rounded top
    new THREE.BoxGeometry(0.08, 0.26, 0.56).translate(-0.45, 0.62, 0.04), // arm L
    new THREE.BoxGeometry(0.08, 0.26, 0.56).translate(0.45, 0.62, 0.04), // arm R
    new THREE.BoxGeometry(0.6, 0.38, 0.3).translate(0, 0.19, 0.08), // base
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
        <meshStandardMaterial roughness={0.85} metalness={0} />
      </instancedMesh>
      {hovered && hovered.id !== focus && (
        <Html position={[hovered.x, hovered.y + 1.3, hovered.z]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-full bg-black/80 px-2.5 py-1 text-xs font-bold text-white">
            {hovered.id.replace(":", "")}
            {hovered.status === "booked" ? " · sold" : ""}
          </div>
        </Html>
      )}
    </>
  );
});


/** Simple seated silhouettes in sold seats, so the hall reads as a real, partly full audience. */
const Audience = memo(function Audience({ hall }: { hall: Hall }) {
  const seats = useSeatInstances(hall);
  const people = useMemo(() => {
    const out: { x: number; y: number; z: number; k: number }[] = [];
    let k = 0;
    for (const s of seats) {
      if (s.status !== "booked") continue;
      const step = s.width / s.span;
      for (let i = 0; i < s.span; i++) out.push({ x: s.x - s.width / 2 + step * (i + 0.5), y: s.y, z: s.z, k: k++ });
    }
    return out;
  }, [seats]);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const headRef = useRef<THREE.InstancedMesh>(null);
  const bodyGeo = useMemo(() => new THREE.CapsuleGeometry(0.19, 0.36, 4, 10), []);
  const headGeo = useMemo(() => new THREE.SphereGeometry(0.115, 14, 10), []);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    const head = headRef.current;
    if (!body || !head) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    people.forEach((p, i) => {
      // Small per-person variation in height, width and lean.
      const r = Math.sin(p.k * 12.9898 + p.x * 3.1) * 0.5 + 0.5;
      const lean = (r - 0.5) * 0.08;
      sc.set(1.15 + r * 0.15, 1, 0.75);
      v.set(p.x + lean, p.y + 0.86 + r * 0.06, p.z + 0.12);
      m.compose(v, q, sc);
      body.setMatrixAt(i, m);
      body.setColorAt(i, PEOPLE[p.k % PEOPLE.length]);
      sc.set(1, 1.08, 1);
      v.set(p.x + lean * 1.6, p.y + 1.36 + r * 0.08, p.z + 0.08);
      m.compose(v, q, sc);
      head.setMatrixAt(i, m);
      head.setColorAt(i, SKIN[(p.k * 7) % SKIN.length]);
    });
    for (const mesh of [body, head]) {
      mesh.count = people.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [people]);

  if (people.length === 0) return null;
  return (
    <>
      <instancedMesh ref={bodyRef} args={[bodyGeo, undefined, people.length]} raycast={() => null}>
        <meshStandardMaterial roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={headRef} args={[headGeo, undefined, people.length]} raycast={() => null}>
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </>
  );
});

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 128, 2, 32, 128, 128);
  g.addColorStop(0, "rgba(255,214,150,1)");
  g.addColorStop(0.18, "rgba(255,170,90,0.55)");
  g.addColorStop(0.5, "rgba(200,100,40,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function labelTexture(text: string) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(10,8,8,0.8)";
  ctx.beginPath();
  ctx.roundRect(14, 14, 100, 100, 22);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = "#f4f4f5";
  ctx.font = "800 62px 'Plus Jakarta Sans Variable', system-ui, sans-serif";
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

// Idle picture between trailers: a soft, slowly breathing projector glow with a faint grain.
const screenFragment = /* glsl */ `
  uniform float uTime;
  uniform float uAspect;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float r = length(p * vec2(0.55, 1.0));
    vec3 col = mix(vec3(0.11, 0.10, 0.12), vec3(0.03, 0.03, 0.04), smoothstep(0.0, 0.9, r));
    col += vec3(0.20, 0.16, 0.12) * (0.55 + 0.45 * sin(uTime * 0.6)) * exp(-r * r * 6.0);
    col += (hash(vUv * 900.0 + floor(uTime * 24.0)) - 0.5) * 0.025;
    gl_FragColor = vec4(col, 1.0);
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
      <pointLight position={[0, 0, 3]} intensity={14} distance={30} color="#e8e4ff" decay={1.4} />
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
  const glow = useMemo(() => glowTexture(), []);
  useEffect(() => () => glow.dispose(), [glow]);

  const aisleXs = useMemo(() => {
    const xs = new Set<number>();
    hall.rows.forEach((r) => r.seats.forEach((s) => s.status === "aisle_gap" && xs.add(Math.round(s.xOffset * 10) / 10)));
    return [...xs];
  }, [hall]);

  // Wall lights every ~2.4 m down both sides; the wall panels between them catch the glow.
  const sconceZs = useMemo(() => {
    const out: number[] = [];
    for (let z = 1.2; z < zBack - 0.6; z += 2.4) out.push(z);
    return out;
  }, [zBack]);
  // Ceiling downlights in a loose grid.
  const downlights = useMemo(() => {
    const out: [number, number][] = [];
    for (let z = 2; z < zBack - 0.5; z += 3) for (let x = -half + 2; x <= half - 2; x += Math.max(2.6, (half * 2 - 4) / 5)) out.push([x, z]);
    return out;
  }, [zBack, half]);
  const sconceY = (z: number) => {
    const rowsBehind = Math.max(0, Math.min(n - 1, Math.round((z - zFirst) / d.rowSpacingMeters)));
    return (z > zFirst ? rowsBehind * d.rowRiseMeters : 0) + 2.1;
  };
  const sh = d.screenHeightMeters;
  const cy = screenCentreY(hall);

  return (
    <group>
      {/* front floor */}
      <mesh position={[0, -0.25, (zFirst - d.rowSpacingMeters / 2 - 1.5) / 2]}>
        <boxGeometry args={[half * 2, 0.5, zFirst - d.rowSpacingMeters / 2 + 1.5]} />
        <meshStandardMaterial color="#1a0e0e" roughness={1} />
      </mesh>
      {/* stadium steps (carpet) */}
      {hall.rows.map((_, i) => {
        const y = i * d.rowRiseMeters;
        const z = zFirst + i * d.rowSpacingMeters;
        const depth = i === n - 1 ? d.rowSpacingMeters + 1.4 : d.rowSpacingMeters;
        return (
          <group key={i}>
            <mesh position={[0, (y - 0.5) / 2, z + (depth - d.rowSpacingMeters) / 2]}>
              <boxGeometry args={[half * 2, y + 0.5, depth]} />
              <meshStandardMaterial color={i % 2 ? "#1c1012" : "#201214"} roughness={1} />
            </mesh>
            {aisleXs.map((x) => (
              <mesh key={x} position={[x, y - 0.03, z - d.rowSpacingMeters / 2 - 0.001]}>
                <planeGeometry args={[0.6, 0.02]} />
                <meshBasicMaterial color="#ffb347" toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* side walls with vertical panels and warm sconces */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * half, ceil / 2 - 0.5, zMid]}>
            <boxGeometry args={[0.2, ceil + 1, len]} />
            <meshStandardMaterial color="#2a1a15" roughness={0.9} />
          </mesh>
          {sconceZs.map((z) => (
            <mesh key={`p${z}`} position={[side * (half - 0.12), ceil / 2, z + 1.2]} rotation={[0, (side * Math.PI) / 18, 0]}>
              <boxGeometry args={[0.06, ceil, 2.1]} />
              <meshStandardMaterial color="#33201a" roughness={0.75} />
            </mesh>
          ))}
          {sconceZs.map((z) => (
            <group key={`s${z}`} position={[side * (half - 0.17), sconceY(z), z]}>
              <mesh>
                <boxGeometry args={[0.04, 0.42, 0.06]} />
                <meshBasicMaterial color="#ffd9a0" toneMapped={false} />
              </mesh>
              <mesh position={[-side * 0.03, 0, 0]} rotation={[0, (-side * Math.PI) / 2, 0]}>
                <planeGeometry args={[0.7, 2.6]} />
                <meshBasicMaterial map={glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {sconceZs
        .filter((_, i) => i % 2 === 0)
        .flatMap((z) =>
          [-1, 1].map((side) => (
            <pointLight key={`${side}${z}`} position={[side * (half - 0.7), sconceY(z), z]} intensity={2.2} distance={6} color="#ffad5c" decay={1.5} />
          )),
        )}
      {/* curtains either side of the screen */}
      {[-1, 1].map((side) => (
        <mesh key={`c${side}`} position={[side * (d.screenWidthMeters / 2 + 0.9), cy, -0.15]}>
          <boxGeometry args={[1.2, sh + 2.4, 0.2, 12, 1, 1]} />
          <meshStandardMaterial color="#5a0f16" roughness={0.9} />
        </mesh>
      ))}
      {/* back wall + projector window */}
      <mesh position={[0, ceil / 2 - 0.5, zBack + 0.1]}>
        <boxGeometry args={[half * 2, ceil + 1, 0.2]} />
        <meshStandardMaterial color="#1d1210" />
      </mesh>
      <mesh position={[0, topRow + 2.4, zBack - 0.01]}>
        <planeGeometry args={[1.2, 0.4]} />
        <meshBasicMaterial color="#fff4e0" toneMapped={false} />
      </mesh>
      {/* ceiling + downlights */}
      <mesh position={[0, ceil, zMid]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[half * 2, len]} />
        <meshStandardMaterial color="#1a1210" side={THREE.DoubleSide} />
      </mesh>
      {downlights.map(([x, z]) => (
        <mesh key={`d${x}${z}`} position={[x, ceil - 0.01, z]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.07, 12]} />
          <meshBasicMaterial color="#fff1d6" toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* front wall */}
      <mesh position={[0, ceil / 2 - 0.5, -0.4]}>
        <boxGeometry args={[half * 2, ceil + 1, 0.2]} />
        <meshStandardMaterial color="#0d0807" />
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
        <lineBasicMaterial color="#6ee7b7" transparent opacity={0.3} />
      </lineSegments>
      <mesh position={[geometry.eye.x, geometry.eye.y - EYE_HEIGHT + 1.6, geometry.eye.z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.03, 8, 32]} />
        <meshBasicMaterial color="#6ee7b7" toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Lerps the camera between the overview and a seat's eye point; drag to look around, wheel to zoom. */
function CameraRig({ hall, focus }: { hall: Hall; focus: string | null }) {
  const gl = useThree((s) => s.gl);
  const portrait = useThree((s) => s.size.width < s.size.height);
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
  // Portrait phones need a wider vertical angle to fit the screen's width.
  const fov = useRef(portrait ? 88 : 60);
  useEffect(() => {
    fov.current = portrait ? 88 : 60;
  }, [portrait]);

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
      fov.current = THREE.MathUtils.clamp(fov.current + e.deltaY * 0.03, 30, 100);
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
      <color attach="background" args={["#080505"]} />
      <fog attach="fog" args={["#0a0605", 20, 60]} />
      <ambientLight intensity={0.45} color="#ffd6b0" />
      <hemisphereLight args={["#6b4a3a", "#120a08", 0.8]} />
      <directionalLight position={[0, 8, 6]} intensity={0.35} color="#ffe2c4" />
      <Room hall={hall} />
      <Screen hall={hall} />
      {props.trailerId && props.trailerOn && <TrailerOnScreen hall={hall} videoId={props.trailerId} muted={props.muted ?? true} />}
      <RowLabels hall={hall} />
      <Seats {...props} />
      <Audience hall={hall} />
      <FovGuides hall={hall} focus={focus} />
      <CameraRig hall={hall} focus={focus} />
    </Canvas>
  );
}
