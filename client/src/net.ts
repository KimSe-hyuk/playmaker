import { pack, safeParseS2C } from "./protocol";
import type { C2S, S2C } from "./protocol";

export class NetClient {
  private ws: WebSocket | null = null;
  private onMsg: ((m: S2C) => void) | null = null;

  connect(url: string, onMsg: (m: S2C) => void) {
    this.onMsg = onMsg;
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      // 연결 자체는 여기서 완료, join은 외부에서 호출
    };

    this.ws.onmessage = (ev) => {
      const m = safeParseS2C(String(ev.data));
      if (m && this.onMsg) this.onMsg(m);
    };
  }

  isOpen() {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  send(msg: C2S) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(pack(msg));
  }
}
