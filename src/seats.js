export const seatName = (player, index) =>
  (player && player.name) || `Seat ${index + 1}`;
