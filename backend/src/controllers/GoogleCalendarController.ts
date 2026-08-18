import { Request, Response } from "express";
import GetAuthUrlService from "../services/GoogleCalendarService/GetAuthUrlService";
import HandleOAuthCallbackService from "../services/GoogleCalendarService/HandleOAuthCallbackService";
import ListCalendarsService from "../services/GoogleCalendarService/ListCalendarsService";
import { GetConfig, UpdateConfig, Disconnect } from "../services/GoogleCalendarService/ConfigService";
import { backendBaseUrlFromRequest } from "../services/GoogleCalendarService/oauthClient";
import logger from "../utils/logger";

export const getAuthUrl = async (req: Request, res: Response): Promise<Response> => {
  const { companyId, id: userId } = req.user as any;
  try {
    // De onde o operador clicou em "Conectar" — usado pra devolver ele pro
    // MESMO painel depois de autorizar no Google (ver comentário em
    // GetAuthUrlService). Sem isso, cliente com domínio próprio voltava
    // pro painel principal, deslogado.
    const rawOrigin =
      (req.headers.origin as string) ||
      (req.headers.referer ? new URL(req.headers.referer as string).origin : "");

    const url = await GetAuthUrlService({
      companyId: Number(companyId),
      userId: Number(userId),
      origin: rawOrigin || undefined,
      // Deduz a URL do backend da própria requisição quando não há
      // BACKEND_URL no .env — faz a integração funcionar sem configuração.
      backendUrl: backendBaseUrlFromRequest(req) || undefined
    });
    return res.json({ url });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
};

/**
 * Endereço do painel pra onde devolver o operador depois de autorizar.
 * Toda a plataforma usa UM domínio só (todas as empresas entram pelo mesmo
 * painel), então na prática isso é sempre o mesmo endereço — o `origin` que
 * viaja no state serve só pra funcionar sem FRONTEND_URL configurado, e é
 * aceito apenas quando bate com o domínio da instalação (mesmo host ou um
 * subdomínio dele). Qualquer outra coisa cai no padrão, pra isso não virar
 * um redirecionamento aberto.
 */
const resolveSafeFrontendUrl = (origin?: string): string => {
  const configured = process.env.FRONTEND_URL || "";

  if (!origin) return configured || "/";

  try {
    const candidate = new URL(origin);
    if (!/^https?:$/.test(candidate.protocol)) return configured || "/";

    // Sem FRONTEND_URL no .env: confia no painel de onde a solicitação
    // partiu (é o mesmo domínio da instalação — o operador estava logado
    // nele pra conseguir clicar em "Conectar").
    if (!configured) return candidate.origin;

    const baseHost = new URL(configured).hostname.toLowerCase();
    const candHost = candidate.hostname.toLowerCase();
    if (candHost === baseHost || candHost.endsWith(`.${baseHost}`)) {
      return candidate.origin;
    }
  } catch (_) {
    /* origin malformado — cai no padrão */
  }

  return configured || "/";
};

export const oauthCallback = async (req: Request, res: Response): Promise<Response | void> => {
  const { code, state, error } = req.query as Record<string, string>;

  // Lê o origin de dentro do state ANTES de processar, pra qualquer
  // resposta (inclusive erro) voltar pro painel certo.
  let stateOrigin: string | undefined;
  try {
    if (state) {
      const parsed = JSON.parse(Buffer.from(state, "base64url").toString("utf8"));
      stateOrigin = parsed?.origin;
    }
  } catch (_) {
    /* state inválido — tratado abaixo */
  }

  const frontendUrl = resolveSafeFrontendUrl(stateOrigin);
  const redirect = (status: "success" | "error", msg?: string) =>
    res.redirect(`${frontendUrl}/google-calendar?status=${status}${msg ? `&message=${encodeURIComponent(msg)}` : ""}`);

  if (error) return redirect("error", error);
  if (!code || !state) return redirect("error", "missing_code");
  try {
    await HandleOAuthCallbackService({
      code,
      state,
      backendUrl: backendBaseUrlFromRequest(req) || undefined
    });
    return redirect("success");
  } catch (err: any) {
    logger.error(`[GoogleCalendar] callback error: ${err.message}`);
    return redirect("error", err.message);
  }
};

export const getConfig = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user as any;
  const cfg = await GetConfig(Number(companyId));
  return res.json(cfg);
};

export const updateConfig = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user as any;
  try {
    const cfg = await UpdateConfig(Number(companyId), req.body || {});
    return res.json(cfg);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
};

export const listCalendars = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user as any;
  try {
    const list = await ListCalendarsService(Number(companyId));
    return res.json(list);
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
};

export const disconnect = async (req: Request, res: Response): Promise<Response> => {
  const { companyId } = req.user as any;
  await Disconnect(Number(companyId));
  return res.json({ ok: true });
};
