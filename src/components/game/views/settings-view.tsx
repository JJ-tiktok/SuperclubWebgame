"use client";

import {
  Settings,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import {
  deleteGameAction,
  updateGameSettingsAction,
} from "@/app/games/actions/lobby";
import { FinalSeasonControl } from "@/components/game/final-season-control";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import type {
  LobbySnapshot,
} from "@/lib/lobby/types";
import { cn } from "@/lib/utils";



export function SettingsView({
  isHost,
  snapshot,
}: {
  isHost: boolean;
  snapshot: LobbySnapshot;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const continentalCupEnabled = snapshot.game.settings.continental_cup_enabled !== false;
  const sponsoringEnabled = snapshot.game.settings.sponsoring_enabled !== false;
  const archetypesEnabled = snapshot.game.settings.archetypes_enabled !== false;

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Settings</PanelTitle>
            <PanelDescription>Allgemeine Einstellungen für diesen Spielstand.</PanelDescription>
          </div>
          <Settings size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Room</p>
            <p className="mt-2 font-mono text-lg font-semibold text-zinc-50">{snapshot.game.room_code}</p>
          </div>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Phase</p>
            <p className="mt-2 text-lg font-semibold text-zinc-50">{snapshot.game.phase}</p>
          </div>
          <div className="rounded-md border border-zinc-800 bg-zinc-900/70 p-4">
            <p className="text-xs font-medium uppercase text-zinc-500">Save</p>
            <p className="mt-2 text-lg font-semibold text-zinc-50">v{snapshot.game.save_version ?? 1}</p>
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHeader>
          <div>
            <PanelTitle>Spielregeln</PanelTitle>
            <PanelDescription>Diese Optionen gelten direkt für den laufenden Spielstand.</PanelDescription>
          </div>
          <Settings size={18} className="text-[var(--club-text)]" aria-hidden />
        </PanelHeader>
        <form action={updateGameSettingsAction} className="grid gap-3 md:grid-cols-3 xl:grid-cols-[1fr_1fr_1fr_auto] xl:items-end">
          <input name="game_id" type="hidden" value={snapshot.game.id} />
          <input name="room_code" type="hidden" value={snapshot.game.room_code} />
          <input name="continental_cup_enabled" type="hidden" value="0" />
          <input name="sponsoring_enabled" type="hidden" value="0" />
          <input name="archetypes_enabled" type="hidden" value="0" />
          <FeatureToggle
            defaultChecked={continentalCupEnabled}
            disabled={!isHost}
            label="Continental Cup"
            name="continental_cup_enabled"
            text="Turnier nach geraden Saisons zwischen Saisonabschluss und Saisonpause."
          />
          <FeatureToggle
            defaultChecked={sponsoringEnabled}
            disabled={!isHost}
            label="Sponsoring"
            name="sponsoring_enabled"
            text="Sponsorenverträge, Sponsoren-Ziele und Sponsoren-Effekte."
          />
          <FeatureToggle
            defaultChecked={archetypesEnabled}
            disabled={!isHost}
            label="Archetypes"
            name="archetypes_enabled"
            text="Archetype-Duelle im Angriffsdrittel und passende Anzeigen."
          />
          {isHost ? (
            <Button className="h-11" type="submit">
              Speichern
            </Button>
          ) : (
            <Badge tone="neutral">Nur Host</Badge>
          )}
        </form>
      </Panel>

      {isHost ? <FinalSeasonControl game={snapshot.game} /> : null}

      {isHost ? (
        <Panel className="border-rose-950 bg-rose-950/30">
          <PanelHeader>
            <div>
              <PanelTitle>Spielstand löschen</PanelTitle>
              <PanelDescription>Entfernt diese Lobby und alle zugehörigen Daten dauerhaft.</PanelDescription>
            </div>
            <Trash2 size={18} className="text-rose-300" aria-hidden />
          </PanelHeader>
          {!confirmDelete ? (
            <Button className="border-rose-900 text-rose-100 hover:bg-rose-950" onClick={() => setConfirmDelete(true)} type="button" variant="outline">
              <Trash2 size={16} aria-hidden />
              Löschen vorbereiten
            </Button>
          ) : (
            <div className="rounded-md border border-rose-800 bg-rose-950/70 p-4">
              <p className="text-sm font-medium text-rose-100">Diesen Spielstand wirklich löschen?</p>
              <p className="mt-1 text-sm text-rose-200/75">Diese Aktion kann nicht rückgängig gemacht werden.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <form action={deleteGameAction}>
                  <input name="game_id" type="hidden" value={snapshot.game.id} />
                  <Button className="bg-rose-600 text-white hover:bg-rose-500" type="submit">
                    Endgültig löschen
                  </Button>
                </form>
                <Button onClick={() => setConfirmDelete(false)} type="button" variant="secondary">
                  Abbrechen
                </Button>
              </div>
            </div>
          )}
        </Panel>
      ) : null}
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="settings" />
    </div>
  );
}

export function FeatureToggle({
  defaultChecked,
  disabled,
  label,
  name,
  text,
}: {
  defaultChecked: boolean;
  disabled?: boolean;
  label: string;
  name: string;
  text: string;
}) {
  return (
    <label className={cn("flex min-h-20 cursor-pointer items-start gap-3 rounded-md border border-zinc-800 bg-zinc-900/70 p-3", disabled ? "cursor-default opacity-70" : "")}>
      <input
        className="mt-1 h-4 w-4 rounded border-zinc-600 bg-zinc-900 text-lime-400 focus:ring-lime-300"
        defaultChecked={defaultChecked}
        disabled={disabled}
        name={name}
        type="checkbox"
        value="1"
      />
      <span>
        <span className="block text-sm font-semibold text-zinc-100">{label}</span>
        <span className="mt-1 block text-xs text-zinc-500">{defaultChecked ? "Aktiv" : "Ausgeschaltet"} - {text}</span>
      </span>
    </label>
  );
}
