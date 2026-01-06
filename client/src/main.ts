import { Engine, Scene, ArcRotateCamera, Vector3, HemisphericLight, MeshBuilder, StandardMaterial } from "@babylonjs/core";
import "@babylonjs/core/Materials/standardMaterial";

import { NetClient } from "./net";
import type { RoomState, RuleSet } from "./types";

const canvas = document.getElementById("renderCanvas") as HTMLCanvasElement;
const engine = new Engine(canvas, true);
const scene = new Scene(engine);

const camera = new ArcRotateCamera("cam", Math.PI / 2, 1.0, 40, new Vector3(0, 0, 0), scene);
camera.attachControl(canvas, true);
new HemisphericLight("light", new Vector3(0, 1, 0), scene);

// 바닥
const ground = MeshBuilder.CreateGround("ground", { width: 60, height: 60 }, scene);
const gmat = new StandardMaterial("gmat", scene);
gmat.wireframe = true;
ground.material = gmat;

// 플레이어 메쉬 관리
const meshes = new Map<string, any>();

let myId: string | null = null;
let currentRules: RuleSet = { gravity: 0, speedMultiplier: 1 };

const statusEl = document.getElementById("status")!;
const gravityEl = document.getElementById("gravity") as HTMLInputElement;
const speedEl = document.getElementById("speed") as HTMLInputElement;
const gval = document.getElementById("gval")!;
const sval = document.getElementById("sval")!;
const roomIdEl = document.getElementById("roomId") as HTMLInputElement;
const rejoinBtn = document.getElementById("rejoin") as HTMLButtonElement;

function updateRuleUI(r: RuleSet) {
  currentRules = r;
  gravityEl.value = String(r.gravity);
  speedEl.value = String(r.speedMultiplier);
  gval.textContent = `(${r.gravity.toFixed(1)})`;
  sval.textContent = `(${r.speedMultiplier.toFixed(1)})`;
}

updateRuleUI(currentRules);

const net = new NetClient();
const WS_URL = `ws://localhost:8080`;

net.connect(WS_URL, (m) => {
  if (m.t === "hello") {
    myId = m.playerId;
    statusEl.textContent = `joined: ${m.roomId} / me: ${myId.slice(0, 6)}`;
    updateRuleUI(m.rules);
    return;
  }
  if (m.t === "rules_updated") {
    updateRuleUI(m.rules);
    return;
  }
  if (m.t === "room_state") {
    applyRoomState(m.state);
    return;
  }
  if (m.t === "error") {
    statusEl.textContent = `error: ${m.message}`;
    return;
  }
});

function join(roomId?: string) {
  const name = `Kim-${Math.floor(Math.random() * 1000)}`;
  net.send({ t: "join", roomId: roomId || "lobby", name });
}

rejoinBtn.onclick = () => {
  const rid = roomIdEl.value.trim() || "lobby";
  // 데모: 새로고침 없이 재조인하려면 서버에서 기존 연결의 룸 이동 로직 추가 필요
  // MVP에서는 그냥 새로고침 권장
  alert("MVP에서는 탭 새로고침 후 Room ID를 바꾸는 걸 권장! (다음 단계에서 이동 지원 추가)");
};

gravityEl.oninput = () => {
  const g = Number(gravityEl.value);
  gval.textContent = `(${g.toFixed(1)})`;
  net.send({ t: "set_rules", rules: { gravity: g } });
};

speedEl.oninput = () => {
  const s = Number(speedEl.value);
  sval.textContent = `(${s.toFixed(1)})`;
  net.send({ t: "set_rules", rules: { speedMultiplier: s } });
};

function ensurePlayerMesh(id: string) {
  if (meshes.has(id)) return meshes.get(id);
  const box = MeshBuilder.CreateBox(`p-${id}`, { size: 1.2 }, scene);
  const mat = new StandardMaterial(`m-${id}`, scene);
  // 색 지정은 안 했지만(요청 없어서), 기본 머티리얼로도 구분은 됨
  box.material = mat;
  meshes.set(id, box);
  return box;
}

function applyRoomState(state: RoomState) {
  // 룰 동기화
  updateRuleUI(state.rules);

  // 존재하지 않는 플레이어 메쉬 제거
  for (const id of Array.from(meshes.keys())) {
    if (!state.players[id]) {
      const mesh = meshes.get(id);
      mesh?.dispose?.();
      meshes.delete(id);
    }
  }

  // 플레이어 메쉬 업데이트
  for (const [id, p] of Object.entries(state.players)) {
    const mesh = ensurePlayerMesh(id);
    mesh.position.x = p.pos.x;
    mesh.position.z = p.pos.y; // y를 z로 매핑(탑다운 느낌)
    mesh.position.y = 0.6;
  }
}

// 입력 → 서버로 전송
let seq = 0;
const keys = new Set<string>();
window.addEventListener("keydown", (e) => keys.add(e.key.toLowerCase()));
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

setInterval(() => {
  if (!net.isOpen()) {
    statusEl.textContent = "connecting...";
    return;
  }
  if (!myId) {
    // 최초 1회 join
    join(roomIdEl.value.trim() || "lobby");
    return;
  }

  const dir = { x: 0, y: 0 };
  if (keys.has("a") || keys.has("arrowleft")) dir.x -= 1;
  if (keys.has("d") || keys.has("arrowright")) dir.x += 1;
  if (keys.has("w") || keys.has("arrowup")) dir.y += 1;
  if (keys.has("s") || keys.has("arrowdown")) dir.y -= 1;

  seq += 1;
  net.send({ t: "input", seq, dir });
}, 50); // 20Hz input

engine.runRenderLoop(() => {
  scene.render();
});

window.addEventListener("resize", () => engine.resize());
