import { Router } from "express";
import { authenticate } from "../../shared/middleware/authMiddleware";
import * as userController from "./user.controller";
import { validateBody } from "../../shared/middleware/validationMiddleware";
import { updateUserSchema } from "../auth/auth.schema";
import { updateBetaSchema, updateCoachAutonomySchema } from "./user.schema";
import * as bodyWeightController from "./body-weight/body-weight.controller";
import { createBodyWeightSchema } from "./body-weight/body-weight.schema";
import * as coachController from "./coach/coach.controller";

const router = Router();

router.use(authenticate);

router.get('/profile', userController.profile);
router.get('/tracking-mode', userController.trackingPreference);
router.get('/beta', userController.beta);
router.put('/beta', validateBody(updateBetaSchema), userController.updateBeta);
router.get('/stats', userController.stats);
router.get('/streak', userController.streak);
router.get('/export', userController.exportData);
router.delete('/account', userController.deleteAccount);

// Precisa vir ANTES de '/:id': senão GET /body-weight casa com '/:id' e o extractId
// estoura em "body-weight".
router.get('/body-weight', bodyWeightController.list);
router.post('/body-weight', validateBody(createBodyWeightSchema), bodyWeightController.create);
router.delete('/body-weight/:id', bodyWeightController.remove);

// Perfil de atleta e notas são escritos pelo MCP. A autonomia é a exceção: só o app
// escreve, para a IA não conseguir se dar mais permissão.
router.get('/coach', coachController.context);
router.put('/coach/autonomy', validateBody(updateCoachAutonomySchema), coachController.updateAutonomy);

router.get('/:id', userController.getById);
router.put('/:id', validateBody(updateUserSchema), userController.update);

export default router;
