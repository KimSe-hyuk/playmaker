import type { PlayerState, RoomState, RuleSet, Vec2 } from "./types.js";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Room {
  readonly roomId: string;
  rules: RuleSet;
  players = new Map<string, PlayerState>();

  constructor(roomId: string) {
    this.roomId = roomId;
    this.rules = { gravity: 0.0, speedMultiplier: 1.0 };
  }

  addPlayer(player: PlayerState) {
    this.players.set(player.id, player);
  }

  removePlayer(playerId: string) {
    this.players.delete(playerId);
  }

  setRules(patch: Partial<RuleSet>) {
    if (patch.gravity !== undefined) this.rules.gravity = clamp(patch.gravity, 0, 2);
    if (patch.speedMultiplier !== undefined)
      this.rules.speedMultiplier = clamp(patch.speedMultiplier, 0.5, 3);
  }

  handleInput(playerId: string, seq: number, dir: Vec2) {
    const p = this.players.get(playerId);
    if (!p) return;

    // 입력은 서버가 받아서 속도에 반영(서버 권위)
    const dx = clamp(dir.x, -1, 1);
    const dy = clamp(dir.y, -1, 1);

    p.vel.x = dx * 6 * this.rules.speedMultiplier;
    p.vel.y = dy * 6 * this.rules.speedMultiplier;
    p.lastInputSeq = Math.max(p.lastInputSeq, seq);
  }

  tick(dt: number) {
    // 아주 단순한 물리(2D 탑다운 느낌)
    for (const p of this.players.values()) {
      // gravity는 y 방향에 가속도로만 적용(데모용)
      p.vel.y += this.rules.gravity * dt * 9.8;

      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;

      // 간단한 월드 경계( -20~20 )
      p.pos.x = clamp(p.pos.x, -20, 20);
      p.pos.y = clamp(p.pos.y, -20, 20);

      // 약간의 감쇠
      p.vel.x *= 0.90;
      p.vel.y *= 0.90;
    }
  }

  snapshot(): RoomState {
    const players: RoomState["players"] = {};
    for (const [id, p] of this.players) {
      players[id] = { ...p, pos: { ...p.pos }, vel: { ...p.vel } };
    }
    return { roomId: this.roomId, rules: { ...this.rules }, players };
  }
}
