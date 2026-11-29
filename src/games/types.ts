import type { ComponentType } from "react";
import type { Profile } from "../lib/types";
import type { GameDef, PlayerIdx, Session, SessionApi } from "./framework";

export interface GameViewProps<G, A> {
  api: SessionApi<G, A>;
  session: Session<G>;
  /** True for whoever owns the state (host, or solo player with a bot): runs AI side effects. */
  isOwner: boolean;
  bot: boolean;
  /** The bot's profile (demo mode) or the matched partner. */
  partner?: Profile;
  me?: Profile;
  onFact(about: PlayerIdx | "both", text: string): void;
}

export interface GameModule<G, A> {
  def: GameDef<G, A>;
  View: ComponentType<GameViewProps<G, A>>;
  winner?(g: G, names: [string, string]): string | undefined;
  keepsake?(g: G): { title: string; recap: string; lines: string[] } | undefined;
  learned?(g: G): string[];
}
