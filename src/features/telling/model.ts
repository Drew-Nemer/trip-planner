import "server-only";

/**
 * Which model reads what was told, such as "deepseek/deepseek-v4.1-flash", or
 * null when none does. Without it the words are read by rules, on this server,
 * and nothing is sent to anyone.
 */
export const tellingModel = () => process.env.TELLING_MODEL?.trim() || null;

const MAKERS: Record<string, string> = { deepseek: "DeepSeek", zai: "GLM" };

/** What people call it, for the page that says where their words go. */
export function makerOf(model: string): string {
  const [maker] = model.split("/");
  return MAKERS[maker] ?? maker;
}

/**
 * How a model is asked, whatever for. Only by who keeps nothing of it and
 * doesn't train on it, and only out of the month that is paid for already:
 * once that is used up, the app does without, and nothing more is billed.
 */
export const ASKS_PRIVATELY = {
  reasoning: "none",
  telemetry: { recordInputs: false, recordOutputs: false },
  providerOptions: {
    gateway: {
      only: ["token-pass"],
      zeroDataRetention: true,
      disallowPromptTraining: true,
      tags: ["telling"],
    },
  },
} satisfies {
  reasoning: "none";
  telemetry: object;
  providerOptions: { gateway: object };
};
