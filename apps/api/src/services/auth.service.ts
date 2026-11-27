import { verify, hash, Algorithm } from '@node-rs/argon2';
import { eq, and } from 'drizzle-orm';
import { db } from '../database/index.js';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import type * as schema from '../database/schema/index.js';
import {
  users,
  roles,
  userRoles,
  userProfiles,
  gymManagers,
  gymTrainers,
} from '../database/schema/index.js';
import { DUMMY_ARGON2_HASH } from '../constants/auth.constants.js';
import {
  AppError,
  ValidationError,
  InvalidCredentialsError,
  AccountDeactivatedError,
  UnauthorizedError,
  InvalidCurrentPasswordError,
  EmailAlreadyExistsError,
  PhoneAlreadyExistsError,
} from '../utils/errors.js';
import { signJwt } from '../utils/jwt.js';
import { LoginInput, ChangePasswordInput, RegisterInput } from '../utils/validators.js';
import { UserSession, LoginResult, ActiveGymAssignment } from '../types/auth.types.js';
import { accountDatabaseError } from './account-database-error.js';
import { z } from 'zod';
import { OAuthError, type OAuthIdentity } from './oauth-provider.service.js';

class OAuthInsertConflict extends Error {}

export class AuthService {
  constructor(private readonly database: NodePgDatabase<typeof schema> = db) {}

  /**
   * Registers a new Customer account within an atomic database transaction.
   * Creates user, profile, and user_roles (CUSTOMER).
   * Emits JWT auth token and UserSession projection.
   */
  async register(input: RegisterInput): Promise<LoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const normalizedPhone = input.phone ?? null;

