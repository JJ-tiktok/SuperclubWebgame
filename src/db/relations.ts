import { relations } from "drizzle-orm/relations";
import { clubs, clubStaff, staffCards, staffOffers, games, gameMembers, draftRounds, auctions, players, transactions, cpuTeams, cpuLineups, seasonParticipants, fixtures, clubGameChangers, matchNews, clubPlayers, transferOffers, poachRequests, investments, bids, continentalParticipants, continentalCpuTeams, continentalTournaments, scoutingDraws, gameSaves, continentalCpuLineups, continentalFixtures, clubSponsorContracts, sponsorDeals, prestigeAwards, clubTemplates, gameEvents, gameChangerCards, clubPendingEffects, seasonStandings } from "./schema";

export const clubStaffRelations = relations(clubStaff, ({one}) => ({
	club: one(clubs, {
		fields: [clubStaff.clubId],
		references: [clubs.id]
	}),
	staffCard: one(staffCards, {
		fields: [clubStaff.staffCardId],
		references: [staffCards.id]
	}),
}));

export const clubsRelations = relations(clubs, ({one, many}) => ({
	clubStaffs: many(clubStaff),
	staffOffers: many(staffOffers),
	auctions_currentBidClubId: many(auctions, {
		relationName: "auctions_currentBidClubId_clubs_id"
	}),
	auctions_openedByClubId: many(auctions, {
		relationName: "auctions_openedByClubId_clubs_id"
	}),
	auctions_winningClubId: many(auctions, {
		relationName: "auctions_winningClubId_clubs_id"
	}),
	transactions: many(transactions),
	seasonParticipants: many(seasonParticipants),
	matchNews: many(matchNews),
	clubPlayers: many(clubPlayers, {
		relationName: "clubPlayers_clubId_clubs_id"
	}),
	transferOffers_createdByClubId: many(transferOffers, {
		relationName: "transferOffers_createdByClubId_clubs_id"
	}),
	transferOffers_fromClubId: many(transferOffers, {
		relationName: "transferOffers_fromClubId_clubs_id"
	}),
	transferOffers_responderClubId: many(transferOffers, {
		relationName: "transferOffers_responderClubId_clubs_id"
	}),
	transferOffers_toClubId: many(transferOffers, {
		relationName: "transferOffers_toClubId_clubs_id"
	}),
	poachRequests_fromClubId: many(poachRequests, {
		relationName: "poachRequests_fromClubId_clubs_id"
	}),
	poachRequests_toClubId: many(poachRequests, {
		relationName: "poachRequests_toClubId_clubs_id"
	}),
	investments: many(investments),
	bids: many(bids),
	continentalParticipants: many(continentalParticipants),
	continentalTournaments: many(continentalTournaments),
	scoutingDraws: many(scoutingDraws),
	clubSponsorContracts: many(clubSponsorContracts),
	prestigeAwards: many(prestigeAwards),
	clubPlayer: one(clubPlayers, {
		fields: [clubs.captainClubPlayerId],
		references: [clubPlayers.id],
		relationName: "clubs_captainClubPlayerId_clubPlayers_id"
	}),
	clubTemplate: one(clubTemplates, {
		fields: [clubs.clubTemplateId],
		references: [clubTemplates.id]
	}),
	game: one(games, {
		fields: [clubs.gameId],
		references: [games.id],
		relationName: "clubs_gameId_games_id"
	}),
	games: many(games, {
		relationName: "games_currentTurnClubId_clubs_id"
	}),
	clubGameChangers: many(clubGameChangers),
	clubPendingEffects: many(clubPendingEffects),
}));

export const staffCardsRelations = relations(staffCards, ({many}) => ({
	clubStaffs: many(clubStaff),
	staffOffers: many(staffOffers),
}));

export const staffOffersRelations = relations(staffOffers, ({one}) => ({
	staffCard: one(staffCards, {
		fields: [staffOffers.chosenCardId],
		references: [staffCards.id]
	}),
	club: one(clubs, {
		fields: [staffOffers.clubId],
		references: [clubs.id]
	}),
	game: one(games, {
		fields: [staffOffers.gameId],
		references: [games.id]
	}),
}));

