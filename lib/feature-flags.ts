import "server-only";

/**
 * License picker and /licenses pages (#60, #57, #61). Off unless LICENSE_PICKER is "on",
 * so phase 3 ships dark until checkout uses the chosen tier (#62).
 */
export function licensePickerEnabled(): boolean {
  return process.env.LICENSE_PICKER?.trim() === "on";
}
