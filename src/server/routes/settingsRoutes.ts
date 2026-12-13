import { Router } from 'express';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import { getNudgeSettings, updateNudgeSettings } from '../services/settingsService.ts';
import { handleRouteError, parseBody } from '../utils/http.ts';
import { nudgeSettingsSchema } from '../validation/schemas.ts';

const router = Router();
router.use(requireAuth);

router.get('/nudge', async (req: AuthRequest, res) => {
  try {
    const setting = await getNudgeSettings(req.student!.id);
    res.json({ setting });
  } catch (err) {
    handleRouteError(res, err);
  }
});

router.put('/nudge', async (req: AuthRequest, res) => {
  try {
    const body = parseBody(nudgeSettingsSchema, req.body);
    const setting = await updateNudgeSettings(req.student!.id, body);
    res.json({ setting });
  } catch (err) {
    handleRouteError(res, err);
  }
});

export default router;
