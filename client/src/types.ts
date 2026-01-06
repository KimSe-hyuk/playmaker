export type Vec2 = { x: number; y: number };

export type RuleSet = {
  gravity: number;
  speedMultiplier: number;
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
