/**
 * Best-effort mirror of local writes to Supabase. Every call is fire-and-forget:
 * the UI never waits on (or breaks because of) the network.
 */
import { ensureAuth, supabase } from "./supabase";
import { getMedia } from "./media";
import type { ChatMessage, GameRecord, Profile, Slice } from "./types";

async function run(label: string, fn: (uid: string) => Promise<unknown>) {
  if (!supabase) return;
  try {
    const uid = await ensureAuth();
    if (!uid) return;
    await fn(uid);
  } catch (e) {
    console.warn(`[sync] ${label} failed`, e);
  }
}

async function uploadIfLocal(uid: string, url: string | undefined): Promise<string | undefined> {
  if (!supabase || !url) return url;
  let blob: Blob | null = null;
  if (url.startsWith("idb:")) blob = await getMedia(url);
  else if (url.startsWith("data:image/jpeg") || url.startsWith("data:image/png")) blob = await (await fetch(url)).blob();
  if (!blob) return url;
  const path = `${uid}/${Date.now()}.${blob.type.includes("video") ? "webm" : "jpg"}`;
  const { error } = await supabase.storage.from("media").upload(path, blob, { contentType: blob.type, upsert: true });
  if (error) throw error;
  return supabase.storage.from("media").getPublicUrl(path).data.publicUrl;
}

/** Local ids (seed-*, id-*) aren't UUIDs, so only real auth users are mirrored as foreign keys. */
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export const sync = {
  upsertProfile: (p: Profile) =>
    run("profile", async (uid) => {
      const photo = await uploadIfLocal(uid, p.rightNowUrl);
      const inset = await uploadIfLocal(uid, p.rightNowInsetUrl);
      await supabase!.from("profiles").upsert({
        id: uid,
        name: p.name,
        age: p.age,
        city: p.city,
        gender: p.gender,
        gender_label: p.genderLabel ?? null,
        orientation: p.orientation,
        meet: p.meet,
        looking_for: p.lookingFor,
        quiz: p.quiz,
        interests: p.interests,
        right_now_photo_url: photo,
        right_now_inset_url: inset,
      });
    }),
  like: (_me: string, target: string) =>
    run("like", async (uid) => {
      if (isUuid(target)) await supabase!.from("likes").upsert({ from_id: uid, to_id: target });
    }),
  message: (m: ChatMessage) =>
    run("message", async (uid) => {
      if (isUuid(m.matchId)) await supabase!.from("messages").insert({ match_id: m.matchId, from_id: uid, text: m.text, source: m.source ?? "chat" });
    }),
  gameSession: (g: GameRecord) =>
    run("game", async () => {
      if (isUuid(g.matchId))
        await supabase!.from("game_sessions").insert({
          match_id: g.matchId,
          game_type: g.gameType,
          state: { turns: g.turns, messages: g.messages, keepsake: g.keepsake ?? null },
          started_at: new Date(g.startedAt).toISOString(),
          ended_at: g.endedAt ? new Date(g.endedAt).toISOString() : null,
          ratings: g.ratings,
        });
    }),
  slice: (s: Slice) =>
    run("slice", async (uid) => {
      const media = await uploadIfLocal(uid, s.mediaUrl);
      await supabase!.from("slices").insert({ user_id: uid, slot: s.slot, media_url: media, kind: s.kind, late_by_min: s.lateByMin });
    }),
  block: (_me: string, target: string) =>
    run("block", async (uid) => {
      if (isUuid(target)) await supabase!.from("blocks").upsert({ blocker_id: uid, blocked_id: target });
    }),
  report: (_me: string, target: string, reason: string) =>
    run("report", async (uid) => {
      await supabase!.from("reports").insert({ reporter_id: uid, target_ref: target, reason });
    }),
};

/** Pull real (non-seed) profiles that RLS lets us see. */
export async function fetchRemoteProfiles(): Promise<Profile[]> {
  if (!supabase) return [];
  try {
    const uid = await ensureAuth();
    const { data, error } = await supabase.from("profiles").select("*").neq("id", uid ?? "").limit(50);
    if (error || !data) return [];
    return data.map((r) => ({
      id: r.id,
      name: r.name,
      age: r.age,
      city: r.city,
      gender: r.gender,
      genderLabel: r.gender_label ?? undefined,
      orientation: r.orientation,
      meet: r.meet,
      lookingFor: r.looking_for,
      quiz: r.quiz,
      interests: r.interests ?? [],
      rightNowUrl: r.right_now_photo_url,
      rightNowInsetUrl: r.right_now_inset_url ?? undefined,
      rightNowAt: new Date(r.updated_at ?? Date.now()).getTime(),
    }));
  } catch {
    return [];
  }
}
