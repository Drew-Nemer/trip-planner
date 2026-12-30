/** The part of `web-push` the app uses. The package brings no types. */
declare module "web-push" {
  export class WebPushError extends Error {
    statusCode: number;
    body: string;
  }
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload: string,
    options: {
      vapidDetails: { subject: string; publicKey: string; privateKey: string };
      TTL: number;
      urgency: "very-low" | "low" | "normal" | "high";
      timeout: number;
    },
  ): Promise<{ statusCode: number }>;
}
