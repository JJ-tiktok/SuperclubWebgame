"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { BriefcaseBusiness, Handshake, Sprout, Swords, Target } from "lucide-react";
import {
  chooseBoardGoalAction,
  releaseContractPlayerAction,
  renewContractAction,
  signSeasonSponsorAction,
  submitContractBidsAction,
} from "@/app/games/actions/rules2";
import { SponsorArt } from "@/components/game/art/game-art";
import { formatMoney } from "@/components/game/lib/dashboard-helpers";
import { GameIds, getLinkLabel, LinkedPlayerArt, PlayerChoiceCards, POSITION_LABELS, StarRow } from "@/components/game/office/player-choice";
import { ViewGuidePanel } from "@/components/game/shared/view-guide-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelDescription, PanelHeader, PanelTitle } from "@/components/ui/panel";
import { describeTargetRank } from "@/lib/lobby/superclub2";
import type { LobbyClub, LobbySnapshot, Rules2Snapshot } from "@/lib/lobby/types";
import { cn } from "@/lib/utils";

type SectionProps = { open: boolean; ownClub: LobbyClub; rules2: Rules2Snapshot; snapshot: LobbySnapshot };

/** Shows the reason when the server refused a decision. */
export function OfficeError() {
  const error = useSearchParams().get("office_error");
  return error ? (
    <p className="rounded-xl border border-amber-700 bg-amber-950/40 p-3 text-sm text-amber-100" role="alert">
      {error}
    </p>
  ) : null;
}

export function OfficeView({ ownClub, snapshot }: { ownClub: LobbyClub | undefined; snapshot: LobbySnapshot }) {
  const rules2 = snapshot.rules2;
  if (!ownClub || !rules2) {
    return (
      <Panel>
        <PanelTitle>Büro</PanelTitle>
        <PanelDescription>
          {ownClub ? "Das Büro gibt es nur in Runden mit den Regeln „Superclub 2.0“." : "Du siehst bei diesem Spiel zu und hast kein eigenes Büro."}
        </PanelDescription>
      </Panel>
    );
  }
  const props: SectionProps = { open: snapshot.game.phase === "off_season", ownClub, rules2, snapshot };
  const nlzOffers = rules2.offers.filter((offer) => offer.kind === "nlz");

  return (
    <div className="space-y-4">
      <OfficeError />
      {!props.open ? (
        <p className="rounded-xl border border-[var(--sc-line)] bg-[var(--sc-surface)]/60 p-3 text-sm text-[var(--sc-muted)]">
          Entscheidungen triffst du hier in der Saisonpause. Bis dahin siehst du den aktuellen Stand.
        </p>
      ) : null}
      <PokerPanel {...props} />
      <ContractsPanel {...props} />
      <BoardGoalPanel {...props} />
      {nlzOffers.length > 0 ? (
        <Panel id="talents">
          <PanelHeader>
            <div>
              <PanelTitle>Talente aus deinem Nachwuchszentrum</PanelTitle>
              <PanelDescription>Je höher das mögliche Maximum, desto schwächer startet das Talent.</PanelDescription>
            </div>
            <Sprout size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
          </PanelHeader>
          <div className="space-y-6">
            {nlzOffers.map((offer, index) => (
              <div key={offer.id}>
                {nlzOffers.length > 1 ? <h3 className="mb-2 font-semibold">Talent {index + 1}</h3> : null}
                <PlayerChoiceCards money={ownClub.money} offer={offer} snapshot={snapshot} />
              </div>
            ))}
          </div>
        </Panel>
      ) : null}
      <SeasonSponsorPanel {...props} />
      <ViewGuidePanel roomCode={snapshot.game.room_code} view="office" />
    </div>
  );
}

