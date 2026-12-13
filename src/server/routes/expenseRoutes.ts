import { Router } from 'express';
import { z } from 'zod';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import {
  createExpense,
  deleteExpense,
  getExpenseById,
  listStudentExpenses,
  updateExpense,
} from '../services/expenseService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import { createExpenseSchema, updateExpenseSchema } from '../validation/schemas.ts';

const router = Router();
const uuidSchema = z.string().uuid('Invalid expense ID');

router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  try {
    const q = req.query;
    const expenses = await listStudentExpenses(req.student!.id, {
      allowancePeriodId:
        typeof q.allowancePeriodId === 'string' && q.allowancePeriodId
          ? q.allowancePeriodId
          : undefined,
      category: typeof q.category === 'string' ? q.category : undefined,
      unexpectedOnly: q.unexpectedOnly === 'true',
      startDate: typeof q.startDate === 'string' && q.startDate ? q.startDate : undefined,
      endDate: typeof q.endDate === 'string' && q.endDate ? q.endDate : undefined,
      search: typeof q.search === 'string' ? q.search : undefined,
    });
    res.json({ expenses });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.post('/', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(createExpenseSchema, req.body);
    const result = await createExpense(req.student!.id, body);
    res.status(201).json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const expense = await getExpenseById(req.student!.id, id);
    res.json({ expense });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.put('/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const body = parseBody(updateExpenseSchema, req.body);
    const result = await updateExpense(req.student!.id, id, body);
    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const id = parseBody(uuidSchema, req.params.id);
    const result = await deleteExpense(req.student!.id, id);
    res.json(result);
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
