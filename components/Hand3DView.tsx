"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { BASE_LANDMARKS, BONE_CONNECTIONS, Point } from "@/lib/handPose";

/** The pose engine works in a 220×260 view-box; the 3D scene frames exactly that area. */
const VIEW_WIDTH = 220;
const VIEW_HEIGHT = 260;
const FOV_DEG = 32;
const DEFAULT_YAW = -0.5;
const DEFAULT_PITCH = 0.12;

/** Reference hand size (wrist → middle knuckle) so bone thickness scales with the hand. */
const REF_HAND_SIZE = Math.hypot(
  BASE_LANDMARKS[9].x - BASE_LANDMARKS[0].x,
  BASE_LANDMARKS[9].y - BASE_LANDMARKS[0].y,
);

/** Palm surface triangles (landmark indices). */
const PALM_TRIANGLES = [
  [0, 1, 5],
  [0, 5, 9],
  [0, 9, 13],
  [0, 13, 17],
  [1, 2, 5],
];

const FINGERTIPS = new Set([4, 8, 12, 16, 20]);
const PALM_BONES = new Set(["5-9", "9-13", "13-17"]);

/** Finger-bone radius (in reference units), thicker at the knuckle, thinner at the tip. */
function boneRadius(a: number, b: number): number {
  const far = Math.max(a, b);
  if (a === 0 || b === 0) return 6.4; // wrist → knuckle spokes
  const joint = (far - 1) % 4; // 0 = base segment … 3 = tip segment
  return [6.6, 5.8, 5.0, 4.3][joint] ?? 5;
}

interface HandMeshes {
  group: THREE.Group;
  joints: THREE.Mesh[];
  bones: { mesh: THREE.Mesh; a: number; b: number; palm: boolean }[];
  palm: THREE.Mesh;
  palmPositions: Float32Array;
}

