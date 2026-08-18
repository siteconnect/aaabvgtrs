import './moduleAlias';
import 'dotenv/config';
import gracefulShutdown from "http-graceful-shutdown";
import app from "./app";
import { initIO } from "./libs/socket";
import logger from "./utils/logger";
import { StartAllWhatsAppsSessions } from "./services/WbotServices/StartAllWhatsAppsSessions";
import { initializeWhatsAppVersion } from "./libs/wbot";
import Company from "./models/Company";
import BullQueue from './libs/queue';
import { startQueueProcess } from "./queues";
import { startLidSyncJob } from "./jobs/LidSyncJob";
import { startPublicFolderCleanupJob } from "./jobs/PublicFolderCleanupJob";
import { restoreFlowWaitTimers } from "./services/WebhookService/FlowWaitTimerService";
import { startWacallsChatEventLoop, isEnabled as wacallsChatEnabled } from "./services/WacallsServices/WacallsChatCallService";

const server = app.listen(process.env.PORT, async () => {
  // ✅ Inicializar versão do WhatsApp Web ANTES de iniciar as sessões
  logger.info("🔄 Inicializando versão do WhatsApp Web...");
  await initializeWhatsAppVersion();
  
  try {
    const companies = await Company.findAll({
      where: { status: true },
      attributes: ["id"]
    });

    const allPromises: Promise<void>[] = companies.map(c =>
      StartAllWhatsAppsSessions(c.id).catch(err => {
        logger.error(
          `Erro ao iniciar sessões WhatsApp da empresa ${c.id}: ${err?.message}`
        );
      })
    );

    await Promise.all(allPromises);
    await startQueueProcess();
  } catch (err: any) {
    logger.error(`Erro na inicialização do servidor: ${err?.message}`);
  }

  if (process.env.REDIS_URI_ACK && process.env.REDIS_URI_ACK !== '') {
    BullQueue.process();
  }

  // Iniciar job de sincronização de LIDs
  startLidSyncJob();

  // Conexão persistente de eventos com o wacalls-chat (chamadas de voz reais)
  if (wacallsChatEnabled()) {
    startWacallsChatEventLoop();
    logger.info("[wacalls-chat] event loop iniciado");
  }

  // Iniciar job de limpeza das pastas public
  startPublicFolderCleanupJob();

  // Restaurar timers persistidos do waitInput (sobrevivem a reinícios)
  restoreFlowWaitTimers().catch(err =>
    logger.error(`Falha ao restaurar timers do waitInput: ${err?.message}`)
  );



  logger.info(`Server started on port: ${process.env.PORT}`);
});

process.on("uncaughtException", err => {
  console.error(`${new Date().toUTCString()} uncaughtException:`, err.message);
  console.error(err.stack);
  process.exit(1);
});

process.on("unhandledRejection", (reason, p) => {
  console.error(
    `${new Date().toUTCString()} unhandledRejection:`,
    reason,
    p
  );
  process.exit(1);
});

initIO(server);
gracefulShutdown(server);
