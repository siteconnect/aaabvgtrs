import GoogleCalendarIntegration from "../../models/GoogleCalendarIntegration";

export const GetConfig = async (companyId: number) => {
  const integration = await GoogleCalendarIntegration.findOne({ where: { companyId } });
  if (!integration) return null;
  return {
    id: integration.id,
    googleEmail: integration.googleEmail,
    calendarId: integration.calendarId,
    defaultDuration: integration.defaultDuration,
    timezone: integration.timezone,
    isActive: integration.isActive,
    connected: !!integration.accessToken
  };
};

export const UpdateConfig = async (
  companyId: number,
  data: Partial<{ calendarId: string; defaultDuration: number; timezone: string; isActive: boolean }>
) => {
  const integration = await GoogleCalendarIntegration.findOne({ where: { companyId } });
  if (!integration) throw new Error("Integração não conectada.");
  await integration.update(data);
  return GetConfig(companyId);
};

export const Disconnect = async (companyId: number) => {
  await GoogleCalendarIntegration.destroy({ where: { companyId } });
};
