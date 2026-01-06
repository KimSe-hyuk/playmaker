import type { RoomState, RuleSet, Vec2 } from "./types";

export type C2S =
  | { t: "join"; roomId?: string; name?: string }
  | { t: "input"; seq: number; dir: Vec2 }
  | { t: "set_rules"; rules: Partial<RuleSet> };

export type S2C =
  | { t: "hello"; playerId: string; roomId: string; rules: RuleSet }
  | { t: "room_state"; state: RoomState }
  | { t: "player_joined"; playerId: string; name: string }
  | { t: "player_left"; playerId: string }
  | { t: "rules_updated"; rules: RuleSet }
  | { t: "error"; message: string };

export function pack(msg: C2S): string {
  return JSON.stringify(msg);
}

export function safeParseS2C(raw: string): S2C | null {
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj.t !== "string") return null;
    return obj as S2C;
  } catch {
    return null;
  }
}
