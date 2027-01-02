export const isVoteSecret = (session) =>
  session.isSpectator &&
  !session.isVoteWatchingAllowed &&
  (session.isVoteInProgress || session.lockedVote >= 1);

export const mostVotes = (player) => (player && player.hasTwoVotes ? 2 : 1);

export const nextVote = (votes, player) =>
  (Number(votes) || 0) < mostVotes(player) ? (Number(votes) || 0) + 1 : 0;
