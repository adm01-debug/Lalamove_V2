export type CallerCheck =
  | { ok: true; userId: string; email: string | null }
  | { ok: false; status: 401 | 403 | 500; error: string };

type GetUserResult = {
  data: { user: { id: string; email?: string | null } | null } | null;
  error: unknown;
};

/**
 * O `userId`/`userEmail` do corpo so pode se referir ao dono do JWT: esta function grava em
 * `user_devices`/`auth_logs`/`new_device_alerts` com service_role e manda e-mail em nome da
 * empresa, entao aceitar o corpo como verdade suja a trilha de auditoria de outra pessoa.
 */
export function authorizeCaller(
  bodyUserId: string,
  bodyEmail: string,
  auth: GetUserResult,
): CallerCheck {
  if (auth.error) {
    return { ok: false, status: 500, error: "Internal server error" };
  }
  const caller = auth.data?.user;
  if (!caller?.id) return { ok: false, status: 401, error: "Unauthorized" };
  if (caller.id !== bodyUserId) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: userId nao corresponde ao usuario autenticado",
    };
  }
  const email = caller.email ?? null;
  if (email && bodyEmail.toLowerCase() !== email.toLowerCase()) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: userEmail nao corresponde ao usuario autenticado",
    };
  }
  return { ok: true, userId: caller.id, email };
}
