import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  parentGuardians,
  parentInvitations,
  parentLinks,
  students,
} from '../../db/schema.ts';
import { sendMessengerInvitation } from '../adapters/messengerAdapter.ts';
import { DetailLevel } from '../config/constants.ts';
import { AppError } from '../errors.ts';
import { recordNotificationLog } from './notificationService.ts';

export async function getParentSharingState(studentId: string) {
  try {
    let [link] = await db
      .select()
      .from(parentLinks)
      .where(eq(parentLinks.studentId, studentId))
      .limit(1);

    if (!link) {
      const [created] = await db
        .insert(parentLinks)
        .values({
          studentId,
          consentStatus: 'None',
          detailLevel: 'TotalsOnly',
        })
        .onConflictDoNothing({ target: parentLinks.studentId })
        .returning();
      link = created;
      if (!link) {
        [link] = await db
          .select()
          .from(parentLinks)
          .where(eq(parentLinks.studentId, studentId))
          .limit(1);
      }
    }

    let parentGuardian: typeof parentGuardians.$inferSelect | null = null;
    if (link.parentGuardianId) {
      const [pg] = await db
        .select()
        .from(parentGuardians)
        .where(eq(parentGuardians.id, link.parentGuardianId))
        .limit(1);
      parentGuardian = pg ?? null;
    }

    const invitations = await db
      .select({
        id: parentInvitations.id,
        status: parentInvitations.status,
        channel: parentInvitations.channel,
        deliveryMode: parentInvitations.deliveryMode,
        invitationToken: parentInvitations.invitationToken,
        sentAt: parentInvitations.sentAt,
        respondedAt: parentInvitations.respondedAt,
        parentName: parentGuardians.fullName,
        messengerContact: parentGuardians.messengerContact,
        relationship: parentGuardians.relationship,
      })
      .from(parentInvitations)
      .innerJoin(
        parentGuardians,
        eq(parentInvitations.parentGuardianId, parentGuardians.id)
      )
      .where(eq(parentInvitations.studentId, studentId))
      .orderBy(desc(parentInvitations.sentAt));

    const activeAcceptedInvitation = invitations.find(
      (inv) => inv.status === 'Accepted'
    );

    return {
      parentLink: link,
      parentGuardian,
      invitations,
      isEligibleForSummaryDelivery:
        link.consentStatus === 'Granted' && Boolean(activeAcceptedInvitation),
    };
  } catch (err) {
    console.error('Database error loading parent sharing state:', err);
    throw new Error('Failed to load parent sharing configuration.', { cause: err });
  }
}

export async function updateParentConsent(
  studentId: string,
  input: { consentStatus: 'Granted' | 'Revoked'; detailLevel: DetailLevel }
) {
  try {
    const now = new Date();
    const values = {
      studentId,
      consentStatus: input.consentStatus,
      detailLevel: input.detailLevel,
      dateConsented: input.consentStatus === 'Granted' ? now : null,
      dateRevoked: input.consentStatus === 'Revoked' ? now : null,
      updatedAt: now,
    };

    const [updated] = await db
      .insert(parentLinks)
      .values(values)
      .onConflictDoUpdate({
        target: parentLinks.studentId,
        set: {
          consentStatus: input.consentStatus,
          detailLevel: input.detailLevel,
          ...(input.consentStatus === 'Granted'
            ? { dateConsented: now, dateRevoked: null }
            : { dateRevoked: now }),
          updatedAt: now,
        },
      })
      .returning();

    if (input.consentStatus === 'Revoked') {
      await db
        .update(parentInvitations)
        .set({ status: 'Revoked', respondedAt: now })
        .where(eq(parentInvitations.parentLinkId, updated.id));
    }

    return getParentSharingState(studentId);
  } catch (err) {
    console.error('Database error updating consent:', err);
    throw new Error('Failed to update parent sharing consent.', { cause: err });
  }
}

export async function revokeParentConsent(studentId: string) {
  const current = await getParentSharingState(studentId);
  return updateParentConsent(studentId, {
    consentStatus: 'Revoked',
    detailLevel: (current.parentLink.detailLevel as DetailLevel) || 'TotalsOnly',
  });
}

