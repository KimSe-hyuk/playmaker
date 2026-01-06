export type Vec2 = { x: number; y: number };

export type RuleSet = {
  gravity: number;         // 0 ~ 2
  speedMultiplier: number; // 0.5 ~ 3
};

export type PlayerState = {
  id: string;
  name: string;
  pos: Vec2;
  vel: Vec2;
  lastInputSeq: number;
};

export type RoomState = {
  roomId: string;
  rules: RuleSet;
  players: Record<string, PlayerState>;
};
