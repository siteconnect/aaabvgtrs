import { Request, Response } from "express";
import logger from "../utils/logger";

/**
 * CRUD das URAs de voz.
 *
 * Os fluxos de voz NÃO ficam no Postgres: eles vivem no armazenamento
 * próprio do wacalls-chat, porque é lá que o executor roda durante a
 * ligação. Este controller é um proxy fino — a plataforma manda a tela, o
 * microserviço guarda e executa.
 *
 * Por que proxy e não guardar aqui: se o fluxo ficasse duplicado nos dois
 * lados, qualquer falha de sincronia deixaria a URA que toca diferente da
 * URA que o usuário vê na tela. Uma fonte de verdade só.
 */

const svc = () => import("../services/WacallsServices/WacallsChatCallService");

/** Erro amigável, sem vazar o nome interno do microserviço. */
const responder = (res: Response, err: any) => {
  const status = err?.upstreamStatus || 502;
  const msg =
    status === 502
      ? "Serviço de voz indisponível. Verifique se a conexão WhatsApp Plus está ativa."
      : err?.message || "Não foi possível concluir a operação.";
  logger.warn(`[URA] ${err?.message}`);
  return res.status(status).json({ error: msg });
};

export const index = async (_req: Request, res: Response): Promise<Response> => {
  try {
    const { get, isEnabled } = await svc();
    if (!isEnabled()) return res.json([]);
    const data = await get<{ flows: any[] }>("/api/flows");
    const lista = Array.isArray(data?.flows) ? data.flows : [];

    // Só URAs de voz. O executor recusa fluxo de chat em ligação, então
    // mostrar os dois juntos aqui só criaria confusão.
    const soVoz = lista.filter(f => {
      try {
        const g = JSON.parse(f.graph || "{}");
        return String(g?.kind || "voice").toLowerCase() !== "chat";
      } catch {
        return true;
      }
    });

    return res.json(soVoz);
  } catch (err: any) {
    // Lista vazia em vez de erro: a tela precisa abrir mesmo sem o serviço.
    logger.warn(`[URA] falha ao listar: ${err?.message}`);
    return res.json([]);
  }
};

export const show = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { get } = await svc();
    const data = await get<any>(`/api/flows/${encodeURIComponent(req.params.id)}`);
    return res.json(data);
  } catch (err: any) {
    return responder(res, err);
  }
};

export const store = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { post } = await svc();
    const { name, graph, enabled } = req.body || {};
    const data = await post<any>("/api/flows", {
      name: String(name || "Nova URA").trim(),
      // "inbound" é o gatilho de ligação recebida — é o único que faz
      // sentido para URA.
      trigger: "inbound",
      graph: typeof graph === "string" ? graph : JSON.stringify(graph || {}),
      enabled: enabled !== false
    });
    return res.status(201).json(data);
  } catch (err: any) {
    return responder(res, err);
  }
};

export const update = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { put } = await svc();
    const { name, graph, enabled } = req.body || {};
    const data = await put<any>(`/api/flows/${encodeURIComponent(req.params.id)}`, {
      name: String(name || "").trim(),
      trigger: "inbound",
      graph: typeof graph === "string" ? graph : JSON.stringify(graph || {}),
      enabled: enabled !== false
    });
    return res.json(data);
  } catch (err: any) {
    return responder(res, err);
  }
};

export const remove = async (req: Request, res: Response): Promise<Response> => {
  try {
    const { del } = await svc();
    await del(`/api/flows/${encodeURIComponent(req.params.id)}`);
    return res.status(200).json({ ok: true });
  } catch (err: any) {
    return responder(res, err);
  }
};

/**
 * Vozes e modelos disponíveis no provedor, para o editor da URA montar as
 * listas em vez de pedir um identificador digitado à mão.
 *
 * É POST porque a chave da API vai no corpo: em querystring ela apareceria
 * no log de acesso do servidor e no histórico do navegador.
 */
export const vozes = async (req: Request, res: Response): Promise<Response> => {
  const { provider, apiKey } = req.body || {};
  try {
    const { listarVozes } = await import(
      "../services/WacallsServices/VoiceCatalogService"
    );
    const dados = await listarVozes(String(provider || ""), String(apiKey || ""));
    return res.json(dados);
  } catch (err: any) {
    const { erroDeVoz } = await import(
      "../services/WacallsServices/VoiceCatalogService"
    );
    const { status, mensagem } = erroDeVoz(err);
    // Nunca registra a chave no log, só o provedor e o motivo.
    logger.warn(`[URA] catálogo de vozes (${provider}): ${err?.message}`);
    return res.status(status).json({ error: mensagem });
  }
};

export default { index, show, store, update, remove, vozes };