function BoardGoalPanel({ open, rules2, snapshot }: SectionProps) {
  const { chosen, last_rank, options } = rules2.board;
  return (
    <Panel id="board">
      <PanelHeader>
        <div>
          <PanelTitle>Vorstandsziel für Saison {snapshot.game.settings.seasonNumber ?? 1}</PanelTitle>
          <PanelDescription>
            {last_rank ? `Letzte Saison: Platz ${last_rank} in der Liga.` : "Gemessen wird dein Platz in der Liga, CPU-Teams zählen mit."}
          </PanelDescription>
        </div>
        <Target size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 md:grid-cols-3">
        {options.map((option) => {
          const active = chosen?.option_id === option.id;
          return (
            <form
              action={chooseBoardGoalAction}
              className={cn("flex flex-col rounded-xl border p-4", active ? "border-[var(--sc-lime)] bg-[var(--sc-lime)]/10" : "border-[var(--sc-line)] bg-black/20")}
              key={option.id}
            >
              <GameIds snapshot={snapshot} />
              <input name="option_id" type="hidden" value={option.id} />
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold">{option.label}</h3>
                <span className="sc-num text-lg font-bold text-[var(--sc-lime)]">+{option.reward}</span>
              </div>
              <p className="mt-1 flex-1 text-sm text-[var(--sc-muted)]">
                {describeTargetRank(active && chosen?.target_rank ? chosen.target_rank : option.targetRank)}
              </p>
              <p className="mt-2 text-xs text-[var(--sc-muted)]">{option.penalty < 0 ? `Verfehlt: ${option.penalty} Prestige` : "Verfehlt: keine Folgen"}</p>
              {active ? (
                <p className="mt-3 flex min-h-11 items-center justify-center rounded-lg border border-[var(--sc-lime)]/60 text-sm font-semibold text-[var(--sc-lime)]">
                  {chosen.status === "met" ? "Erreicht" : chosen.status === "failed" ? "Verfehlt" : "Dein Ziel"}
                </p>
              ) : open ? (
                <Button className="mt-3 w-full" type="submit" variant="secondary">
                  {chosen ? "Dazu wechseln" : "Wählen"}
                </Button>
              ) : null}
            </form>
          );
        })}
      </div>
    </Panel>
  );
}

const CONTRACT_STATE_LABEL = {
  none: { label: "Vertrag folgt zum Saisonstart", tone: "neutral" },
  running: { label: "läuft", tone: "neutral" },
  last_season: { label: "letzte Vertragssaison", tone: "amber" },
  pending: { label: "ausgelaufen", tone: "red" },
} as const;

