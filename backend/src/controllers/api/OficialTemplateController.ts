import { Request, Response } from "express";
import AppError from "../../errors/AppError";
import Whatsapp from "../../models/Whatsapp";
import Ticket from "../../models/Ticket";
import { Mutex } from "async-mutex";
import CreateOrUpdateContactService from "../../services/ContactServices/CreateOrUpdateContactService";
import FindOrCreateTicketService from "../../services/TicketServices/FindOrCreateTicketService";
import CompaniesSettings from "../../models/CompaniesSettings";
import SendWhatsAppOficialMessage from "../../services/WhatsAppOficial/SendWhatsAppOficialMessage";
import {
  IMetaMessageTemplate,
  IMetaMessageTemplateComponents
} from "../../libs/whatsAppOficial/IWhatsAppOficial.interfaces";
import QuickMessage from "../../models/QuickMessage";
import QuickMessageComponent from "../../models/QuickMessageComponent";
import buildTemplateBodyToSave from "../../helpers/BuildTemplateBodyToSave";

type Body = {
  number?: string;
  numero?: string;
  whatsappId?: number;
  template?: IMetaMessageTemplate | string;
  templateName?: string;
  language?: string;
  components?: IMetaMessageTemplateComponents[];
  campanha?: string;
  bodyToSave?: string;
  variaveis?: any;
  variables?: any;
  params?: any;
  parameters?: any;
};

/**
 * POST /api/oficial/send-template
 *
 * Aceita dois formatos:
 *
 * 1) Completo:
 * {
 *   "number": "5511999999999",
 *   "whatsappId": 19, // opcional - se omitido usa o whatsapp do token
 *   "template": {
 *     "name": "captacao",
 *     "language": { "code": "pt_BR" },
 *     "components": []
 *   },
 *   "campanha": "01"            // opcional
 * }
 *
 * 2) Simplificado (compatível com Oficial.php antigo):
 * ?numero=5511...&template=captacao&campanha=01
 * ou body:
 * { "numero": "...", "template": "captacao", "campanha": "01" }
 */