export const gamesRelations = relations(games, ({one, many}) => ({
	staffOffers: many(staffOffers),
	gameMembers: many(gameMembers),
	draftRounds: many(draftRounds),
	auctions: many(auctions),
	transactions: many(transactions),
	seasonParticipants: many(seasonParticipants),
	fixtures: many(fixtures),
	matchNews: many(matchNews),
	transferOffers: many(transferOffers),
	poachRequests: many(poachRequests),
	investments: many(investments),
	continentalTournaments: many(continentalTournaments),
	scoutingDraws: many(scoutingDraws),
	gameSaves: many(gameSaves),
	clubSponsorContracts: many(clubSponsorContracts),
	prestigeAwards: many(prestigeAwards),
	clubs: many(clubs, {
		relationName: "clubs_gameId_games_id"
	}),
	gameEvents: many(gameEvents),
	club: one(clubs, {
		fields: [games.currentTurnClubId],
		references: [clubs.id],
		relationName: "games_currentTurnClubId_clubs_id"
	}),
	seasonStandings: many(seasonStandings),
}));

export const gameMembersRelations = relations(gameMembers, ({one}) => ({
	game: one(games, {
		fields: [gameMembers.gameId],
		references: [games.id]
	}),
}));

export const draftRoundsRelations = relations(draftRounds, ({one}) => ({
	game: one(games, {
		fields: [draftRounds.gameId],
		references: [games.id]
	}),
}));

export const auctionsRelations = relations(auctions, ({one, many}) => ({
	club_currentBidClubId: one(clubs, {
		fields: [auctions.currentBidClubId],
		references: [clubs.id],
		relationName: "auctions_currentBidClubId_clubs_id"
	}),
	game: one(games, {
		fields: [auctions.gameId],
		references: [games.id]
	}),
	club_openedByClubId: one(clubs, {
		fields: [auctions.openedByClubId],
		references: [clubs.id],
		relationName: "auctions_openedByClubId_clubs_id"
	}),
	player: one(players, {
		fields: [auctions.playerId],
		references: [players.id]
	}),
	club_winningClubId: one(clubs, {
		fields: [auctions.winningClubId],
		references: [clubs.id],
		relationName: "auctions_winningClubId_clubs_id"
	}),
	bids: many(bids),
}));

export const playersRelations = relations(players, ({many}) => ({
	auctions: many(auctions),
	clubPlayers: many(clubPlayers),
	transferOffers_offeredPlayerId: many(transferOffers, {
		relationName: "transferOffers_offeredPlayerId_players_id"
	}),
	transferOffers_targetPlayerId: many(transferOffers, {
		relationName: "transferOffers_targetPlayerId_players_id"
	}),
	poachRequests: many(poachRequests),
	scoutingDraws: many(scoutingDraws),
}));

export const transactionsRelations = relations(transactions, ({one}) => ({
	club: one(clubs, {
		fields: [transactions.clubId],
		references: [clubs.id]
	}),
	game: one(games, {
		fields: [transactions.gameId],
		references: [games.id]
	}),
}));

export const cpuLineupsRelations = relations(cpuLineups, ({one, many}) => ({
	cpuTeam: one(cpuTeams, {
		fields: [cpuLineups.cpuTeamId],
		references: [cpuTeams.id]
	}),
	fixtures_awayCpuLineupId: many(fixtures, {
		relationName: "fixtures_awayCpuLineupId_cpuLineups_id"
	}),
	fixtures_homeCpuLineupId: many(fixtures, {
		relationName: "fixtures_homeCpuLineupId_cpuLineups_id"
	}),
}));

export const cpuTeamsRelations = relations(cpuTeams, ({many}) => ({
	cpuLineups: many(cpuLineups),
	seasonParticipants: many(seasonParticipants),
}));

export const seasonParticipantsRelations = relations(seasonParticipants, ({one, many}) => ({
	club: one(clubs, {
		fields: [seasonParticipants.clubId],
		references: [clubs.id]
	}),
	cpuTeam: one(cpuTeams, {
		fields: [seasonParticipants.cpuTeamId],
		references: [cpuTeams.id]
	}),
	game: one(games, {
		fields: [seasonParticipants.gameId],
		references: [games.id]
	}),
	fixtures_awayParticipantId: many(fixtures, {
		relationName: "fixtures_awayParticipantId_seasonParticipants_id"
	}),
	fixtures_homeParticipantId: many(fixtures, {
		relationName: "fixtures_homeParticipantId_seasonParticipants_id"
	}),
	seasonStandings: many(seasonStandings),
}));

