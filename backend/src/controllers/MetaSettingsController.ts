import { Request, Response } from "express";
import Setting from "../models/Setting";
import AppError from "../errors/AppError";

const META_KEYS = [
  "metaAppId",
  "metaAppSecret",
  "metaVerifyToken",
  "metaConfigurationId",
  "metaSystemUserToken",
  "googleClientId",
  "googleClientSecret",
  "googleCalendarClientId",
  "googleCalendarClientSecret"
];

// Permissão de super admin é validada pelo middleware `isSuper` na rota.
// Removido o check redundante baseado em `req.user.super`, pois o payload
// do JWT não inclui esse campo e estava causando ERR_NO_PERMISSION.
const ensureSuper = (_req: Request) => {
  return;
};

export const getMetaSettings = async (
  req: Request,
  res: Response
): Promise<Response> => {
  ensureSuper(req);

  const result: Record<string, string> = {};

  for (const key of META_KEYS) {
    const setting = await Setting.findOne({ where: { key, companyId: 1 } });
    result[key] = setting ? setting.value : "";
  }

  // Env fallbacks só para exibição (placeholder informativo)
  result.envAppId =
    process.env.FACEBOOK_APP_ID || process.env.REACT_APP_FACEBOOK_APP_ID || "";
  result.envVerifyToken = process.env.VERIFY_TOKEN || "";

  return res.json(result);
};

export const updateMetaSettings = async (
  req: Request,
  res: Response
): Promise<Response> => {
  ensureSuper(req);

  const data = req.body || {};

  try {
    for (const key of META_KEYS) {
      if (data[key] === undefined) continue;

      const value = String(data[key] ?? "");

      // Não sobrescreve um valor já salvo com string vazia;
      // o usuário pode estar configurando apenas um subconjunto (ex: só Google).
      const existing = await Setting.findOne({ where: { key, companyId: 1 } });

      if (!existing) {
        if (!value) continue;
        await Setting.create({ key, value, companyId: 1 } as any);
      } else {
        if (value === "" && existing.value) continue;
        await existing.update({ value });
      }
    }

    return res.json({ message: "OK" });
  } catch (err: any) {
    console.error("[MetaSettings] update error:", err);
    return res
      .status(500)
      .json({ error: err?.message || "Erro ao salvar configurações da Meta." });
  }
};
