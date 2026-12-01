/** Words that say a contact will happen but not what it is for. */
const GENERIC = new Set(
  (
    'a again an and ask at back base be by call chat check circle client connect contact customer email ' +
    'follow followup for get in later lead meet meeting message next on out ping please prospect ' +
    'reach schedule send soon something sync talk the them then this to today tomorrow touch up ' +
    'us week with'
  ).split(' '),
);

/** True when an action names no specific thing or person, such as "Follow up with them" (D61). */
export const isVague = (text: string): boolean =>
  (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => !GENERIC.has(word)).length <
  1;
