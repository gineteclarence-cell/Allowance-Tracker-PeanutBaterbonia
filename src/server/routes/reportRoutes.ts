import { Router } from 'express';
import { z } from 'zod';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  generateAndDeliverWeeklySummary,
  getWeeklySummaryById,
  listStudentWeeklySummaries,
} from '../services/summaryService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';

const router = Router();
const uuidSchema = z.string().uuid('Invalid report ID');

router.use(requireAuth);

router.get('/weekly', async (req: AuthRequest, res) => {
  try {
    const summaries = await listStudentWeeklySummaries(req.student!.id);
    res.json({ summaries });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/weekly/generate', async (req: AuthRequest, res) => {
  try {
    const allowancePeriodId =
      typeof req.body?.allowancePeriodId === 'string' && req.body.allowancePeriodId
        ? req.body.allowancePeriodId
        : undefined;
    const deliverToParentIfEligible = req.body?.deliverToParent !== false;
    const result = await generateAndDeliverWeeklySummary({
      studentId: req.student!.id,
      allowancePeriodId,
      deliverToParentIfEligible,
      forceNewReport: true,
    });
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/weekly/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const summary = await getWeeklySummaryById(req.student!.id, id);
    res.json({ summary });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
