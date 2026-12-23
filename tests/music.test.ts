import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { DEFAULT_MUSIC, formatMusicSettings, getMusicTrack, parseMusicSettings } from "@/lib/game/music";

test("jede Phase hat ein passendes Stück, das als Datei vorliegt", () => {
  assert.equal(getMusicTrack("lobby"), "lobby");
  assert.equal(getMusicTrack("off_season"), "lobby");
  assert.equal(getMusicTrack("season"), "spieltag");
  assert.equal(getMusicTrack("champions_league"), "spieltag");
  assert.equal(getMusicTrack("season_end"), "saisonende");
  assert.equal(getMusicTrack("completed"), "saisonende");
  for (const track of ["lobby", "spieltag", "saisonende"]) assert.ok(existsSync(`public/audio/${track}.mp3`));
});

test("Musik ist anfangs aus und merkt sich gültige Einstellungen", () => {
  assert.deepEqual(parseMusicSettings(null), DEFAULT_MUSIC);
  assert.equal(DEFAULT_MUSIC.enabled, false);
  assert.deepEqual(parseMusicSettings("kaputt"), DEFAULT_MUSIC);
  assert.deepEqual(parseMusicSettings("on:999"), { enabled: true, volume: 100 });
  assert.deepEqual(parseMusicSettings(formatMusicSettings({ enabled: true, volume: 40 })), { enabled: true, volume: 40 });
});
