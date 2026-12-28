/**
 * How the cookies that hold a signed-in session are kept. Only the server
 * ever reads the session, so page scripts are shut out of it, and once the
 * app is deployed it travels over HTTPS alone.
 */
export const sessionCookies = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};
