// The server's push identity: a key pair made once and kept in the host's
// settings. The private half never leaves the server.

/** The key pair from the environment, or null when it has not been set. */
export function vapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}
