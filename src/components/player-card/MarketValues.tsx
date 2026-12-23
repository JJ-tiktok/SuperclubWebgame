import { Binoculars, Handshake } from "lucide-react";
import { formatMarketValue, type PlayerCardData } from "@/types/player-card";
import { cn } from "@/lib/utils";

export function MarketValues({ compact = false, market }: { compact?: boolean; market: PlayerCardData["market"] }) {
  return (
    <div
      className={cn(
        "sc-num grid grid-cols-2 overflow-hidden font-bold",
        compact ? "mt-2 border-t border-white/12 pt-2 text-[13px]" : "min-h-11 rounded-md border border-white/15 bg-black/15 text-xs",
      )}
    >
      <div className={cn("flex items-center gap-2 border-r border-white/15", compact ? "border-r-0" : "px-3 py-2")}>
        {compact ? null : <Handshake size={16} aria-hidden />}
        <span className="min-w-0">
          <span className="block leading-none">{formatMarketValue(market.transferFee, market.currency)}</span>
          <span className="mt-1 block text-[11px] font-medium text-zinc-400" title="Transferwert">Wert</span>
        </span>
      </div>
      <div className={cn("flex items-center justify-end gap-2 text-right", compact ? "" : "px-3 py-2")}>
        <span className="min-w-0">
          <span className="block leading-none">{formatMarketValue(market.scoutingFee, market.currency)}</span>
          <span className="mt-1 block text-[11px] font-medium text-zinc-400" title="Scoutingwert">Scouting</span>
        </span>
        {compact ? null : <Binoculars size={16} aria-hidden />}
      </div>
    </div>
  );
}
