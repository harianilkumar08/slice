/**
 * Two-player transport. Uses a Supabase Realtime broadcast channel when configured
 * (works across devices); otherwise a BroadcastChannel (two tabs in one browser).
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export type WireMsg =
  | { t: "hello"; name: string; peer: string }
  | { t: "welcome"; name: string; peer: string }
  | { t: "action"; action: unknown; peer: string }
  | { t: "state"; state: unknown; peer: string }
  | { t: "bye"; peer: string };

export interface Transport {
  kind: "supabase" | "local";
  peerId: string;
  send(msg: WireMsg): void;
  onMessage(cb: (msg: WireMsg) => void): () => void;
  close(): void;
}

export function createTransport(room: string): Transport {
  const peerId = Math.random().toString(36).slice(2, 10);
  const listeners = new Set<(m: WireMsg) => void>();
  const emit = (m: WireMsg) => {
    if (m.peer !== peerId) listeners.forEach((l) => l(m));
  };

  if (supabase) {
    const ch: RealtimeChannel = supabase.channel(`game:${room}`, { config: { broadcast: { self: false, ack: false } } });
    const queue: WireMsg[] = [];
    let ready = false;
    ch.on("broadcast", { event: "msg" }, ({ payload }) => emit(payload as WireMsg)).subscribe((status) => {
      if (status === "SUBSCRIBED") {
        ready = true;
        queue.splice(0).forEach((m) => ch.send({ type: "broadcast", event: "msg", payload: m }));
      }
    });
    return {
      kind: "supabase",
      peerId,
      send: (m) => (ready ? void ch.send({ type: "broadcast", event: "msg", payload: m }) : void queue.push(m)),
      onMessage: (cb) => {
        listeners.add(cb);
        return () => listeners.delete(cb);
      },
      close: () => {
        void supabase!.removeChannel(ch);
      },
    };
  }

  const bc = new BroadcastChannel(`slice-game-${room}`);
  bc.onmessage = (e) => emit(e.data as WireMsg);
  return {
    kind: "local",
    peerId,
    send: (m) => bc.postMessage(m),
    onMessage: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    close: () => bc.close(),
  };
}
