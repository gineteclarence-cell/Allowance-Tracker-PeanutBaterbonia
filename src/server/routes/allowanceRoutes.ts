import { Router } from 'express';
import { z } from 'zod';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  createAllowancePeriod,
  getAllowanceById,
  getStudentAllowances,
  updateAllowancePeriod,
} from '../services/allowanceService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import { createAllowanceSchema, updateAllowanceSchema } from '../validation/schemas.ts';

const router = Router();
const uuidSchema = z.string().uuid('Invalid allowance period ID');

router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const allowances = await getStudentAllowances(req.student!.id);
    res.json({ allowances });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(createAllowanceSchema, req.body);
    const allowance = await createAllowancePeriod(req.student!.id, body);
    res.status(201).json({ allowance });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const allowance = await getAllowanceById(req.student!.id, id);
    res.json({ allowance });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.put('/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const body = parseBody(updateAllowanceSchema, req.body);
    const allowance = await updateAllowancePeriod(req.student!.id, id, body);
    res.json({ allowance });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
