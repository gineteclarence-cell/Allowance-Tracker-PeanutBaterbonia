import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  createParentInvitation,
  getInvitationByToken,
  getParentSharingState,
  respondToInvitationByToken,
  revokeParentConsent,
  updateParentConsent,
} from '../services/parentSharingService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import {
  consentSchema,
  createInvitationSchema,
  invitationResponseSchema,
} from '../validation/schemas.ts';

export const parentLinksRouter = Router();
parentLinksRouter.use(requireAuth);

parentLinksRouter.get('/', async (req: AuthRequest, res) => {
  try {
    const state = await getParentSharingState(req.student!.id);
    res.json(state);
  } catch (err) {
    handleRouteError(res, err);
  }
});

parentLinksRouter.post('/consent', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(consentSchema, req.body);
    const state = await updateParentConsent(req.student!.id, body);
    res.json(state);
  } catch (err) {
    handleRouteError(res, err);
  }
});

parentLinksRouter.put('/consent', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(consentSchema, req.body);
    const state = await updateParentConsent(req.student!.id, body);
    res.json(state);
  } catch (err) {
    handleRouteError(res, err);
  }
});

parentLinksRouter.post('/revoke', async (req: AuthRequest, res) => {
  try {
    const state = await revokeParentConsent(req.student!.id);
    res.json(state);
  } catch (err) {
    handleRouteError(res, err);
  }
});

parentLinksRouter.post('/invitations', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(createInvitationSchema, req.body);
    const appOrigin =
      process.env.APP_URL?.trim().replace(/\/$/, '') ||
      `${req.protocol}://${req.get('host')}`;
    const result = await createParentInvitation(req.student!.id, body, appOrigin);
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

/**
 * Public Parent Invitation routes (no student login required; authenticated via cryptographically random token).
 */
export const publicParentInvitationRouter = Router();

const inviteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

publicParentInvitationRouter.get('/:token', inviteLimiter, async (req, res) => {
  try {
    const details = await getInvitationByToken(req.params.token);
    res.json({ invitation: details });
  } catch (err) {
    handleRouteError(res, err);
  }
});

publicParentInvitationRouter.post('/:token/respond', inviteLimiter, async (req, res) => {
  try {
    const body = parseBody(invitationResponseSchema, req.body);
    const result = await respondToInvitationByToken(
      req.params.token,
      body.decision,
      body.messengerPsid
    );
    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});
