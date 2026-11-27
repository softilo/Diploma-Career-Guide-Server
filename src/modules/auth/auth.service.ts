import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { hashPasswordAsync, verifyPasswordAsync } from '../../common/crypto/password.js';
import { signAuthToken } from '../../common/crypto/jwt.js';
import { LoginDto, RegisterDto } from './dto/auth.dto.js';
import { GlobalRole } from '../../generated/prisma/client.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  private createToken(userId: string, email: string, globalRole: string): string {
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) {
      throw new UnauthorizedException('Auth secret not configured');
    }
    return signAuthToken({ sub: userId, email, globalRole }, secret);
  }

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new ConflictException('এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি করা আছে');
    }

    const passwordHash = await hashPasswordAsync(dto.password);
    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        name: dto.name.trim(),
        passwordHash,
        globalRole: GlobalRole.STUDENT,
      },
      select: {
        id: true,
        email: true,
        name: true,
        globalRole: true,
        isActive: true,
        createdAt: true,
      },
    });

    const token = this.createToken(user.id, user.email, user.globalRole);
    return {
      user: {
        ...user,
        memberships: [],
      },
      token,
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        memberships: {
          include: {
            department: {
              select: { slug: true, name: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('ইমেইল বা পাসওয়ার্ড সঠিক নয়');
    }

    const isValid = await verifyPasswordAsync(dto.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException('ইমেইল বা পাসওয়ার্ড সঠিক নয়');
    }

    const token = this.createToken(user.id, user.email, user.globalRole);
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        globalRole: user.globalRole,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        isActive: user.isActive,
        memberships: user.memberships.map((m) => ({
          departmentId: m.departmentId,
          departmentSlug: m.department.slug,
          departmentName: m.department.name,
          role: m.role,
          expertise: m.expertise,
        })),
        createdAt: user.createdAt,
      },
      token,
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          include: {
            department: {
              select: { slug: true, name: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      globalRole: user.globalRole,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      isActive: user.isActive,
      memberships: user.memberships.map((m) => ({
        departmentId: m.departmentId,
        departmentSlug: m.department.slug,
        departmentName: m.department.name,
        role: m.role,
        expertise: m.expertise,
      })),
      createdAt: user.createdAt,
    };
  }
}
