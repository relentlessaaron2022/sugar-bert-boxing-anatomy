import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import type { Meta, Rgb, Structure } from "./engine/meta";
import { Rig, type Angles } from "./engine/rig";
import type { MuscleCue, Role } from "./scenarios";
import { assetUrl } from "./asset";

const MUSCLE: Rgb = [142, 28, 32];
const BONE: Rgb = [214, 204, 180];
const CONNECTIVE: Rgb = [196, 176, 168];
const SHELL: Rgb = [92, 28, 30];

export const ROLE_COLOR: Record<Role, Rgb> = {
  drive: [255, 176, 48],
  assist: [255, 92, 64],
  hold: [78, 132, 142],
};

export interface Figure {
  scene: THREE.Group;
  rig: Rig;
  meta: Meta;
  bones: Map<string, THREE.Bone>;
  root: THREE.Bone;
  restRoot: THREE.Vector3;
  meshes: THREE.SkinnedMesh[];
  structures: Map<number, Structure>;
  byId: Map<string, Structure>;
  apply(angles: Angles, root: [number, number, number], muscles: MuscleCue, selected: string | null): void;
  world(name: string): THREE.Vector3;
  labelPoint(id: string): THREE.Vector3 | null;
}

function paintCell(data: Uint8Array, meta: Meta, cell: number, color: Rgb, alpha = 255) {
  const { cellPixels, rows, width, shadeMin } = meta.palette;
  for (let row = 0; row < rows; row++) {
    const f = shadeMin + (1 - shadeMin) * (row / (rows - 1));
    for (let p = 0; p < cellPixels; p++) {
      const i = (row * width + cell * cellPixels + p) * 4;
      data[i] = Math.round(color[0] * f);
      data[i + 1] = Math.round(color[1] * f);
      data[i + 2] = Math.round(color[2] * f);
      data[i + 3] = alpha;
    }
  }
}

function baseColor(meta: Meta, cell: number): Rgb {
  for (const layer of meta.layers) {
    if (cell >= layer.cells[0] && cell <= layer.cells[1]) {
      if (layer.id === "muscles") return MUSCLE;
      if (layer.id === "bones") return BONE;
      if (layer.id === "connective") return CONNECTIVE;
      if (layer.id === "shell") return SHELL;
      return layer.defaultColor;
    }
  }
  return [180, 180, 180];
}

function makeGlove(): THREE.Group {
  const group = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0xb1121a, roughness: 0.42, metalness: 0.08 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x6e0c12, roughness: 0.5, metalness: 0.05 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), leather);
  body.scale.set(1.05, 0.92, 1.25);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.07, 16), dark);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.z = -0.055;
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), leather);
  thumb.position.set(0.038, -0.01, 0.01);
  thumb.scale.set(0.8, 1.1, 1.3);
  group.add(body, cuff, thumb);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}

