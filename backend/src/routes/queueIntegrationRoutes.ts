import { Router } from "express";
import isAuth from "../middleware/isAuth";
import isPlanFeatureEnabled from "../middleware/isPlanFeatureEnabled";

import * as QueueIntegrationController from "../controllers/QueueIntegrationController";

const queueIntegrationRoutes = Router();
const checkIntegrations = isPlanFeatureEnabled("useIntegrations");

queueIntegrationRoutes.get("/queueIntegration", isAuth, checkIntegrations, QueueIntegrationController.index);

queueIntegrationRoutes.post("/queueIntegration", isAuth, checkIntegrations, QueueIntegrationController.store);

queueIntegrationRoutes.get("/queueIntegration/:integrationId", isAuth, checkIntegrations, QueueIntegrationController.show);

queueIntegrationRoutes.put("/queueIntegration/:integrationId", isAuth, checkIntegrations, QueueIntegrationController.update);

queueIntegrationRoutes.delete("/queueIntegration/:integrationId", isAuth, checkIntegrations, QueueIntegrationController.remove);

queueIntegrationRoutes.post("/queueIntegration/testsession", isAuth, checkIntegrations, QueueIntegrationController.testSession);

export default queueIntegrationRoutes;