export const fixturesRelations = relations(fixtures, ({one, many}) => ({
	cpuLineup_awayCpuLineupId: one(cpuLineups, {
		fields: [fixtures.awayCpuLineupId],
		references: [cpuLineups.id],
		relationName: "fixtures_awayCpuLineupId_cpuLineups_id"
	}),
	seasonParticipant_awayParticipantId: one(seasonParticipants, {
		fields: [fixtures.awayParticipantId],
		references: [seasonParticipants.id],
		relationName: "fixtures_awayParticipantId_seasonParticipants_id"
	}),
	game: one(games, {
		fields: [fixtures.gameId],
		references: [games.id]
	}),
	cpuLineup_homeCpuLineupId: one(cpuLineups, {
		fields: [fixtures.homeCpuLineupId],
		references: [cpuLineups.id],
		relationName: "fixtures_homeCpuLineupId_cpuLineups_id"
	}),
	seasonParticipant_homeParticipantId: one(seasonParticipants, {
		fields: [fixtures.homeParticipantId],
		references: [seasonParticipants.id],
		relationName: "fixtures_homeParticipantId_seasonParticipants_id"
	}),
	matchNews: many(matchNews),
	clubGameChangers: many(clubGameChangers),
	clubPendingEffects: many(clubPendingEffects),
}));

export const matchNewsRelations = relations(matchNews, ({one}) => ({
	clubGameChanger: one(clubGameChangers, {
		fields: [matchNews.clubGameChangerId],
		references: [clubGameChangers.id]
	}),
	club: one(clubs, {
		fields: [matchNews.clubId],
		references: [clubs.id]
	}),
	fixture: one(fixtures, {
		fields: [matchNews.fixtureId],
		references: [fixtures.id]
	}),
	game: one(games, {
		fields: [matchNews.gameId],
		references: [games.id]
	}),
}));

export const clubGameChangersRelations = relations(clubGameChangers, ({one, many}) => ({
	matchNews: many(matchNews),
	club: one(clubs, {
		fields: [clubGameChangers.clubId],
		references: [clubs.id]
	}),
	fixture: one(fixtures, {
		fields: [clubGameChangers.fixtureId],
		references: [fixtures.id]
	}),
	gameChangerCard: one(gameChangerCards, {
		fields: [clubGameChangers.gameChangerCardId],
		references: [gameChangerCards.id]
	}),
	clubPendingEffects: many(clubPendingEffects),
}));

export const clubPlayersRelations = relations(clubPlayers, ({one, many}) => ({
	club: one(clubs, {
		fields: [clubPlayers.clubId],
		references: [clubs.id],
		relationName: "clubPlayers_clubId_clubs_id"
	}),
	player: one(players, {
		fields: [clubPlayers.playerId],
		references: [players.id]
	}),
	transferOffers_offeredClubPlayerId: many(transferOffers, {
		relationName: "transferOffers_offeredClubPlayerId_clubPlayers_id"
	}),
	transferOffers_targetClubPlayerId: many(transferOffers, {
		relationName: "transferOffers_targetClubPlayerId_clubPlayers_id"
	}),
	poachRequests: many(poachRequests),
	clubs: many(clubs, {
		relationName: "clubs_captainClubPlayerId_clubPlayers_id"
	}),
}));

export const transferOffersRelations = relations(transferOffers, ({one, many}) => ({
	club_createdByClubId: one(clubs, {
		fields: [transferOffers.createdByClubId],
		references: [clubs.id],
		relationName: "transferOffers_createdByClubId_clubs_id"
	}),
	club_fromClubId: one(clubs, {
		fields: [transferOffers.fromClubId],
		references: [clubs.id],
		relationName: "transferOffers_fromClubId_clubs_id"
	}),
	game: one(games, {
		fields: [transferOffers.gameId],
		references: [games.id]
	}),
	clubPlayer_offeredClubPlayerId: one(clubPlayers, {
		fields: [transferOffers.offeredClubPlayerId],
		references: [clubPlayers.id],
		relationName: "transferOffers_offeredClubPlayerId_clubPlayers_id"
	}),
	player_offeredPlayerId: one(players, {
		fields: [transferOffers.offeredPlayerId],
		references: [players.id],
		relationName: "transferOffers_offeredPlayerId_players_id"
	}),
	transferOffer: one(transferOffers, {
		fields: [transferOffers.parentOfferId],
		references: [transferOffers.id],
		relationName: "transferOffers_parentOfferId_transferOffers_id"
	}),
	transferOffers: many(transferOffers, {
		relationName: "transferOffers_parentOfferId_transferOffers_id"
	}),
	club_responderClubId: one(clubs, {
		fields: [transferOffers.responderClubId],
		references: [clubs.id],
		relationName: "transferOffers_responderClubId_clubs_id"
	}),
	clubPlayer_targetClubPlayerId: one(clubPlayers, {
		fields: [transferOffers.targetClubPlayerId],
		references: [clubPlayers.id],
		relationName: "transferOffers_targetClubPlayerId_clubPlayers_id"
	}),
	player_targetPlayerId: one(players, {
		fields: [transferOffers.targetPlayerId],
		references: [players.id],
		relationName: "transferOffers_targetPlayerId_players_id"
	}),
	club_toClubId: one(clubs, {
		fields: [transferOffers.toClubId],
		references: [clubs.id],
		relationName: "transferOffers_toClubId_clubs_id"
	}),
}));

