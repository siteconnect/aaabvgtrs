import { Router } from "express";
import * as PromptController from "../controllers/PromptController";
import isAuth from "../middleware/isAuth";
import isPlanFeatureEnabled from "../middleware/isPlanFeatureEnabled";

const promptRoutes = Router();
const checkOpenAi = isPlanFeatureEnabled("useOpenAi");

promptRoutes.get("/prompt", isAuth, checkOpenAi, PromptController.index);

promptRoutes.get("/prompt/token-stats", isAuth, checkOpenAi, PromptController.tokenStats);

promptRoutes.post("/prompt/test", isAuth, checkOpenAi, PromptController.testPrompt);

promptRoutes.post("/prompt/preview-voice", isAuth, checkOpenAi, PromptController.previewVoice);

promptRoutes.post("/prompt", isAuth, checkOpenAi, PromptController.store);

promptRoutes.get("/prompt/:promptId", isAuth, checkOpenAi, PromptController.show);

promptRoutes.put("/prompt/:promptId", isAuth, checkOpenAi, PromptController.update);

promptRoutes.delete("/prompt/:promptId", isAuth, checkOpenAi, PromptController.remove);

export default promptRoutes;
