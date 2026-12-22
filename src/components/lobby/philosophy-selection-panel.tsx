"use client";

import { useState, useTransition } from "react";
import { Building2, Dumbbell, Flame, Handshake, Landmark, Megaphone, Sprout, Trophy, type LucideIcon } from "lucide-react";
import { selectPhilosophyAction } from "@/app/lobby/actions";
import { ClubBadge } from "@/components/game/club-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { PHILOSOPHIES, getPhilosophyById } from "@/lib/lobby/prestige";
import type { ActionResult, LobbyClub } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  talentschmiede: Sprout,
  transfergenie: Handshake,
  serienmeister: Trophy,
  sponsoren_liebling: Megaphone,
  trainings_weltmeister: Dumbbell,
  underdog: Flame,
  traditionsverein: Landmark,
  vereinsbauer: Building2,
};

function PhilosophyIcon({ id }: { id: string }) {
  const Icon = ICONS[id] ?? Trophy;
  return (
    <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--sc-surface-2)] text-[var(--sc-lime)]">
      <Icon className="h-5 w-5" />
    </span>
  );
}

function PrestigeReward({ points }: { points: number }) {
  return (
    <span className="shrink-0 text-right">
      <span className="block text-lg font-bold leading-tight tabular-nums text-[var(--sc-lime)]">+{points}</span>
      <span className="block text-xs text-[var(--sc-muted)]">Prestige</span>
    </span>
  );
}

export function PhilosophySelectionPanel({
  clubs,
  gameId,
  ownClub,
  onStatus,
}: {
  clubs: LobbyClub[];
  gameId: string;
  ownClub?: LobbyClub;
  onStatus: (status: ActionResult | null) => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [confirmPhilosophyId, setConfirmPhilosophyId] = useState<string | null>(null);
  const philosophyChosen = clubs.filter((club) => club.philosophy_id).length;
  const ownPhilosophy = ownClub?.philosophy_id ? getPhilosophyById(ownClub.philosophy_id) : null;

  function choosePhilosophy(philosophyId: string) {
    onStatus(null);
    setConfirmPhilosophyId(null);
    startTransition(async () => {
      const result = await selectPhilosophyAction(gameId, philosophyId);
      onStatus(result);
    });
  }

  return (
    <Panel id="philosophie">
      <PanelHeader>
        <div>
          <PanelTitle>Vereinsphilosophie</PanelTitle>
          <PanelDescription>
            Dein Langzeitziel für die ganze Runde. Alle sehen, was die anderen gewählt haben.
          </PanelDescription>
        </div>
        <Badge tone={philosophyChosen === clubs.length ? "green" : "neutral"}>
          {philosophyChosen}/{clubs.length} gewählt
        </Badge>
      </PanelHeader>

      {ownPhilosophy ? (
        <div className="flex items-center gap-4 rounded-xl border border-[var(--sc-lime)]/60 bg-[var(--sc-lime)]/10 p-4">
          <PhilosophyIcon id={ownPhilosophy.id} />
          <div className="min-w-0 flex-1">
            <p className="font-bold">{ownPhilosophy.label}</p>
            <p className="text-sm text-[var(--sc-muted)]">{ownPhilosophy.goal}</p>
          </div>
          <PrestigeReward points={ownPhilosophy.reward} />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {PHILOSOPHIES.map((philosophy) => {
            const isConfirming = confirmPhilosophyId === philosophy.id;
            return (
              <div
                key={philosophy.id}
                className={cn(
                  "flex flex-col rounded-xl border p-4 transition",
                  isConfirming
                    ? "border-[var(--sc-amber)] bg-[var(--sc-amber)]/10"
                    : "border-[var(--sc-line)] bg-black/20 hover:border-[var(--sc-line-strong)]",
                  isPending && "pointer-events-none opacity-60",
                  confirmPhilosophyId && !isConfirming && "opacity-50",
                )}
              >
                <div className="flex flex-1 items-start gap-3">
                  <PhilosophyIcon id={philosophy.id} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">{philosophy.label}</p>
                    <p className="mt-0.5 text-sm text-[var(--sc-muted)]">{philosophy.goal}</p>
                  </div>
                  <PrestigeReward points={philosophy.reward} />
                </div>

                {!isConfirming ? (
                  <Button
                    className="mt-3 w-full"
                    disabled={isPending || Boolean(confirmPhilosophyId)}
                    onClick={() => setConfirmPhilosophyId(philosophy.id)}
                    type="button"
                    variant="secondary"
                  >
                    Wählen
                  </Button>
                ) : (
                  <div className="mt-3 space-y-2">
                    <p className="text-sm">
                      <span className="font-medium">{philosophy.label}</span> wirklich wählen? Die Entscheidung ist
                      endgültig und kann nicht geändert werden.
                    </p>
                    <div className="flex gap-2">
                      <Button className="flex-1" disabled={isPending} onClick={() => choosePhilosophy(philosophy.id)} type="button">
                        Bestätigen
                      </Button>
                      <Button
                        className="flex-1"
                        disabled={isPending}
                        onClick={() => setConfirmPhilosophyId(null)}
                        type="button"
                        variant="ghost"
                      >
                        Abbrechen
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-5 space-y-2">
        <p className="text-sm font-semibold">Das haben die Manager gewählt</p>
        {clubs.map((club) => {
          const philosophy = club.philosophy_id ? getPhilosophyById(club.philosophy_id) : null;
          return (
            <div
              key={club.id}
              className="flex items-center gap-3 rounded-xl border border-[var(--sc-line)] bg-black/20 px-3 py-2"
            >
              <ClubBadge clubColor={club.club_color} clubName={club.club_name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{club.club_name}</p>
                <p className="truncate text-xs text-[var(--sc-muted)]">{club.manager_name}</p>
              </div>
              {philosophy ? (
                <Badge tone="blue">{philosophy.label}</Badge>
              ) : (
                <Badge tone="neutral">offen</Badge>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
