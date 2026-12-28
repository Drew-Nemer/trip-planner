/**
 * The kind of device behind a request, for the log: enough to tell a test on
 * the iPhone from a look on a Mac. Calendar apps name themselves differently
 * from browsers ("iOS/27.1 … dataaccessd", "macOS/27.0 … CalendarAgent").
 */
export function deviceKind(userAgent) {
  const text = userAgent ?? "";
  if (/iPhone|iPad|\biOS\//.test(text)) return "iPhone";
  if (/Mac/i.test(text)) return "Mac";
  return "other";
}
