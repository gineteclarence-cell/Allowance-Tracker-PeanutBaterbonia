import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  getDashboardOverview,
  getExpenseBreakdown,
  getSpendingTrend,
} from '../services/dashboardService.ts';
import { handleRouteError } from '../utils/http.ts';

const router = Router();
router.use(requireAuth);

router.get('/overview', async (req: AuthRequest, res) => {
  try {
    const overview = await getDashboardOverview(req.student!.id);
    res.json(overview);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/expense-breakdown', async (req: AuthRequest, res) => {
  try {
    const periodId =
      typeof req.query.periodId === 'string' ? req.query.periodId : undefined;
    const breakdown = await getExpenseBreakdown(req.student!.id, periodId);
    res.json(breakdown);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/spending-trend', async (req: AuthRequest, res) => {
  try {
    const periodId =
      typeof req.query.periodId === 'string' ? req.query.periodId : undefined;
    const trend = await getSpendingTrend(req.student!.id, periodId);
    res.json(trend);
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
