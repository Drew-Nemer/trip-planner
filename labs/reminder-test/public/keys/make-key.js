/**
 * A new private key for sending notifications (VAPID, a P-256 key), as the
 * text a server keeps in its settings. The public half is worked out from it,
 * so this is the only thing anyone has to copy.
 */
export async function makePrivateKey() {
  const { privateKey } = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign"],
  );
  return (await crypto.subtle.exportKey("jwk", privateKey)).d;
}

/**
 * The host's form for adding the key, with everything but the key filled in.
 * `place` is "team/project", from the part of this page's address after "#",
 * which browsers don't send to any server. Null when it isn't one.
 */
export function settingsLink(place) {
  if (!/^[a-z0-9-]{1,100}\/[a-z0-9-]{1,100}$/.test(place)) return null;
  const query = new URLSearchParams({
    create: "1",
    key: "VAPID_PRIVATE_KEY",
    envs: "production",
    type: "secret",
  });
  return `https://vercel.com/${place}/settings/environment-variables?${query}`;
}