function buildHand(skin: number, joint: number): HandMeshes {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.55, metalness: 0.05 });
  const jointMat = new THREE.MeshStandardMaterial({ color: joint, roughness: 0.45, metalness: 0.1 });
  const palmMat = new THREE.MeshStandardMaterial({
    color: skin,
    roughness: 0.6,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
  const boneGeo = new THREE.CylinderGeometry(1, 1, 1, 14, 1);

  const joints = BASE_LANDMARKS.map((_, i) => {
    const mesh = new THREE.Mesh(sphereGeo, FINGERTIPS.has(i) ? skinMat : jointMat);
    group.add(mesh);
    return mesh;
  });

  const bones = BONE_CONNECTIONS.map(([a, b]) => {
    const mesh = new THREE.Mesh(boneGeo, skinMat);
    group.add(mesh);
    return { mesh, a, b, palm: PALM_BONES.has(`${a}-${b}`) };
  });

  const palmPositions = new Float32Array(PALM_TRIANGLES.length * 9);
  const palmGeo = new THREE.BufferGeometry();
  palmGeo.setAttribute("position", new THREE.BufferAttribute(palmPositions, 3));
  const palm = new THREE.Mesh(palmGeo, palmMat);
  palm.frustumCulled = false;
  group.add(palm);

  return { group, joints, bones, palm, palmPositions };
}

const UP = new THREE.Vector3(0, 1, 0);

/** Maps pose-space (x right, y DOWN, z toward viewer) into scene space centred on the view-box. */
function toScene(p: Point, out: THREE.Vector3): THREE.Vector3 {
  return out.set(p.x - VIEW_WIDTH / 2, -(p.y - VIEW_HEIGHT / 2), p.z ?? 0);
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpDir = new THREE.Vector3();

function updateHand(hand: HandMeshes, points: Point[]) {
  const size = Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y);
  const scale = size / REF_HAND_SIZE;

  hand.joints.forEach((mesh, i) => {
    toScene(points[i], mesh.position);
    const r = (i === 0 ? 8.4 : FINGERTIPS.has(i) ? 4.4 : 5.6) * scale;
    mesh.scale.setScalar(r);
  });

  hand.bones.forEach(({ mesh, a, b, palm }) => {
    toScene(points[a], tmpA);
    toScene(points[b], tmpB);
    tmpDir.subVectors(tmpB, tmpA);
    const length = tmpDir.length();
    if (length < 1e-4) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.position.copy(tmpA).addScaledVector(tmpDir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, tmpDir.normalize());
    const radius = (palm ? 6.2 : boneRadius(a, b)) * scale;
    mesh.scale.set(radius, length, radius);
  });

  const pos = hand.palmPositions;
  PALM_TRIANGLES.forEach((tri, t) => {
    tri.forEach((idx, v) => {
      toScene(points[idx], tmpA);
      pos[t * 9 + v * 3] = tmpA.x;
      pos[t * 9 + v * 3 + 1] = tmpA.y;
      pos[t * 9 + v * 3 + 2] = tmpA.z;
    });
  });
  const attr = hand.palm.geometry.getAttribute("position") as THREE.BufferAttribute;
  attr.needsUpdate = true;
  hand.palm.geometry.computeVertexNormals();
}

interface Hand3DViewProps {
  points: Point[];
  secondaryPoints?: Point[];
  onUnavailable?: () => void;
}

interface SceneState {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  root: THREE.Group;
  primary: HandMeshes;
  secondary: HandMeshes;
  yaw: number;
  pitch: number;
}

export default function Hand3DView({ points, secondaryPoints, onUnavailable }: Hand3DViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<SceneState | null>(null);
  const latestRef = useRef({ points, secondaryPoints });
  latestRef.current = { points, secondaryPoints };

  function draw() {
    const state = stateRef.current;
    if (!state) return;
    const { points: p, secondaryPoints: s } = latestRef.current;
    updateHand(state.primary, p);
    state.primary.group.visible = true;
    if (s) {
      updateHand(state.secondary, s);
      state.secondary.group.visible = true;
    } else {
      state.secondary.group.visible = false;
    }
    state.root.rotation.set(state.pitch, state.yaw, 0);
    state.renderer.render(state.scene, state.camera);
  }

  // Scene setup / teardown
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onUnavailable?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.touchAction = "pan-y";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 10, 3000);

    scene.add(new THREE.HemisphereLight(0xfff1e6, 0x3a2118, 1.05));
    const key = new THREE.DirectionalLight(0xffe0c8, 1.7);
    key.position.set(120, 200, 320);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xe96f4c, 1.1);
    rim.position.set(-220, 60, -200);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);

    // Subtle floor grid so depth and rotation are easy to read.
    const grid = new THREE.GridHelper(300, 12, 0xe96f4c, 0xe96f4c);
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.14;
    grid.position.y = -VIEW_HEIGHT / 2 + 6;
    root.add(grid);

    const primary = buildHand(0xf2b08a, 0xd98a66);
    const secondary = buildHand(0x8de7b8, 0x5fbf92);
    secondary.group.visible = false;
    root.add(primary.group, secondary.group);

    const state: SceneState = {
      renderer,
      scene,
      camera,
      root,
      primary,
      secondary,
      yaw: DEFAULT_YAW,
      pitch: DEFAULT_PITCH,
    };
    stateRef.current = state;

    function resize() {
      const w = container!.clientWidth || VIEW_WIDTH;
      const h = container!.clientHeight || VIEW_HEIGHT;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Pull the camera back until the whole 220×260 view-box (plus margin for rotation) fits.
      const tan = Math.tan((FOV_DEG * Math.PI) / 360);
      const fitH = (VIEW_HEIGHT / 2) * 1.0;
      const fitW = ((VIEW_WIDTH / 2) * 1.12) / camera.aspect;
      camera.position.set(0, 0, Math.max(fitH, fitW) / tan);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      draw();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    // Drag to rotate (horizontal drags only on touch so the page can still scroll).
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const el = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      state.yaw += (e.clientX - lastX) * 0.012;
      if (e.pointerType === "mouse") {
        state.pitch = Math.max(-1.1, Math.min(1.1, state.pitch + (e.clientY - lastY) * 0.01));
      }
      lastX = e.clientX;
      lastY = e.clientY;
      draw();
    };
    const onUp = () => {
      dragging = false;
    };
    const onDouble = () => {
      state.yaw = DEFAULT_YAW;
      state.pitch = DEFAULT_PITCH;
      draw();
    };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("dblclick", onDouble);

    return () => {
      observer.disconnect();
      el.removeEventListener("pointerdown", onDown);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerup", onUp);
      el.removeEventListener("pointercancel", onUp);
      el.removeEventListener("dblclick", onDouble);
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
      stateRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redraw whenever a new pose arrives
  useEffect(() => {
    draw();
  }, [points, secondaryPoints]);

  return <div ref={containerRef} className="h-72 w-full cursor-grab active:cursor-grabbing" />;
}