export async function createParentInvitation(
  studentId: string,
  input: {
    parentFullName: string;
    messengerContact: string;
    relationship?: string;
  },
  appOrigin: string
) {
  try {
    const state = await getParentSharingState(studentId);
    if (state.parentLink.consentStatus !== 'Granted') {
      throw new AppError(
        'You must grant parent-sharing consent before sending a Messenger invitation.',
        400,
        'CONSENT_REQUIRED'
      );
    }

    const [student] = await db
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .limit(1);

    if (!student) {
      throw new AppError('Student not found.', 404, 'STUDENT_NOT_FOUND');
    }

    const [guardian] = await db
      .insert(parentGuardians)
      .values({
        fullName: input.parentFullName,
        messengerContact: input.messengerContact,
        relationship: input.relationship || 'Parent / Guardian',
      })
      .returning();

    await db
      .update(parentLinks)
      .set({
        parentGuardianId: guardian.id,
        updatedAt: new Date(),
      })
      .where(eq(parentLinks.id, state.parentLink.id));

    // Mark prior pending invitations as Revoked so there's a clean latest invitation
    await db
      .update(parentInvitations)
      .set({ status: 'Revoked' })
      .where(eq(parentInvitations.parentLinkId, state.parentLink.id));

    const token = crypto.randomBytes(24).toString('base64url');
    const invitationUrl = `${appOrigin}/?invite=${token}`;

    const messengerResult = await sendMessengerInvitation({
      recipientContact: input.messengerContact,
      recipientPsid: guardian.messengerPsid,
      studentName: student.fullName,
      parentName: guardian.fullName,
      detailLevel: state.parentLink.detailLevel,
      invitationUrl,
    });

    const [invitation] = await db
      .insert(parentInvitations)
      .values({
        parentLinkId: state.parentLink.id,
        studentId,
        parentGuardianId: guardian.id,
        invitationToken: token,
        status: 'Pending',
        channel: 'Messenger',
        deliveryMode: messengerResult.deliveryMode,
      })
      .returning();

    await recordNotificationLog({
      studentId,
      type: 'ParentInvitationMessenger',
      channel: 'Messenger',
      recipient: `${guardian.fullName} (${guardian.messengerContact})`,
      message: `Sent parent summary invitation (${
        state.parentLink.detailLevel === 'FullTransactions'
          ? 'Full Transactions'
          : 'Totals Only'
      }) via Messenger.`,
      status: messengerResult.status,
      deliveryMode: messengerResult.deliveryMode,
      providerResponse: messengerResult.providerResponse,
    });

    return {
      invitation,
      invitationUrl,
      delivery: messengerResult,
      state: await getParentSharingState(studentId),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error creating parent invitation:', err);
    throw new Error('Failed to create parent invitation.', { cause: err });
  }
}

/**
 * Public parent endpoint: lookup invitation by secure token (no parent login needed!).
 */
export async function getInvitationByToken(token: string) {
  try {
    const [row] = await db
      .select({
        id: parentInvitations.id,
        status: parentInvitations.status,
        deliveryMode: parentInvitations.deliveryMode,
        sentAt: parentInvitations.sentAt,
        respondedAt: parentInvitations.respondedAt,
        studentName: students.fullName,
        campusProgram: students.campusProgram,
        parentName: parentGuardians.fullName,
        relationship: parentGuardians.relationship,
        messengerContact: parentGuardians.messengerContact,
        consentStatus: parentLinks.consentStatus,
        detailLevel: parentLinks.detailLevel,
      })
      .from(parentInvitations)
      .innerJoin(students, eq(parentInvitations.studentId, students.id))
      .innerJoin(
        parentGuardians,
        eq(parentInvitations.parentGuardianId, parentGuardians.id)
      )
      .innerJoin(parentLinks, eq(parentInvitations.parentLinkId, parentLinks.id))
      .where(eq(parentInvitations.invitationToken, token))
      .limit(1);

    if (!row) {
      throw new AppError(
        'This parent invitation link is invalid or no longer exists.',
        404,
        'INVITATION_NOT_FOUND'
      );
    }

    return row;
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error looking up parent invitation:', err);
    throw new Error('Unable to load invitation details.', { cause: err });
  }
}

/**
 * Public parent endpoint: parent accepts or declines invitation without registering an account.
 */
export async function respondToInvitationByToken(
  token: string,
  decision: 'Accepted' | 'Declined',
  messengerPsid?: string
) {
  try {
    const [inv] = await db
      .select()
      .from(parentInvitations)
      .where(eq(parentInvitations.invitationToken, token))
      .limit(1);

    if (!inv) {
      throw new AppError('Parent invitation not found.', 404, 'INVITATION_NOT_FOUND');
    }

    const [link] = await db
      .select()
      .from(parentLinks)
      .where(eq(parentLinks.id, inv.parentLinkId))
      .limit(1);

    if (!link || link.consentStatus !== 'Granted') {
      throw new AppError(
        'The student has revoked or not granted sharing consent for this invitation.',
        400,
        'CONSENT_REVOKED'
      );
    }

    if (inv.status === 'Revoked') {
      throw new AppError(
        'This invitation was revoked by the student and can no longer be accepted.',
        400,
        'INVITATION_REVOKED'
      );
    }

    const now = new Date();
    const [updated] = await db
      .update(parentInvitations)
      .set({
        status: decision,
        respondedAt: now,
      })
      .where(eq(parentInvitations.id, inv.id))
      .returning();

    if (decision === 'Accepted' && messengerPsid?.trim()) {
      await db
        .update(parentGuardians)
        .set({ messengerPsid: messengerPsid.trim() })
        .where(eq(parentGuardians.id, inv.parentGuardianId));
    }

    return {
      invitation: updated,
      details: await getInvitationByToken(token),
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Database error responding to invitation:', err);
    throw new Error('Failed to record invitation response.', { cause: err });
  }
}
