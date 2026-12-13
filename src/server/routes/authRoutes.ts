import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  loginStudentWithPassword,
  registerStudentAccount,
  updateStudentProfile,
} from '../services/authService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import {
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '../validation/schemas.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please try again later.' },
});

router.post('/register', authLimiter, async (req, res) => {
  try {
    const body = parseBody(registerSchema, req.body);
    const result = await registerStudentAccount(body);
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const body = parseBody(loginSchema, req.body);
    const result = await loginStudentWithPassword(body.email, body.password);
    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/logout', (_req, res) => {
  res.json({ success: true });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ student: req.student });
});

router.put('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = parseBody(updateProfileSchema, req.body);
    const student = await updateStudentProfile(req.student!.id, body);
    res.json({ student });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