export async function loadFigure(meta: Meta): Promise<Figure> {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl("rig/human-muscle-rig.meshopt.glb"));
  const rig = new Rig(meta);
  const bones = new Map<string, THREE.Bone>();
  gltf.scene.traverse((o) => {
    if (o instanceof THREE.Bone) bones.set(o.name, o);
  });
  const rootBone = bones.get("root");
  if (!rootBone) throw new Error("The rig has no root joint.");
  const root = rootBone;
  const restRoot = root.position.clone();

  const paletteData = new Uint8Array(meta.palette.width * meta.palette.height * 4);
  const palette = new THREE.DataTexture(paletteData, meta.palette.width, meta.palette.height, THREE.RGBAFormat);
  palette.colorSpace = THREE.SRGBColorSpace;
  palette.flipY = false;
  palette.minFilter = palette.magFilter = THREE.LinearFilter;
  palette.generateMipmaps = false;
  palette.wrapS = palette.wrapT = THREE.ClampToEdgeWrapping;

  const activation = new Uint8Array(meta.palette.cells);
  const activationTex = new THREE.DataTexture(activation, meta.palette.cells, 1, THREE.RedFormat);
  activationTex.minFilter = activationTex.magFilter = THREE.NearestFilter;
  activationTex.generateMipmaps = false;
  activationTex.needsUpdate = true;

  const meshes: THREE.SkinnedMesh[] = [];
  gltf.scene.traverse((o) => {
    if (o instanceof THREE.SkinnedMesh) meshes.push(o);
  });
  const ordered = [...meshes].sort((a, b) => {
    const nameOf = (mesh: THREE.SkinnedMesh) => {
      const mat = mesh.material;
      return Array.isArray(mat) ? mat[0]?.name ?? "" : mat.name;
    };
    return meta.layers.findIndex((l) => l.id === nameOf(a)) - meta.layers.findIndex((l) => l.id === nameOf(b));
  });
  ordered.forEach((mesh) => {
    const mat = mesh.material;
    const matName = Array.isArray(mat) ? mat[0]?.name ?? "" : mat.name;
    const layer = meta.layers.find((l) => l.id === matName) ?? meta.layers.find((l) => l.id === mesh.name);
    mesh.name = layer?.id ?? mesh.name;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const material = new THREE.MeshStandardMaterial({
      map: palette,
      roughness: layer?.id === "bones" ? 0.55 : 0.48,
      metalness: layer?.id === "muscles" ? 0.04 : 0.02,
    });
    if (layer?.id === "muscles") {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uActivation = { value: activationTex };
        shader.uniforms.uCells = { value: meta.palette.cells };
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
             uniform sampler2D uActivation;
             uniform float uCells;`,
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
             float cell = floor(uv.x * uCells);
             float act = texture2D(uActivation, vec2((cell + 0.5) / uCells, 0.5)).r;
             transformed += normal * act * 0.008;`,
          );
      };
      material.customProgramCacheKey = () => "muscle-swell";
    }
    mesh.material = material;
  });

  const structures = new Map(meta.structures.map((s) => [s.cell, s]));
  const byId = new Map(meta.structures.map((s) => [s.id, s]));
  const labelVertex = new Map<string, { mesh: THREE.SkinnedMesh; index: number }>();
  const muscleMesh = ordered.find((m) => m.name === "muscles") ?? ordered[0];
  const uv = muscleMesh.geometry.getAttribute("uv");
  if (uv) {
    const seen = new Set<number>();
    for (let i = 0; i < uv.count; i++) {
      const cell = Math.min(meta.palette.cells - 1, Math.floor(uv.getX(i) * meta.palette.cells));
      if (seen.has(cell)) continue;
      const structure = structures.get(cell);
      if (!structure || structure.layer !== "muscles") continue;
      seen.add(cell);
      labelVertex.set(structure.id, { mesh: muscleMesh, index: i });
    }
  }

  const gloveL = makeGlove();
  const gloveR = makeGlove();
  gloveL.name = "glove_l";
  gloveR.name = "glove_r";
  gltf.scene.add(gloveL, gloveR);

  const restPose = new Map<string, { p: THREE.Vector3; q: THREE.Quaternion }>();
  for (const [name, bone] of bones) restPose.set(name, { p: bone.position.clone(), q: bone.quaternion.clone() });

  const scratch = new THREE.Vector3();
  const handDir = new THREE.Vector3();

  function placeGlove(side: "l" | "r", glove: THREE.Group) {
    const hand = bones.get(`hand_${side}`);
    const tip = bones.get(`middle_01_${side}`);
    if (!hand || !tip) return;
    hand.getWorldPosition(scratch);
    tip.getWorldPosition(handDir);
    handDir.sub(scratch).normalize();
    glove.position.copy(scratch).addScaledVector(handDir, 0.045);
    glove.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), handDir);
  }

  function repaint(muscles: MuscleCue, selected: string | null) {
    activation.fill(0);
    for (let cell = 0; cell < meta.palette.cells; cell++) paintCell(paletteData, meta, cell, baseColor(meta, cell));
    const paintIds = (ids: string[], role: Role, amount: number) => {
      for (const id of ids) {
        const structure = byId.get(id);
        if (!structure) continue;
        paintCell(paletteData, meta, structure.cell, ROLE_COLOR[role]);
        activation[structure.cell] = Math.max(activation[structure.cell], Math.round(amount * 255));
        for (const surface of structure.surface ?? []) {
          const cover = byId.get(surface);
          if (cover) paintCell(paletteData, meta, cover.cell, ROLE_COLOR[role]);
        }
      }
    };
    paintIds(muscles.hold, "hold", 0.35);
    paintIds(muscles.assist, "assist", 0.62);
    paintIds(muscles.drive, "drive", 1);
    if (selected) {
      const structure = byId.get(selected);
      if (structure) paintCell(paletteData, meta, structure.cell, [255, 236, 210]);
    }
    // Patches: deep muscles show through the covering cell in the normal view.
    for (const patch of meta.patches ?? []) {
      const ranked = [patch.covering, ...patch.deep]
        .map((id) => byId.get(id))
        .filter((s): s is Structure => !!s);
      const lit = ranked.find((s) => muscles.drive.includes(s.id))
        ?? ranked.find((s) => muscles.assist.includes(s.id))
        ?? ranked.find((s) => muscles.hold.includes(s.id));
      if (lit) {
        const role: Role = muscles.drive.includes(lit.id) ? "drive" : muscles.assist.includes(lit.id) ? "assist" : "hold";
        paintCell(paletteData, meta, patch.cell, ROLE_COLOR[role]);
      }
    }
    palette.needsUpdate = true;
    activationTex.needsUpdate = true;
  }

  function plantFeet() {
    gltf.scene.updateMatrixWorld(true);
    const samples = ["foot_l", "foot_r", "toes_l", "toes_r"];
    let lowest = Infinity;
    for (const name of samples) {
      const bone = bones.get(name);
      if (!bone) continue;
      bone.getWorldPosition(scratch);
      lowest = Math.min(lowest, scratch.y);
    }
    // Foot bones sit above the sole. Drop the figure so the stance stands on the floor.
    const sole = 0.02;
    root.position.y += sole - lowest;
  }

  function toeHeight(side: "l" | "r") {
    const toe = bones.get(`toes_${side}`);
    if (!toe) return 0;
    toe.getWorldPosition(scratch);
    return scratch.y;
  }

  function solveOntoBones(angles: Angles) {
    for (const [name, bone] of bones) {
      const rest = restPose.get(name);
      if (!rest) continue;
      bone.position.copy(rest.p);
      bone.quaternion.copy(rest.q);
    }
    const solved = rig.solve(angles);
    for (const joint of rig.joints) {
      const bone = bones.get(joint.name);
      if (bone) bone.quaternion.copy(solved[joint.index]);
    }
  }

  return {
    scene: gltf.scene,
    rig,
    meta,
    bones,
    root,
    restRoot,
    meshes: ordered,
    structures,
    byId,
    apply(angles, rootShift, muscles, selected) {
      const posed: Angles = {};
      for (const [joint, rots] of Object.entries(angles)) posed[joint] = { ...rots };
      solveOntoBones(posed);
      root.position.copy(restRoot);
      root.position.x += rootShift[0];
      root.position.y += rootShift[1];
      root.position.z += rootShift[2];
      // A raised hip leaves the foot short of the floor. Straighten that knee until the toe comes down.
      for (let pass = 0; pass < 8; pass++) {
        gltf.scene.updateMatrixWorld(true);
        const left = toeHeight("l");
        const right = toeHeight("r");
        const low = Math.min(left, right);
        let changed = false;
        for (const side of ["l", "r"] as const) {
          const gap = (side === "l" ? left : right) - low;
          if (gap <= 0.028) continue;
          const shin = posed[`shin_${side}`] ?? {};
          const thigh = posed[`thigh_${side}`] ?? {};
          shin.flexion = Math.max(2, (shin.flexion ?? 0) - Math.min(7, gap * 55));
          thigh.flexion = Math.max(-4, (thigh.flexion ?? 0) - Math.min(3, gap * 16));
          posed[`shin_${side}`] = shin;
          posed[`thigh_${side}`] = thigh;
          changed = true;
        }
        if (!changed) break;
        solveOntoBones(posed);
        root.position.copy(restRoot);
        root.position.x += rootShift[0];
        root.position.y += rootShift[1];
        root.position.z += rootShift[2];
      }
      plantFeet();
      gltf.scene.updateMatrixWorld(true);
      for (const mesh of ordered) mesh.skeleton.update();
      placeGlove("l", gloveL);
      placeGlove("r", gloveR);
      repaint(muscles, selected);
    },
    world(name) {
      const bone = bones.get(name);
      const out = new THREE.Vector3();
      if (bone) bone.getWorldPosition(out);
      return out;
    },
    labelPoint(id) {
      const found = labelVertex.get(id);
      if (!found) return null;
      const out = new THREE.Vector3();
      found.mesh.getVertexPosition(found.index, out);
      return found.mesh.localToWorld(out);
    },
  };
}

export function elbowAngle(figure: Figure, side: "l" | "r"): number {
  const shoulder = figure.world(`upper_arm_${side}`);
  const elbow = figure.world(`forearm_${side}`);
  const wrist = figure.world(`hand_${side}`);
  const a = shoulder.sub(elbow).normalize();
  const b = wrist.sub(elbow).normalize();
  const dot = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  return THREE.MathUtils.radToDeg(Math.acos(dot));
}

export function shoulderAngle(figure: Figure, side: "l" | "r"): number {
  const shoulder = figure.world(`upper_arm_${side}`);
  const elbow = figure.world(`forearm_${side}`);
  const chest = figure.world("spine_05");
  const arm = elbow.sub(shoulder).normalize();
  const down = new THREE.Vector3(0, -1, 0);
  const dot = THREE.MathUtils.clamp(arm.dot(down), -1, 1);
  void chest;
  return THREE.MathUtils.radToDeg(Math.acos(dot));
}
