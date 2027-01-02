const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");

export const needsIdentity = ({ playerId, playerSecret }) =>
  !playerId || (!playerSecret && !!crypto.subtle);

export async function newIdentity() {
  if (!crypto.subtle) {
    return { id: Math.random().toString(36).slice(2), secret: "" };
  }
  const secret = hex(crypto.getRandomValues(new Uint8Array(16)));
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  return { id: `__s_${hex(digest)}`, secret };
}
