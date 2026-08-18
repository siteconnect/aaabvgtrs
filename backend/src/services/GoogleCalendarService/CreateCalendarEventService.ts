import getAuthenticatedClient from "./getAuthenticatedClient";
import { ensureGoogleLib } from "./oauthClient";

export interface CreateEventParams {
  companyId: number;
  summary: string;
  description?: string;
  startISO: string;       // ISO 8601 (com timezone)
  endISO?: string;        // se ausente, calcula a partir de durationMinutes
  durationMinutes?: number;
  attendees?: string[];   // e-mails
  calendarId?: string;    // override; default = configuração da empresa
  timezone?: string;      // override; default = configuração da empresa
}

const CreateCalendarEventService = async (params: CreateEventParams) => {
  const { oauth2, integration } = await getAuthenticatedClient(params.companyId);
  const { google } = ensureGoogleLib();
  const calendar = google.calendar({ version: "v3", auth: oauth2 });

  const timezone = params.timezone || integration.timezone || "America/Sao_Paulo";
  const calendarId = params.calendarId || integration.calendarId || "primary";

  const startDate = new Date(params.startISO);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error(`Data/hora inicial inválida: ${params.startISO}`);
  }
  const durationMin = params.durationMinutes || integration.defaultDuration || 30;
  const endDate = params.endISO ? new Date(params.endISO) : new Date(startDate.getTime() + durationMin * 60_000);

  const event: any = {
    summary: params.summary,
    description: params.description || "",
    start: { dateTime: startDate.toISOString(), timeZone: timezone },
    end: { dateTime: endDate.toISOString(), timeZone: timezone }
  };
  if (params.attendees && params.attendees.length > 0) {
    event.attendees = params.attendees
      .filter(Boolean)
      .map(email => ({ email }));
  }

  const { data } = await calendar.events.insert({
    calendarId,
    requestBody: event,
    sendUpdates: event.attendees ? "all" : "none"
  });

  return {
    eventId: data.id,
    htmlLink: data.htmlLink,
    hangoutLink: data.hangoutLink,
    status: data.status,
    start: data.start,
    end: data.end
  };
};

export default CreateCalendarEventService;
