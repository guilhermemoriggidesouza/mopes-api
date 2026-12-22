import { ForbiddenException } from '@nestjs/common';
import { Role } from 'src/infra/role.enum';

export type Requester = {
  id?: number;
  role?: string;
  playerId?: number;
  orgId?: number;
};

export const isAdmin = (requester?: Requester) =>
  requester?.role === Role.Admin;

/**
 * Libera se quem pede tem uma das roles de `bypassRoles`, ou se o recurso
 * pedido é dele mesmo (ownId === resourceId). Caso contrário, 403.
 *
 * ex.: assertOwnerOr(req.user, req.user.playerId, id, Role.Admin, Role.Coach)
 */
export function assertOwnerOr(
  requester: Requester,
  ownId: number | string | undefined,
  resourceId: number | string,
  ...bypassRoles: Role[]
): void {
  if (bypassRoles.includes(requester?.role as Role)) return;
  if (
    ownId !== undefined &&
    ownId !== null &&
    String(ownId) === String(resourceId)
  ) {
    return;
  }
  throw new ForbiddenException();
}