export const sendTemplate = async (
  req: Request,
  res: Response
): Promise<Response> => {
  // Permite GET (querystring) e POST (json)
  const src: Body = { ...(req.query as any), ...(req.body || {}) };

  // Token -> Whatsapp
  const authHeader = req.headers.authorization;
  const [, token] = (authHeader || "").split(" ");
  if (!token) throw new AppError("Token ausente.", 401);
  const cleanToken = token.replace(/^["']|["']$/g, "").trim();

  let whatsapp: Whatsapp | null = null;
  if (src.whatsappId) {
    whatsapp = await Whatsapp.findByPk(src.whatsappId);
    if (!whatsapp) throw new AppError(`Whatsapp #${src.whatsappId} não encontrado.`, 404);
    // garante que o token bate com a empresa do whatsapp
    const tokenOwner = await Whatsapp.findOne({ where: { token: cleanToken } });
    if (!tokenOwner || tokenOwner.companyId !== whatsapp.companyId) {
      throw new AppError("Token inválido para a conexão informada.", 401);
    }
  } else {
    whatsapp = await Whatsapp.findOne({ where: { token: cleanToken } });
    if (!whatsapp) throw new AppError("Token inválido.", 401);
  }

  if (whatsapp.channel !== "whatsapp_oficial") {
    throw new AppError(
      `Conexão #${whatsapp.id} não é WhatsApp Oficial (channel=${whatsapp.channel}).`,
      400
    );
  }

  // Número
  const rawNumber = (src.number || src.numero || "").toString().replace(/\D/g, "");
  if (!rawNumber) throw new AppError("Número (number/numero) é obrigatório.", 400);

  // Monta template
  let template: IMetaMessageTemplate;
  if (src.template && typeof src.template === "object") {
    template = src.template as IMetaMessageTemplate;
  } else {
    const name = (typeof src.template === "string" ? src.template : src.templateName) || "";
    if (!name) throw new AppError("Nome do template é obrigatório.", 400);
    template = {
      name,
      language: { code: src.language || "pt_BR" },
      components: src.components || []
    };
  }

  const companyId = whatsapp.companyId;

  // Auto-preenche components do body se ausentes, consultando o template salvo localmente.
  try {
    const hasBody = Array.isArray(template.components)
      && template.components.some(c => String((c as any)?.type || "").toLowerCase() === "body");
    if (!hasBody) {
      const qm = await QuickMessage.findOne({
        where: { shortcode: template.name, companyId },
        include: [{ model: QuickMessageComponent, as: "components" }] as any
      });
      const comps: any[] = (qm as any)?.components || (qm as any)?.QuickMessageComponents || [];
      const bodyComp = comps.find((c: any) => String(c.type || "").toUpperCase() === "BODY");
      const bodyText: string = bodyComp?.text || "";
      const placeholders = (bodyText.match(/{{\s*\d+\s*}}/g) || []);
      const expected = placeholders.length;
      if (expected > 0) {
        const provided =
          src.variaveis ?? src.variables ?? src.params ?? src.parameters ?? [];
        let values: string[] = [];
        if (Array.isArray(provided)) {
          values = provided.map(v => String(v ?? "").trim());
        } else if (provided && typeof provided === "object") {
          values = Object.keys(provided)
            .sort((a, b) => Number(a) - Number(b))
            .map(k => String((provided as any)[k] ?? "").trim());
        } else if (typeof provided === "string" && provided.length > 0) {
          values = provided.split(/[|,;]/).map(v => v.trim());
        }
        while (values.length < expected) values.push("-");
        const parameters = values
          .slice(0, expected)
          .map(text => ({ type: "text", text: text || "-" }));
        template.components = [
          ...(Array.isArray(template.components) ? template.components : []),
          { type: "body", parameters } as any
        ];
        console.log(
          `[OficialTemplateController] auto-preencheu ${expected} parâmetro(s) do body para template "${template.name}"`
        );
      }
    }
  } catch (e: any) {
    console.warn(
      `[OficialTemplateController] não foi possível inferir variáveis do template "${template.name}": ${e?.message}`
    );
  }

  // Cria/acha contato (whatsapp_oficial não precisa validar via Baileys)
  const jid = `${rawNumber}@s.whatsapp.net`;
  const contactData = {
    name: rawNumber,
    number: rawNumber,
    profilePicUrl: "",
    isGroup: false,
    companyId,
    whatsappId: whatsapp.id,
    remoteJid: jid
  };
  const contact = await CreateOrUpdateContactService(contactData);

  const settings = await CompaniesSettings.findOne({ where: { companyId } });

  // Cria/acha ticket
  const mutex = new Mutex();
  const ticket = await mutex.runExclusive(async () => {
    return FindOrCreateTicketService(
      contact,
      whatsapp,
      0,
      companyId,
      null,
      null,
      null,
      whatsapp.channel,
      null,
      false,
      settings,
      false,
      false
    );
  });

  // Garante whatsapp carregado no ticket (necessário p/ SendWhatsAppOficialMessage)
  if (!ticket.whatsapp) {
    (ticket as any).whatsapp = whatsapp;
  }

  // bodyToSave: o que aparece no chat.
  // Monta no formato esperado por frontend/src/components/MessagesList/templates.js:
  //   "<URL imagem opcional>\n<texto renderizado>||||<JSON botões>"
  let bodyToSave = src.bodyToSave || "";
  try {
    const qm = await QuickMessage.findOne({
      where: { shortcode: template.name, companyId },
      include: [{ model: QuickMessageComponent, as: "components" }] as any
    });
    const tplComponents: any[] =
      (qm as any)?.components || (qm as any)?.QuickMessageComponents || [];
    const rendered = buildTemplateBodyToSave(
      tplComponents,
      (template as any).components,
      bodyToSave
    );
    if (rendered && rendered !== "||||[]") {
      bodyToSave = rendered;
    }
  } catch (e: any) {
    console.warn(
      `[OficialTemplateController] falha ao montar bodyToSave: ${e?.message}`
    );
  }
  if (!bodyToSave) {
    bodyToSave =
      `📋 Template: ${template.name}${src.campanha ? ` | Campanha: ${src.campanha}` : ""}`;
  }

  try {
    const sent = await SendWhatsAppOficialMessage({
      body: bodyToSave,
      ticket,
      type: "template",
      template,
      bodyToSave
    });

    return res.status(200).json({
      status: "SUCCESS",
      ticketId: ticket.id,
      contactId: contact.id,
      whatsappId: whatsapp.id,
      campanha: src.campanha || null,
      meta: sent
    });
  } catch (err: any) {
    // Devolve o motivo REAL da Meta para facilitar diagnóstico
    const detalhe = err?.message || "Falha desconhecida";
    console.error(`[OficialTemplateController] Falha envio template`, {
      template: template.name,
      numero: rawNumber,
      whatsappId: whatsapp.id,
      detalhe
    });
    return res.status(400).json({
      status: "ERROR",
      whatsappId: whatsapp.id,
      template: template.name,
      numero: rawNumber,
      detalhe_meta: detalhe,
      dica:
        "Verifique: 1) nome do template exato e aprovado, 2) idioma (pt_BR x pt), " +
        "3) variáveis obrigatórias ({{1}}, {{2}}...) sendo enviadas em 'components', " +
        "4) número com DDI sem '+', 5) token da Meta válido na conexão."
    });
  }
};

/**
 * GET /api/oficial/templates
 *
 * Lista templates oficiais disponíveis para a empresa do token informado.
 * Header: Authorization: Bearer <EMPRESA_TOKEN>
 */
export const listTemplates = async (
  req: Request,
  res: Response
): Promise<Response> => {
  const authHeader = req.headers.authorization;
  const [, token] = (authHeader || "").split(" ");
  if (!token) throw new AppError("Token ausente.", 401);
  const cleanToken = token.replace(/^["']|["']$/g, "").trim();

  const whatsapp = await Whatsapp.findOne({ where: { token: cleanToken } });
  if (!whatsapp) throw new AppError("Token inválido.", 401);

  const companyId = whatsapp.companyId;

  const where: any = { companyId, isOficial: true };
  const templates = await QuickMessage.findAll({
    where,
    include: [{ model: QuickMessageComponent, as: "components" }] as any,
    order: [["shortcode", "ASC"]]
  });

  const data = templates.map((t: any) => {
    const comps: any[] = t.components || t.QuickMessageComponents || [];
    const bodyComp = comps.find(
      (c: any) => String(c.type || "").toUpperCase() === "BODY"
    );
    const bodyText: string = bodyComp?.text || t.message || "";
    const placeholders = bodyText.match(/{{\s*\d+\s*}}/g) || [];
    return {
      id: t.id,
      name: t.shortcode,
      language: t.language,
      status: t.status,
      category: t.category,
      whatsappId: t.whatsappId,
      body: bodyText,
      variaveis: placeholders.length,
      components: comps.map((c: any) => ({
        type: c.type,
        text: c.text,
        format: c.format
      }))
    };
  });

  return res.status(200).json({
    status: "OK",
    whatsappId: whatsapp.id,
    total: data.length,
    templates: data
  });
};