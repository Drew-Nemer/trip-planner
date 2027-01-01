import { CHANGED_FIELDS } from "@/lib/changed-fields";
import { SENT_AS } from "@/lib/sent-as";
import { sendOnce } from "./send-once";

/**
 * Sends a form with an id for what it may add, so that the same form sent
 * again from the same page adds nothing twice. A form that edits sends one
 * too, which nobody reads.
 */
export function sendForm<Result>(
  action: (formData: FormData) => Promise<Result>,
  formData: FormData,
): Promise<Result> {
  const says = [...formData].filter(([name]) => name !== CHANGED_FIELDS);
  return sendOnce("forms", [[location.pathname, says]], ([as]) => {
    formData.set(SENT_AS, as);
    return action(formData);
  });
}
