import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { nudgeSettings, parentLinks, students } from '../../db/schema.ts';
import { AppError } from '../errors.ts';

// Keep signing secret in process.env or an ephemeral in-memory random 32-byte key
const runtimeSecret =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

interface SessionPayload {
  sub: string;
  email: string;
  exp: number;
}

export function signSessionToken(studentId: string, email: string): string {
  const payload: SessionPayload = {
    sub: studentId,
    email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', runtimeSecret)
    .update(encoded)
    .digest('base64url');
  return `st.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('st.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', runtimeSecret)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SessionPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function ensureStudentDefaults(studentId: string) {
  await db
    .insert(nudgeSettings)
    .values({
      studentId,
      thresholdDays: 2,
      smsEnabled: true,
      weekendReminderEnabled: true,
    })
    .onConflictDoNothing({ target: nudgeSettings.studentId });

  await db
    .insert(parentLinks)
    .values({
      studentId,
      consentStatus: 'None',
      detailLevel: 'TotalsOnly',
    })
    .onConflictDoNothing({ target: parentLinks.studentId });
}

export async function registerStudentAccount(input: {
  fullName: string;
  email: string;
  phoneNumber?: string;
  campusProgram?: string;
  boardingHouse?: string;
  password: string;
}) {
  try {
    const existing = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.email, input.email.toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      throw new AppError(
        'An account with this email address already exists. Please log in instead.',
        409,
        'EMAIL_EXISTS'
      );
    }

    const passwordHash = hashPassword(input.password);
    const [created] = await db
      .insert(students)
      .values({
        fullName: input.fullName,
        email: input.email.toLowerCase(),
        phoneNumber: input.phoneNumber || '',
        campusProgram:
          input.campusProgram ||
          'BSIS 4th Year - Sorsogon State University (Bulan Campus)',
        boardingHouse: input.boardingHouse || '',
        passwordHash,
      })
      .returning();

    await ensureStudentDefaults(created.id);

    const token = signSessionToken(created.id, created.email);
    return { student: sanitizeStudent(created), token };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error registering student:', err);
    throw new Error('Unable to complete registration. Please try again.', { cause: err });
  }
}

export async function loginStudentWithPassword(email: string, password: string) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.email, email.toLowerCase()))
      .limit(1);

    if (!student || !student.passwordHash) {
      throw new AppError(
        'Invalid email or password. Check your credentials and try again.',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    const valid = verifyPassword(password, student.passwordHash);
    if (!valid) {
      throw new AppError(
        'Invalid email or password. Check your credentials and try again.',
        401,
        'INVALID_CREDENTIALS'
      );
    }

    await ensureStudentDefaults(student.id);
    const token = signSessionToken(student.id, student.email);
    return { student: sanitizeStudent(student), token };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error logging in student:', err);
    throw new Error('Unable to sign in right now. Please try again.', { cause: err });
  }
}

export async function getOrCreateFirebaseStudent(params: {
  firebaseUid: string;
  email: string;
  fullName?: string;
}) {
  try {
    const emailNormalized = params.email.toLowerCase();

    // Check by firebaseUid first
    const [byUid] = await db
      .select()
      .from(students)
      .where(eq(students.firebaseUid, params.firebaseUid))
      .limit(1);

    if (byUid) {
      await ensureStudentDefaults(byUid.id);
      return byUid;
    }

    // Check if an account with the same email already exists and link firebaseUid
    const [byEmail] = await db
      .select()
      .from(students)
      .where(eq(students.email, emailNormalized))
      .limit(1);

    if (byEmail) {
      const [updated] = await db
        .update(students)
        .set({
          firebaseUid: params.firebaseUid,
          updatedAt: new Date(),
        })
        .where(eq(students.id, byEmail.id))
        .returning();
      await ensureStudentDefaults(updated.id);
      return updated;
    }

    // Concurrent-safe insert using onConflictDoUpdate on firebaseUid
    const displayName =
      params.fullName?.trim() || emailNormalized.split('@')[0] || 'SSU Student';

    const [created] = await db
      .insert(students)
      .values({
        firebaseUid: params.firebaseUid,
        email: emailNormalized,
        fullName: displayName,
        phoneNumber: '',
        campusProgram: 'BSIS 4th Year - Sorsogon State University (Bulan Campus)',
        boardingHouse: '',
      })
      .onConflictDoUpdate({
        target: students.firebaseUid,
        set: {
          email: emailNormalized,
          updatedAt: new Date(),
        },
      })
      .returning();

    await ensureStudentDefaults(created.id);
    return created;
  } catch (err) {
    console.error('Database error syncing Firebase student:', err);
    throw new Error('Unable to synchronize student profile.', { cause: err });
  }
}

export async function getStudentById(studentId: string) {
  try {
    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);
    return student || null;
  } catch (err) {
    console.error('Database error fetching student:', err);
    throw new Error('Failed to load student profile.', { cause: err });
  }
}

export async function updateStudentProfile(
  studentId: string,
  input: {
    fullName: string;
    phoneNumber: string;
    campusProgram: string;
    boardingHouse: string;
  }
) {
  try {
    const [updated] = await db
      .update(students)
      .set({
        fullName: input.fullName,
        phoneNumber: input.phoneNumber,
        campusProgram: input.campusProgram,
        boardingHouse: input.boardingHouse,
        updatedAt: new Date(),
      })
      .where(eq(students.id, studentId))
      .returning();

    if (!updated) {
      throw new AppError('Student account not found', 404, 'NOT_FOUND');
    }
    return sanitizeStudent(updated);
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error updating profile:', err);
    throw new Error('Failed to update profile.', { cause: err });
  }
}

export function sanitizeStudent(student: typeof students.$inferSelect) {
  return {
    id: student.id,
    fullName: student.fullName,
    email: student.email,
    phoneNumber: student.phoneNumber,
    campusProgram: student.campusProgram,
    boardingHouse: student.boardingHouse,
    hasFirebaseLink: Boolean(student.firebaseUid),
    createdAt: student.createdAt,
  };
}
