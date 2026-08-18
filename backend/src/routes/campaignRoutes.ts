import express from "express";
import isAuth from "../middleware/isAuth";
import isPlanFeatureEnabled from "../middleware/isPlanFeatureEnabled";

import * as CampaignController from "../controllers/CampaignController";
import multer from "multer";
import uploadConfig from "../config/upload";

const upload = multer(uploadConfig);

const routes = express.Router();
const checkCampaigns = isPlanFeatureEnabled("useCampaigns");
const checkVoiceCampaign = isPlanFeatureEnabled("useVoiceCampaign");

routes.get("/campaigns/:id/recurrence-preview", isAuth, checkCampaigns, CampaignController.previewRecurrence);
routes.post("/campaigns/:id/stop-recurrence", isAuth, checkCampaigns, CampaignController.stopRecurrence);
routes.get("/campaigns/list", isAuth, checkCampaigns, CampaignController.findList);
routes.get("/campaigns", isAuth, checkCampaigns, CampaignController.index);
routes.get("/campaigns/:id", isAuth, checkCampaigns, CampaignController.show);
routes.get("/campaigns/:id/shipping", isAuth, checkCampaigns, CampaignController.getShipping);
routes.get("/campaigns/:id/stats", isAuth, checkCampaigns, CampaignController.getStats);
routes.post("/campaigns", isAuth, checkCampaigns, CampaignController.store);
routes.put("/campaigns/:id", isAuth, checkCampaigns, CampaignController.update);
routes.delete("/campaigns/:id", isAuth, checkCampaigns, CampaignController.remove);
routes.post("/campaigns/:id/cancel", isAuth, checkCampaigns, CampaignController.cancel);
routes.post("/campaigns/:id/duplicate", isAuth, checkCampaigns, CampaignController.duplicate);
routes.post("/campaigns/:id/restart", isAuth, checkCampaigns, CampaignController.restart);
routes.post("/campaigns/:id/media-upload", isAuth, checkCampaigns, upload.array("file"), CampaignController.mediaUpload);
routes.delete("/campaigns/:id/media-upload", isAuth, checkCampaigns, CampaignController.deleteMedia);
// Áudio da campanha de voz (gravado ou enviado)
// checkVoiceCampaign: subir áudio de campanha é ação exclusiva do recurso de
// voz. Sem esta trava, dava para preparar a campanha por fora da tela.
routes.post("/campaigns/:id/voice-audio", isAuth, checkCampaigns, checkVoiceCampaign, upload.array("file"), CampaignController.voiceAudioUpload);
routes.delete("/campaigns/:id/voice-audio", isAuth, checkCampaigns, CampaignController.deleteVoiceAudio);
routes.post("/campaigns/:id/message-media-upload", isAuth, checkCampaigns, upload.array("file"), CampaignController.messageMediaUpload);
routes.delete("/campaigns/:id/message-media", isAuth, checkCampaigns, CampaignController.deleteMessageMedia);

export default routes;