function ContractsPanel({ open, ownClub, rules2, snapshot }: SectionProps) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const order = { pending: 0, last_season: 1, running: 2, none: 3 };
  const contracts = [...rules2.contracts].sort((a, b) => order[a.state] - order[b.state] || b.stars - a.stars);

  return (
    <Panel id="contracts">
      <PanelHeader>
        <div>
          <PanelTitle>Verträge deiner Stars</PanelTitle>
          <PanelDescription>Ab 4 Sternen läuft ein Vertrag drei Saisons. Danach verlängerst du oder lässt den Spieler ziehen.</PanelDescription>
        </div>
        <BriefcaseBusiness size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      {contracts.length === 0 ? <p className="text-sm text-[var(--sc-muted)]">Noch hat kein Spieler deines Kaders 4 Sterne.</p> : null}
      <ul className="space-y-2">
        {contracts.map((contract) => {
          const state = CONTRACT_STATE_LABEL[contract.state];
          const pending = contract.state === "pending";
          const affordable = ownClub.money >= contract.renewal_cost;
          return (
            <li className={cn("rounded-xl border p-3", pending ? "border-[var(--sc-amber)]/70 bg-[var(--sc-amber)]/[0.07]" : "border-[var(--sc-line)] bg-black/20")} key={contract.club_player_id}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                  <p className="font-semibold text-zinc-50">{contract.name}</p>
                  <p className="text-sm text-[var(--sc-muted)]">
                    {POSITION_LABELS[contract.position ?? ""] ?? "Spieler"} · <StarRow max={contract.stars} stars={contract.stars} />
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--sc-muted)] sm:block sm:text-right">
                  <Badge tone={state.tone}>{state.label}</Badge>
                  <p className="sm:mt-1">
                    {contract.ends_season && !pending ? `bis Saison ${contract.ends_season} · ` : ""}Verlängerung {formatMoney(contract.renewal_cost)}
                  </p>
                </div>
              </div>
              {pending && open ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--sc-line)] pt-3">
                  {confirmId === contract.club_player_id ? (
                    <form action={releaseContractPlayerAction} className="flex flex-wrap items-center gap-2">
                      <GameIds snapshot={snapshot} />
                      <input name="club_player_id" type="hidden" value={contract.club_player_id} />
                      <p className="w-full text-sm text-[var(--sc-amber)]">
                        {contract.name} verlässt deinen Kader sofort. Bei einem Zuschlag bekommst du die Hälfte des Gebots, mindestens {formatMoney(contract.release_minimum)}. Bietet niemand, gehst du leer aus.
                      </p>
                      <Button type="submit" variant="outline">
                        Ja, ziehen lassen
                      </Button>
                      <Button onClick={() => setConfirmId(null)} type="button" variant="ghost">
                        Zurück
                      </Button>
                    </form>
                  ) : (
                    <>
                      <form action={renewContractAction}>
                        <GameIds snapshot={snapshot} />
                        <input name="club_player_id" type="hidden" value={contract.club_player_id} />
                        <Button disabled={!affordable} type="submit">
                          Für {formatMoney(contract.renewal_cost)} verlängern
                        </Button>
                      </form>
                      <Button onClick={() => setConfirmId(contract.club_player_id)} type="button" variant="outline">
                        Ziehen lassen
                      </Button>
                      {!affordable ? <span className="text-sm text-[var(--sc-amber)]">Für die Verlängerung fehlt dir Geld.</span> : null}
                    </>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function PokerPanel({ ownClub, rules2, snapshot }: SectionProps) {
  const { poker } = rules2;
  if (poker.listings.length === 0) return null;
  const open = poker.listings.filter((listing) => listing.status === "open");
  const resolved = poker.listings.filter((listing) => listing.status !== "open");
  const biddable = open.filter((listing) => !listing.own_player);

  return (
    <Panel className={cn(poker.bidding_open && !poker.own_submitted && "border-[var(--sc-lime)]")} id="poker">
      <PanelHeader>
        <div>
          <PanelTitle>Vertragspoker</PanelTitle>
          <PanelDescription>
            {open.length === 0
              ? "Alle Gebote dieser Saisonpause sind aufgedeckt."
              : poker.deciding_clubs.length > 0
                ? `Geboten wird, sobald alle Verträge geklärt sind. Offen: ${poker.deciding_clubs.join(", ")}.`
                : poker.own_submitted
                  ? `Warten auf ${poker.waiting_for.join(", ")}. Danach werden alle Gebote aufgedeckt.`
                  : "Alle bieten verdeckt und gleichzeitig. Das höchste Gebot gewinnt und wird voll bezahlt."}
          </PanelDescription>
        </div>
        <Swords size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>

      {poker.bidding_open && !poker.own_submitted ? (
        <BidForm key={biddable.map((listing) => listing.id).join()} listings={biddable} money={ownClub.money} snapshot={snapshot} />
      ) : open.length > 0 ? (
        <ul className="space-y-2">
          {open.map((listing) => (
            <li className="flex items-center gap-4 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3" key={listing.id}>
              <LinkedPlayerArt className="h-14 w-11" player={listing} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{listing.name}</p>
                <StarRow max={listing.max_stars} stars={listing.stars} />
                <p className="text-sm text-[var(--sc-muted)]">{getLinkLabel(listing)}</p>
              </div>
              <p className="text-right text-sm text-[var(--sc-muted)]">
                {listing.own_player
                  ? "Dein ehemaliger Spieler"
                  : listing.own_bid === null
                    ? `Ab ${formatMoney(listing.minimum_bid)}`
                    : listing.own_bid > 0
                      ? `Dein Gebot: ${formatMoney(listing.own_bid)}`
                      : "Du hast gepasst"}
              </p>
            </li>
          ))}
        </ul>
      ) : null}

      {resolved.length > 0 ? (
        <ul className={cn("space-y-2", open.length > 0 && "mt-4 border-t border-[var(--sc-line)] pt-4")}>
          {resolved.map((listing) => (
            <li className="rounded-xl border border-[var(--sc-line)] bg-black/20 p-3" key={listing.id}>
              <p className="font-semibold">
                {listing.status === "sold" ? `${listing.name} wechselt zu ${listing.winning_club_name}` : `${listing.name} verlässt die Liga`}
              </p>
              <p className="mt-0.5 text-sm text-[var(--sc-muted)]">
                Vorher {listing.from_club_name ?? "ohne Verein"}
                {listing.status === "sold" && listing.price ? ` · Zuschlag ${formatMoney(listing.price)}` : " · kein gültiges Gebot"}
              </p>
              {listing.bids.length > 0 ? (
                <ul className="sc-num mt-2 flex flex-wrap gap-2 text-sm">
                  {listing.bids.map((bid) => (
                    <li className="rounded-md bg-white/5 px-2 py-1" key={bid.club_name}>
                      {bid.club_name}: {bid.amount > 0 ? formatMoney(bid.amount) : "gepasst"}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
}

function BidForm({ listings, money, snapshot }: { listings: Rules2Snapshot["poker"]["listings"]; money: number; snapshot: LobbySnapshot }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const amountOf = (id: string) => Math.round((Number((values[id] ?? "").replace(",", ".")) || 0) * 1_000_000);
  const total = listings.reduce((sum, listing) => sum + amountOf(listing.id), 0);
  const tooLow = listings.filter((listing) => amountOf(listing.id) > 0 && amountOf(listing.id) < listing.minimum_bid);
  const problem = total > money ? "Deine Gebote sind zusammen höher als dein Kontostand." : tooLow.length > 0 ? "Mindestens ein Gebot liegt unter dem Mindestgebot." : null;

  return (
    <form action={submitContractBidsAction}>
      <GameIds snapshot={snapshot} />
      <div className="grid gap-3 lg:grid-cols-2">
        {listings.map((listing) => (
          <div className="flex gap-4 rounded-xl border border-[var(--sc-line)] bg-black/20 p-3" key={listing.id}>
            <LinkedPlayerArt className="h-24 w-[4.8rem]" player={listing} />
            <div className="min-w-0 flex-1">
              <p className="font-semibold leading-tight">{listing.name}</p>
              <p className="text-sm text-[var(--sc-muted)]">
                {POSITION_LABELS[listing.position ?? ""] ?? "Spieler"} · vorher {listing.from_club_name ?? "ohne Verein"}
              </p>
              <StarRow max={listing.max_stars} stars={listing.stars} />
              <p className="text-sm text-[var(--sc-muted)]">{getLinkLabel(listing)}</p>
              <label className="mt-2 block text-sm">
                <span className="text-[var(--sc-muted)]">Dein Gebot in Mio. €, ab {formatMoney(listing.minimum_bid)}</span>
                <input
                  className="sc-num mt-1 h-11 w-full rounded-lg border border-[var(--sc-line-strong)] bg-[var(--sc-bg)] px-3 text-base"
                  inputMode="decimal"
                  name={`bid:${listing.id}`}
                  onChange={(event) => setValues((current) => ({ ...current, [listing.id]: event.target.value.replace(/[^\d.,]/g, "") }))}
                  placeholder="leer = passen"
                  value={values[listing.id] ?? ""}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button disabled={problem !== null || total === 0} type="submit">
          {total > 0 ? `Gebote über ${formatMoney(total)} abgeben` : "Gebote abgeben"}
        </Button>
        <Button name="pass_all" type="submit" value="1" variant="outline">
          Überall passen
        </Button>
        <p className={cn("text-sm", problem ? "text-[var(--sc-amber)]" : "text-[var(--sc-muted)]")} role="status">
          {problem ?? `Kontostand ${formatMoney(money)}. Abgegebene Gebote sind endgültig.`}
        </p>
      </div>
    </form>
  );
}

function SeasonSponsorPanel({ open, rules2, snapshot }: SectionProps) {
  const { available, chosen, options } = rules2.season_sponsor;
  if (!available && !chosen) return null;
  const shown = chosen ? options.filter((option) => option.id === chosen.option_id) : options;
  return (
    <Panel id="season-sponsor">
      <PanelHeader>
        <div>
          <PanelTitle>Saisonsponsor</PanelTitle>
          <PanelDescription>
            {chosen ? "Dein Vertrag für diese Saison." : "Deine großen Sponsorenverträge sind erfüllt. Diese Partner zahlen für eine Saison, ohne Prestige."}
          </PanelDescription>
        </div>
        <Handshake size={18} className="shrink-0 text-[var(--club-text)]" aria-hidden />
      </PanelHeader>
      <div className="grid gap-3 md:grid-cols-3">
        {shown.map((option) => (
          <form action={signSeasonSponsorAction} className="flex flex-col rounded-xl border border-[var(--sc-line)] bg-black/20 p-4" key={option.id}>
            <GameIds snapshot={snapshot} />
            <input name="option_id" type="hidden" value={option.id} />
            <SponsorArt className="h-16 w-full" name={option.name} />
            <h3 className="mt-3 font-semibold">{option.name}</h3>
            <p className="mt-1 flex-1 text-sm text-[var(--sc-muted)]">
              {[
                option.upfront > 0 ? `${formatMoney(option.upfront)} sofort` : null,
                option.bonus > 0 && option.targetRank ? `${formatMoney(option.bonus)} am Saisonende: ${describeTargetRank(option.targetRank)}` : null,
              ]
                .filter(Boolean)
                .join(", dazu ")}
            </p>
            {chosen ? (
              <p className="mt-3 text-sm font-semibold text-[var(--sc-lime)]">
                {chosen.status === "met" ? "Erfüllt" : chosen.status === "failed" ? "Ziel verfehlt" : "Unterschrieben"}
              </p>
            ) : open ? (
              <Button className="mt-3 w-full" type="submit" variant="secondary">
                Unterschreiben
              </Button>
            ) : null}
          </form>
        ))}
      </div>
    </Panel>
  );
}