export const poachRequestsRelations = relations(poachRequests, ({one}) => ({
	club_fromClubId: one(clubs, {
		fields: [poachRequests.fromClubId],
		references: [clubs.id],
		relationName: "poachRequests_fromClubId_clubs_id"
	}),
	game: one(games, {
		fields: [poachRequests.gameId],
		references: [games.id]
	}),
	clubPlayer: one(clubPlayers, {
		fields: [poachRequests.targetClubPlayerId],
		references: [clubPlayers.id]
	}),
	player: one(players, {
		fields: [poachRequests.targetPlayerId],
		references: [players.id]
	}),
	club_toClubId: one(clubs, {
		fields: [poachRequests.toClubId],
		references: [clubs.id],
		relationName: "poachRequests_toClubId_clubs_id"
	}),
}));

export const investmentsRelations = relations(investments, ({one}) => ({
	club: one(clubs, {
		fields: [investments.clubId],
		references: [clubs.id]
	}),
	game: one(games, {
		fields: [investments.gameId],
		references: [games.id]
	}),
}));

export const bidsRelations = relations(bids, ({one}) => ({
	auction: one(auctions, {
		fields: [bids.auctionId],
		references: [auctions.id]
	}),
	club: one(clubs, {
		fields: [bids.clubId],
		references: [clubs.id]
	}),
}));

export const continentalParticipantsRelations = relations(continentalParticipants, ({one, many}) => ({
	club: one(clubs, {
		fields: [continentalParticipants.clubId],
		references: [clubs.id]
	}),
	continentalCpuTeam: one(continentalCpuTeams, {
		fields: [continentalParticipants.continentalCpuTeamId],
		references: [continentalCpuTeams.id]
	}),
	continentalTournament: one(continentalTournaments, {
		fields: [continentalParticipants.tournamentId],
		references: [continentalTournaments.id]
	}),
	continentalFixtures_awayParticipantId: many(continentalFixtures, {
		relationName: "continentalFixtures_awayParticipantId_continentalParticipants_id"
	}),
	continentalFixtures_homeParticipantId: many(continentalFixtures, {
		relationName: "continentalFixtures_homeParticipantId_continentalParticipants_id"
	}),
	continentalFixtures_winnerParticipantId: many(continentalFixtures, {
		relationName: "continentalFixtures_winnerParticipantId_continentalParticipants_id"
	}),
}));

export const continentalCpuTeamsRelations = relations(continentalCpuTeams, ({many}) => ({
	continentalParticipants: many(continentalParticipants),
	continentalCpuLineups: many(continentalCpuLineups),
}));

export const continentalTournamentsRelations = relations(continentalTournaments, ({one, many}) => ({
	continentalParticipants: many(continentalParticipants),
	game: one(games, {
		fields: [continentalTournaments.gameId],
		references: [games.id]
	}),
	club: one(clubs, {
		fields: [continentalTournaments.winnerClubId],
		references: [clubs.id]
	}),
	continentalFixtures: many(continentalFixtures),
}));

export const scoutingDrawsRelations = relations(scoutingDraws, ({one}) => ({
	club: one(clubs, {
		fields: [scoutingDraws.clubId],
		references: [clubs.id]
	}),
	game: one(games, {
		fields: [scoutingDraws.gameId],
		references: [games.id]
	}),
	player: one(players, {
		fields: [scoutingDraws.playerId],
		references: [players.id]
	}),
}));

export const gameSavesRelations = relations(gameSaves, ({one}) => ({
	game: one(games, {
		fields: [gameSaves.gameId],
		references: [games.id]
	}),
}));

