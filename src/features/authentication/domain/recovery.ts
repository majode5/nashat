/**
 * A password-reset link signs the user in with a "recovery" session. The
 * "set a new password" form (which does not ask for the current password) is
 * only offered within this window after the link was opened.
 */
export const RECOVERY_WINDOW_SECONDS = 30 * 60;

export function isRecoveryActive(recoveredAt: number | undefined, nowSeconds: number): boolean {
  return (
    recoveredAt !== undefined &&
    nowSeconds - recoveredAt >= -60 &&
    nowSeconds - recoveredAt <= RECOVERY_WINDOW_SECONDS
  );
}