    // 1. Pre-check email uniqueness
    const [existingEmail] = await this.database
      .select({ userId: users.userId })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingEmail) {
      throw new EmailAlreadyExistsError();
    }

    // 2. Pre-check phone uniqueness if provided
    if (normalizedPhone) {
      const [existingPhone] = await this.database
        .select({ userId: users.userId })
        .from(users)
        .where(eq(users.phone, normalizedPhone))
        .limit(1);

      if (existingPhone) {
        throw new PhoneAlreadyExistsError();
      }
    }

    // 3. Look up CUSTOMER role
    const [customerRole] = await this.database
      .select()
      .from(roles)
      .where(eq(roles.roleName, 'CUSTOMER'))
      .limit(1);

    if (!customerRole) {
      throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Vai trò CUSTOMER chưa được cấu hình.');
    }

    // 4. Hash password with Argon2id using standardized configuration
    const passwordHash = await hash(input.password, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 65536,
      timeCost: 3,
      outputLen: 32,
      parallelism: 4,
    });

    try {
      // 5. Execute atomic transaction (users + user_profiles + user_roles)
      const { user, profile } = await this.database.transaction(async (tx) => {
        const [createdUser] = await tx
          .insert(users)
          .values({
            email: normalizedEmail,
            phone: normalizedPhone,
            passwordHash,
            status: 'ACTIVE',
            emailVerifiedAt: null,
            mustChangePassword: false,
          })
          .returning();

        const [createdProfile] = await tx
          .insert(userProfiles)
          .values({
            userId: createdUser.userId,
            fullName: input.full_name.trim(),
          })
          .returning();

        await tx.insert(userRoles).values({
          userId: createdUser.userId,
          roleId: customerRole.roleId,
        });

        return { user: createdUser, profile: createdProfile };
      });

      // 6. Construct UserSession projection
      const session: UserSession = {
        user_id: user.userId,
        email: user.email,
        phone: user.phone,
        email_verified_at: null,
        must_change_password: false,
        status: 'ACTIVE',
        created_at: user.createdAt.toISOString(),
        updated_at: user.updatedAt.toISOString(),
        profile: {
          profile_id: profile.profileId,
          user_id: profile.userId,
          full_name: profile.fullName,
          date_of_birth: null,
          gender: null,
          address: null,
          avatar_url: null,
          created_at: profile.createdAt.toISOString(),
          updated_at: profile.updatedAt.toISOString(),
        },
        roles: ['CUSTOMER'],
        active_gym_assignments: [],
      };

      // 7. Sign JWT with standardized claims
      const token = signJwt({
        sub: user.userId,
        email: user.email,
        roles: session.roles,
      });

      return { token, session };
    } catch (error) {
      return accountDatabaseError(error);
    }
  }

  /**
   * Authenticates user with email and password.
   * Enforces constant-time dummy verify when user not found to prevent user enumeration.
   */
  async login(input: LoginInput): Promise<LoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();

    // 1. Look up user by email
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    // 2. If user does not exist, run dummy verification to defeat timing side-channel attacks
    if (!user || user.passwordHash === null) {
      await verify(DUMMY_ARGON2_HASH, input.password).catch(() => false);
      throw new InvalidCredentialsError();
    }

    // 3. Verify password hash using Argon2id
    const isPasswordValid = await verify(user.passwordHash, input.password);
    if (!isPasswordValid) {
      throw new InvalidCredentialsError();
    }

    // 4. Check account status
    if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
      throw new AccountDeactivatedError();
    }

    // 5. Build authoritative UserSession from database
    const session = await this.buildUserSession(user);

    // 6. Sign JWT with standardized claims: sub, email, roles
    const token = signJwt({
      sub: user.userId,
      email: user.email,
      roles: session.roles,
    });

    return { token, session };
  }

  /**
   * Identity comes only from server-to-server provider HTTP, never request body.
   * Row locks + unique constraints prevent binding replacement and duplicate users.
   * Retry insert races with OAuth/password registration by re-reading authoritative rows.
   */
  async loginWithOAuth(identity: OAuthIdentity): Promise<LoginResult> {
    const field = identity.provider === 'google' ? 'googleSubject' : 'facebookSubject';
    let userId: string | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        userId = await this.database.transaction(async tx => {
          const [known] = await tx.select().from(users)
            .where(eq(users[field], identity.subject)).for('update');
          if (known) {
            if (known.status !== 'ACTIVE') throw new AccountDeactivatedError();
            return known.userId;
          }

          if (!identity.email?.trim()) throw new OAuthError('OAUTH_EMAIL_MISSING');
          const email = z.email().max(254).parse(identity.email.trim().toLowerCase());
          if (identity.provider === 'google' && !identity.emailVerified) {
            throw new OAuthError('OAUTH_EMAIL_UNVERIFIED');
          }
          const [existing] = await tx.select().from(users).where(eq(users.email, email)).for('update');
          if (existing) {
            if (existing.status !== 'ACTIVE') throw new AccountDeactivatedError();
            // Concurrent identical callback may already have linked this subject.
            if (existing[field] === identity.subject) return existing.userId;
            if (!identity.emailVerified || identity.provider !== 'google') {
              throw new OAuthError('OAUTH_EMAIL_UNVERIFIED');
            }
            if (existing[field] !== null) throw new OAuthError('OAUTH_FAILED');
            await tx.update(users).set({
              [field]: identity.subject,
              emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
              updatedAt: new Date(),
            }).where(eq(users.userId, existing.userId));
            return existing.userId;
          }

          const fullName = z.string().trim().min(2).max(100).parse(identity.name);
          const [customerRole] = await tx.select().from(roles).where(eq(roles.roleName, 'CUSTOMER'));
          if (!customerRole) throw new OAuthError('OAUTH_FAILED');
          const [created] = await tx.insert(users).values({
            email, passwordHash: null, [field]: identity.subject,
            status: 'ACTIVE', mustChangePassword: false,
            emailVerifiedAt: identity.emailVerified ? new Date() : null,
          }).onConflictDoNothing().returning();
          if (!created) throw new OAuthInsertConflict();
          await tx.insert(userProfiles).values({ userId: created.userId, fullName });
          await tx.insert(userRoles).values({ userId: created.userId, roleId: customerRole.roleId });
          return created.userId;
        });
        break;
      } catch (error) {
        // A subject could also race while linking two different email rows.
        // Do not retry arbitrary DB errors or expose any SQL/credential details.
        let cause: unknown = error;
        let uniqueSubjectConflict = false;
        for (let depth = 0; depth < 5 && cause && typeof cause === 'object'; depth++) {
          const record = cause as { code?: string; constraint?: string; cause?: unknown };
          if (record.code === '23505' && ['users_google_subject_key', 'users_facebook_subject_key'].includes(record.constraint ?? '')) {
            uniqueSubjectConflict = true;
          }
          cause = record.cause;
        }
        if (!(error instanceof OAuthInsertConflict) && !uniqueSubjectConflict) throw error;
      }
    }
    if (!userId) throw new OAuthError('OAUTH_FAILED');
    // Same authoritative projection and JWT signer as password login; retain gate.
    const session = await this.getCurrentUser(userId);
    const token = signJwt({ sub: session.user_id, email: session.email, roles: session.roles });
    return { token, session };
  }

  /**
   * Loads the current user session projection by user UUID.
   * Authoritative source of truth is always the database, never JWT claims.
   */
  async getCurrentUser(userId: string): Promise<UserSession> {
    // 1. Look up user by UUID
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.userId, userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedError();
    }

    // 2. Check account status
    if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
      throw new AccountDeactivatedError();
    }

    // 3. Build authoritative UserSession projection directly from database
    return this.buildUserSession(user);
  }

  /**
   * Builds the UserSession DTO projection from database queries.
   * Ensures password_hash and internal credentials are never exposed.
   */
  private async buildUserSession(user: typeof users.$inferSelect): Promise<UserSession> {
    // 1. Query assigned roles
    const userRoleRows = await this.database
      .select({ roleName: roles.roleName })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.roleId))
      .where(eq(userRoles.userId, user.userId));

    const roleNames = userRoleRows.map((r) => r.roleName);

    // 2. Query user profile (if created)
    const [profile] = await this.database
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.userId))
      .limit(1);

    // 3. Query active gym assignments (manager and/or trainer)
    const managerAssignments = await this.database
      .select({
        gymId: gymManagers.gymId,
        gymManagerId: gymManagers.gymManagerId,
      })
      .from(gymManagers)
      .where(and(eq(gymManagers.userId, user.userId), eq(gymManagers.status, 'ACTIVE')));

    const trainerAssignments = await this.database
      .select({
        gymId: gymTrainers.gymId,
        gymTrainerId: gymTrainers.gymTrainerId,
      })
      .from(gymTrainers)
      .where(and(eq(gymTrainers.userId, user.userId), eq(gymTrainers.status, 'ACTIVE')));

    const activeGymAssignments: ActiveGymAssignment[] = [
      ...managerAssignments.map((m) => ({
        assignment_type: 'MANAGER' as const,
        gym_id: m.gymId,
        gym_manager_id: m.gymManagerId,
      })),
      ...trainerAssignments.map((t) => ({
        assignment_type: 'PT' as const,
        gym_id: t.gymId,
        gym_trainer_id: t.gymTrainerId,
      })),
    ];

    // 4. Construct safe UserSession projection (Strictly NO password_hash or sensitive data)
    return {
      user_id: user.userId,
      email: user.email,
      phone: user.phone,
      email_verified_at: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      must_change_password: user.mustChangePassword,
      status: user.status as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
      created_at: user.createdAt.toISOString(),
      updated_at: user.updatedAt.toISOString(),
      profile: profile
        ? {
            profile_id: profile.profileId,
            user_id: profile.userId,
            full_name: profile.fullName,
            date_of_birth: profile.dateOfBirth,
            gender: profile.gender,
            address: profile.address,
            avatar_url: profile.avatarUrl,
            created_at: profile.createdAt.toISOString(),
            updated_at: profile.updatedAt.toISOString(),
          }
        : null,
      roles: roleNames,
      active_gym_assignments: activeGymAssignments,
    };
  }

  /**
   * Changes the authenticated user's password.
   * Verifies current password using Argon2id, hashes new password with Argon2id,
   * updates password_hash, resets must_change_password to false, and updates updated_at.
   */
  async changePassword(userId: string, input: ChangePasswordInput): Promise<{ message: string }> {
    // 1. Look up user by UUID from database
    const [user] = await this.database
      .select()
      .from(users)
      .where(eq(users.userId, userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedError();
    }

    // 2. Check account status
    if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
      throw new AccountDeactivatedError();
    }

    // 3. Verify current password
    if (user.passwordHash === null) {
      // Preserve the legacy wrong-password response for password accounts.
      // OAuth-only accounts have no current password and cannot set one here.
      throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Mật khẩu hiện tại không chính xác.');
    }
    const isCurrentValid = await verify(user.passwordHash, input.current_password);
    if (!isCurrentValid) {
      throw new InvalidCurrentPasswordError();
    }

    if (input.new_password === input.current_password) {
      throw new ValidationError('Mật khẩu mới phải khác mật khẩu hiện tại.');
    }

    // 4. Hash new password with Argon2id using standardized parameters:
    // memory: 64MB / 65536 KB, iterations (timeCost): 3, parallelism: 4, outputLen: 32
    const newPasswordHash = await hash(input.new_password, {
      algorithm: Algorithm.Argon2id,
      memoryCost: 65536,
      timeCost: 3,
      outputLen: 32,
      parallelism: 4,
    });

    // 5. Update user password_hash, must_change_password, and updated_at atomically
    const changed = await this.database
      .update(users)
      .set({
        passwordHash: newPasswordHash,
        mustChangePassword: false,
        updatedAt: new Date(),
      })
      .where(and(eq(users.userId, user.userId), eq(users.status, 'ACTIVE'), eq(users.passwordHash, user.passwordHash)))
      .returning({ userId: users.userId });

    if (!changed.length) {
      const [current] = await this.database.select({ status: users.status }).from(users).where(eq(users.userId, userId));
      if (!current) throw new UnauthorizedError();
      if (current.status !== 'ACTIVE') throw new AccountDeactivatedError();
      throw new InvalidCurrentPasswordError();
    }

    return { message: 'Đổi mật khẩu thành công.' };
  }
}

export const authService = new AuthService();
