import { getIO } from "../../libs/socket";
import { sendPushToUser, sendPushToCompanyUsers } from "../PushNotificationService";
import Contact from "../../models/Contact";
import UserQueue from "../../models/UserQueue";
import Message from "../../models/Message";
import Queue from "../../models/Queue";
import Tag from "../../models/Tag";
import Ticket from "../../models/Ticket";
import User from "../../models/User";
import Whatsapp from "../../models/Whatsapp";

export interface MessageData {
  wid: string;
  ticketId: number;
  body: string;
  contactId?: number;
  fromMe?: boolean;
  read?: boolean;
  mediaType?: string;
  mediaUrl?: string;
  ack?: number;
  queueId?: number;
  userId?: number;
  channel?: string;
  ticketTrakingId?: number;
  isPrivate?: boolean;
  ticketImported?: any;
  isForwarded?: boolean;
  quotedMsgId?: string | number | null;
}
interface Request {
  messageData: MessageData;
  companyId: number;
}

const CreateMessageService = async ({
  messageData,
  companyId
}: Request): Promise<Message> => {
  
  const correctMediaType = (data: MessageData): MessageData => {
    // Se já tem mediaType definido como audio, manter
    if (data.mediaType === 'audio') {
      return data;
    }

    // Verificar se deveria ser áudio baseado na URL ou outros indicadores
    const shouldBeAudio = (data: MessageData): boolean => {
      // Verificar pela URL
      if (data.mediaUrl) {
        const audioExtensions = ['.mp3', '.wav', '.ogg', '.webm', '.m4a', '.aac'];
        const url = data.mediaUrl.toLowerCase();
        if (audioExtensions.some(ext => url.includes(ext))) {
          return true;
        }
        
        // Verificar se tem padrão de nome de áudio
        if (url.includes('audio_')) {
          return true;
        }
      }

      // Verificar pelo body
      if (data.body && typeof data.body === 'string') {
        const body = data.body.toLowerCase();
        if (body.includes('áudio gravado') || body.includes('🎵 arquivo de áudio')) {
          return true;
        }
      }

      return false;
    };

    // Se deveria ser áudio, corrigir o tipo
    if (shouldBeAudio(data)) {
      return {
        ...data,
        mediaType: 'audio'
      };
    }

    return data;
  };

  const correctedMessageData = correctMediaType(messageData);

  // Se for mensagem enviada pelo sistema (fromMe) e não veio userId explícito,
  // usa o atendente atualmente vinculado ao ticket para atribuir autoria.
  if (correctedMessageData.fromMe && !correctedMessageData.userId) {
    try {
      const t = await Ticket.findByPk(correctedMessageData.ticketId, { attributes: ["id", "userId"] });
      if (t?.userId) {
        correctedMessageData.userId = t.userId;
      }
    } catch {}
  }

  await Message.upsert({ ...correctedMessageData, companyId });


  // Incrementar contadores de mensagens enviadas/recebidas na conexão
  try {
    const ticket = await Ticket.findByPk(correctedMessageData.ticketId);
    if (ticket?.whatsappId) {
      const field = correctedMessageData.fromMe ? 'sentMessages' : 'receivedMessages';
      await Whatsapp.increment(field, { where: { id: ticket.whatsappId } });
    }
  } catch (err) {
    console.warn('Erro ao incrementar contador de mensagens:', err);
  }

  const message = await Message.findOne({
    where: {
      wid: correctedMessageData.wid,
      companyId
    },
    include: [
      "contact",
      {
        model: Ticket,
        as: "ticket",
        include: [
          {
            model: Contact,
            attributes: ["id", "name", "number", "email", "profilePicUrl", "acceptAudioMessage", "active", "urlPicture", "companyId", "isGroup", "remoteJid"],
            include: ["extraInfo", "tags"]
          },
          {
            model: Queue,
            attributes: ["id", "name", "color"]
          },
          {
            model: Whatsapp,
            attributes: ["id", "name", "groupAsTicket", "color"]
          },
          {
            model: User,
            attributes: ["id", "name"]
          },
          {
            model: Tag,
            as: "tags",
            attributes: ["id", "name", "color"]
          }
        ]
      },
      {
        model: Message,
        as: "quotedMsg",
        include: ["contact"]
      }
    ]
  });

  if (message.ticket.queueId !== null && message.queueId === null) {
    await message.update({ queueId: message.ticket.queueId });
  }

  if (message.isPrivate) {
    await message.update({ wid: `PVT${message.id}` });
  }

  if (!message) {
    throw new Error("ERR_CREATING_MESSAGE");
  }

  const io = getIO();

  if (!messageData?.ticketImported) {
    // Garantir que o ticket tenha lastMessage atualizado
    if (message.ticket && messageData.body && !message.ticket.lastMessage) {
      message.ticket.lastMessage = messageData.body;
    }

    io.of(String(companyId))
      .emit(`company-${companyId}-appMessage`, {
        action: "create",
        message,
        ticket: message.ticket,
        contact: message.ticket.contact
      });

    // Enviar push notification (não-bloqueante)
    if (!message.fromMe) {
      const contactName = message.ticket?.contact?.name || "Contato";
      const pushPayload = {
        title: `💬 ${contactName}`,
        body: message.body?.substring(0, 100) || "Nova mensagem",
        icon: message.ticket?.contact?.urlPicture || "/android-chrome-192x192.png",
        tag: `ticket-${message.ticket.id}`,
        url: `/tickets/${message.ticket.uuid}`,
        ticketId: message.ticket.id
      };

      if (message.ticket?.userId) {
        // Ticket com atendente: push só para o atendente
        sendPushToUser(message.ticket.userId, companyId, pushPayload).catch(() => {});
      } else if (message.ticket?.queueId) {
        // Ticket sem atendente mas com fila: push para todos os usuários da fila
        UserQueue.findAll({ where: { queueId: message.ticket.queueId }, attributes: ["userId"] })
          .then(userQueues => {
            const userIds = userQueues.map(uq => uq.userId);
            if (userIds.length > 0) {
              sendPushToCompanyUsers(companyId, userIds, pushPayload).catch(() => {});
            }
          })
          .catch(() => {});
      }
    }
  }

  return message;
};

export default CreateMessageService;
