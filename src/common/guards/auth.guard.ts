import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  DepartmentRole,
  GlobalRole,
} from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { verifyAuthToken } from '../crypto/jwt.js';

export const IS_PUBLIC_KEY = 'isPublic';
export const GLOBAL_ROLES_KEY = 'globalRoles';
export const DEPARTMENT_ROLES_KEY = 'departmentRoles';

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
export const Roles = (...roles: GlobalRole[]) => SetMetadata(GLOBAL_ROLES_KEY, roles);
export const DepartmentRolesDecorator = (...roles: DepartmentRole[]) =>
  SetMetadata(DEPARTMENT_ROLES_KEY, roles);

export interface RequestActorMembership {
  departmentId: string;
  departmentSlug: string;
  role: DepartmentRole;
  expertise?: string | null;
}

export interface RequestActor {
  userId: string;
  email: string;
  name: string;
  globalRole: GlobalRole;
  memberships: RequestActorMembership[];
}

export type AuthenticatedRequest = Request & {
  actor?: RequestActor;
  cookies: Record<string, string>;
};

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestActor => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!req.actor) {
      throw new UnauthorizedException('Authentication required');
    }
    return req.actor;
  },
);

export const CurrentActorOptional = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestActor | null => {
    const req = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    return req.actor ?? null;
  },
);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (req.method === 'OPTIONS') {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    let token: string | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice('Bearer '.length).trim();
    } else if (req.cookies?.dcg_session) {
      token = req.cookies.dcg_session;
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Authentication required');
    }

    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) {
      throw new UnauthorizedException('Authentication secret is not configured');
    }

    const payload = verifyAuthToken(token, secret);
    if (!payload) {
      if (isPublic) {
        return true;
      }
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        globalRole: true,
        isActive: true,
        memberships: {
          select: {
            departmentId: true,
            role: true,
            expertise: true,
            department: {
              select: { slug: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      if (isPublic) {
        return true;
      }
      throw new ForbiddenException('Account is inactive or not found');
    }

    req.actor = {
      userId: user.id,
      email: user.email,
      name: user.name,
      globalRole: user.globalRole,
      memberships: user.memberships.map((m) => ({
        departmentId: m.departmentId,
        departmentSlug: m.department.slug,
        role: m.role,
        expertise: m.expertise,
      })),
    };

    if (isPublic) {
      return true;
    }

    // Check global role requirement
    const requiredGlobalRoles = this.reflector.getAllAndOverride<
      GlobalRole[] | undefined
    >(GLOBAL_ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (
      requiredGlobalRoles &&
      requiredGlobalRoles.length > 0 &&
      !requiredGlobalRoles.includes(user.globalRole)
    ) {
      throw new ForbiddenException('Insufficient global role permissions');
    }

    // Check department role requirement
    const requiredDeptRoles = this.reflector.getAllAndOverride<
      DepartmentRole[] | undefined
    >(DEPARTMENT_ROLES_KEY, [context.getHandler(), context.getClass()]);

    if (requiredDeptRoles && requiredDeptRoles.length > 0) {
      // If user is PLATFORM_ADMIN, they have override permission
      if (user.globalRole === GlobalRole.PLATFORM_ADMIN) {
        return true;
      }

      // Check for departmentId or slug in params/body/query
      const targetDept =
        req.params.departmentId ||
        req.params.departmentSlug ||
        req.params.slug ||
        req.body?.departmentId;

      const hasMatchingRole = req.actor.memberships.some((m) => {
        const matchesRole = requiredDeptRoles.includes(m.role);
        if (!targetDept) return matchesRole;
        return (
          matchesRole &&
          (m.departmentId === targetDept || m.departmentSlug === targetDept)
        );
      });

      if (!hasMatchingRole) {
        throw new ForbiddenException(
          'Department staff permissions required for this operation',
        );
      }
    }

    return true;
  }
}
