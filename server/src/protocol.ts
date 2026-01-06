import type { RoomState, RuleSet, Vec2 } from "./types.js";

export type C2S =
  | { t: "join"; roomId?: string; name?: string }
  | { t: "input"; seq: number; dir: Vec2 } // dir: (-1..1, -1..1)
  | { t: "set_rules"; rules: Partial<RuleSet> };

export type S2C =
  | { t: "hello"; playerId: string; roomId: string; rules: RuleSet }
  | { t: "room_state"; state: RoomState }
  | { t: "player_joined"; playerId: string; name: string }
  | { t: "player_left"; playerId: string }
  | { t: "rules_updated"; rules: RuleSet }
  | { t: "error"; message: string };

export function safeParseC2S(raw: string): C2S | null {
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj.t !== "string") return null;
    return obj as C2S;
  } catch {
    return null;
  }
}

export function pack(msg: S2C): string {
  return JSON.stringify(msg);
}
