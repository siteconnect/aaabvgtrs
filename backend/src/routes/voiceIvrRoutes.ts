import { Router } from "express";
import isAuth from "../middleware/isAuth";
import * as VoiceIvrController from "../controllers/VoiceIvrController";

const voiceIvrRoutes = Router();

// URA de voz — os fluxos vivem no wacalls-chat; aqui é só o proxy.
voiceIvrRoutes.get("/voice-ivr", isAuth, VoiceIvrController.index);
voiceIvrRoutes.get("/voice-ivr/:id", isAuth, VoiceIvrController.show);
voiceIvrRoutes.post("/voice-ivr", isAuth, VoiceIvrController.store);
// Antes de /voice-ivr/:id não faz diferença aqui (métodos diferentes), mas
// mantém as rotas de catálogo agrupadas.
voiceIvrRoutes.post("/voice-ivr/vozes", isAuth, VoiceIvrController.vozes);
voiceIvrRoutes.put("/voice-ivr/:id", isAuth, VoiceIvrController.update);
voiceIvrRoutes.delete("/voice-ivr/:id", isAuth, VoiceIvrController.remove);

export default voiceIvrRoutes;