export const continentalFixturesRelations = relations(continentalFixtures, ({one}) => ({
	continentalCpuLineup_awayContinentalCpuLineupId: one(continentalCpuLineups, {
		fields: [continentalFixtures.awayContinentalCpuLineupId],
		references: [continentalCpuLineups.id],
		relationName: "continentalFixtures_awayContinentalCpuLineupId_continentalCpuLineups_id"
	}),
	continentalParticipant_awayParticipantId: one(continentalParticipants, {
		fields: [continentalFixtures.awayParticipantId],
		references: [continentalParticipants.id],
		relationName: "continentalFixtures_awayParticipantId_continentalParticipants_id"
	}),
	continentalCpuLineup_homeContinentalCpuLineupId: one(continentalCpuLineups, {
		fields: [continentalFixtures.homeContinentalCpuLineupId],
		references: [continentalCpuLineups.id],
		relationName: "continentalFixtures_homeContinentalCpuLineupId_continentalCpuLineups_id"
	}),
	continentalParticipant_homeParticipantId: one(continentalParticipants, {
		fields: [continentalFixtures.homeParticipantId],
		references: [continentalParticipants.id],
		relationName: "continentalFixtures_homeParticipantId_continentalParticipants_id"
	}),
	continentalTournament: one(continentalTournaments, {
		fields: [continentalFixtures.tournamentId],
		references: [continentalTournaments.id]
	}),
	continentalParticipant_winnerParticipantId: one(continentalParticipants, {
		fields: [continentalFixtures.winnerParticipantId],
		references: [continentalParticipants.id],
		relationName: "continentalFixtures_winnerParticipantId_continentalParticipants_id"
	}),
}));

export const continentalCpuLineupsRelations = relations(continentalCpuLineups, ({one, many}) => ({
	continentalFixtures_awayContinentalCpuLineupId: many(continentalFixtures, {
		relationName: "continentalFixtures_awayContinentalCpuLineupId_continentalCpuLineups_id"
	}),
	continentalFixtures_homeContinentalCpuLineupId: many(continentalFixtures, {
		relationName: "continentalFixtures_homeContinentalCpuLineupId_continentalCpuLineups_id"
	}),
	continentalCpuTeam: one(continentalCpuTeams, {
		fields: [continentalCpuLineups.continentalCpuTeamId],
		references: [continentalCpuTeams.id]
	}),
}));

export const clubSponsorContractsRelations = relations(clubSponsorContracts, ({one}) => ({
	club: one(clubs, {
		fields: [clubSponsorContracts.clubId],
		references: [clubs.id]
	}),
	sponsorDeal: one(sponsorDeals, {
		fields: [clubSponsorContracts.dealId],
		references: [sponsorDeals.id]
	}),
	game: one(games, {
		fields: [clubSponsorContracts.gameId],
		references: [games.id]
	}),
}));

export const sponsorDealsRelations = relations(sponsorDeals, ({many}) => ({
	clubSponsorContracts: many(clubSponsorContracts),
}));

export const prestigeAwardsRelations = relations(prestigeAwards, ({one}) => ({
	club: one(clubs, {
		fields: [prestigeAwards.clubId],
		references: [clubs.id]
	}),
	game: one(games, {
		fields: [prestigeAwards.gameId],
		references: [games.id]
	}),
}));

export const clubTemplatesRelations = relations(clubTemplates, ({many}) => ({
	clubs: many(clubs),
}));

export const gameEventsRelations = relations(gameEvents, ({one}) => ({
	game: one(games, {
		fields: [gameEvents.gameId],
		references: [games.id]
	}),
}));

export const gameChangerCardsRelations = relations(gameChangerCards, ({many}) => ({
	clubGameChangers: many(clubGameChangers),
}));

export const clubPendingEffectsRelations = relations(clubPendingEffects, ({one}) => ({
	club: one(clubs, {
		fields: [clubPendingEffects.clubId],
		references: [clubs.id]
	}),
	fixture: one(fixtures, {
		fields: [clubPendingEffects.fixtureId],
		references: [fixtures.id]
	}),
	clubGameChanger: one(clubGameChangers, {
		fields: [clubPendingEffects.sourceClubGameChangerId],
		references: [clubGameChangers.id]
	}),
}));

export const seasonStandingsRelations = relations(seasonStandings, ({one}) => ({
	game: one(games, {
		fields: [seasonStandings.gameId],
		references: [games.id]
	}),
	seasonParticipant: one(seasonParticipants, {
		fields: [seasonStandings.participantId],
		references: [seasonParticipants.id]
	}),
}));