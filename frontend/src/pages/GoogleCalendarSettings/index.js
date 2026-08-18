import React, { useEffect, useState, useContext } from "react";
import {
  Container,
  Paper,
  Typography,
  Button,
  TextField,
  MenuItem,
  Box,
  CircularProgress,
  Divider,
  Chip,
  Stack,
  Alert,
} from "@mui/material";
import EventIcon from "@mui/icons-material/Event";
import { toast } from "react-toastify";

import api from "../../services/api";
import { AuthContext } from "../../context/Auth/AuthContext";
import { i18n } from "../../translate/i18n";

const t = (key, fallback) => {
  const v = i18n.t(key);
  return v === key ? fallback : v;
};

const GoogleCalendarSettings = () => {
  const { user } = useContext(AuthContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState(null);
  const [calendars, setCalendars] = useState([]);

  const params = new URLSearchParams(window.location.search);
  const statusFromCallback = params.get("status");
  const messageFromCallback = params.get("message");

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/google-calendar/config");
      setConfig(data);
      if (data?.connected) {
        try {
          const { data: cals } = await api.get("/google-calendar/calendars");
          setCalendars(cals);
        } catch (e) {
          // silencioso
        }
      }
    } catch (err) {
      // sem config
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    if (statusFromCallback === "success") {
      toast.success(t("googleCalendar.toast.connected", "Google Agenda conectado!"));
      window.history.replaceState({}, document.title, window.location.pathname);
    } else if (statusFromCallback === "error") {
      toast.error(
        t("googleCalendar.toast.connectFail", "Falha ao conectar: ") +
          (messageFromCallback || t("googleCalendar.toast.unknownError", "erro desconhecido"))
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const translateBackendError = (err) => {
    const raw = err?.response?.data?.error || err?.message || "";
    if (raw === "ERR_GOOGLE_CALENDAR_CREDENTIALS_MISSING") {
      return t(
        "googleCalendar.errors.credentialsMissing",
        "O Google Agenda ainda não foi liberado nesta plataforma. Peça ao administrador para cadastrar o Client ID e o Client Secret do Google em Configurações."
      );
    }
    if (raw === "ERR_GOOGLE_CALENDAR_REDIRECT_URI_MISSING") {
      return t(
        "googleCalendar.errors.redirectMissing",
        "Não foi possível identificar o endereço do servidor para o retorno do Google. Avise o administrador."
      );
    }
    return raw || t("googleCalendar.toast.authUrlError", "Erro ao gerar URL de autorização.");
  };

  const handleConnect = async () => {
    try {
      const { data } = await api.get("/google-calendar/auth-url");
      window.location.href = data.url;
    } catch (err) {
      toast.error(translateBackendError(err));
    }
  };

  const handleDisconnect = async () => {
    if (!window.confirm(t("googleCalendar.confirmDisconnect", "Desconectar Google Agenda?"))) return;
    try {
      await api.delete("/google-calendar/disconnect");
      toast.success(t("googleCalendar.toast.disconnected", "Desconectado."));
      setConfig(null);
      setCalendars([]);
    } catch (err) {
      toast.error(t("googleCalendar.toast.disconnectError", "Erro ao desconectar."));
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put("/google-calendar/config", {
        calendarId: config.calendarId,
        defaultDuration: Number(config.defaultDuration) || 30,
        timezone: config.timezone || "America/Sao_Paulo",
        isActive: !!config.isActive,
      });
      setConfig(data);
      toast.success(t("googleCalendar.toast.saved", "Configuração salva."));
    } catch (err) {
      toast.error(translateBackendError(err) || t("googleCalendar.toast.saveError", "Erro ao salvar."));
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <Container sx={{ py: 4 }}>
        <CircularProgress />
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Paper sx={{ p: 3 }}>
        <Stack direction="row" alignItems="center" spacing={1} mb={1}>
          <EventIcon color="primary" />
          <Typography variant="h5" fontWeight={700}>
            {t("googleCalendar.title", "Integração Google Agenda")}
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" mb={2}>
          {t(
            "googleCalendar.subtitle",
            "Conecte uma conta Google para permitir que o FlowBuilder crie eventos automáticos na agenda durante atendimentos."
          )}
        </Typography>
        <Divider sx={{ mb: 3 }} />

        {!config?.connected ? (
          <Box>
            <Alert severity="info" sx={{ mb: 2 }}>
              {t("googleCalendar.notConnected", "Nenhuma conta Google conectada para esta empresa.")}
            </Alert>
            <Button variant="contained" onClick={handleConnect}>
              {t("googleCalendar.connect", "Conectar Google Agenda")}
            </Button>
          </Box>
        ) : (
          <Box>
            <Stack direction="row" spacing={2} alignItems="center" mb={2}>
              <Chip
                color="success"
                label={`${t("googleCalendar.connectedAs", "Conectado")}: ${config.googleEmail || "—"}`}
              />
              <Button color="error" variant="outlined" onClick={handleDisconnect}>
                {t("googleCalendar.disconnect", "Desconectar")}
              </Button>
            </Stack>

            <Stack spacing={2} maxWidth={500}>
              <TextField
                select
                label={t("googleCalendar.defaultCalendar", "Agenda padrão")}
                value={config.calendarId || "primary"}
                onChange={(e) => setConfig({ ...config, calendarId: e.target.value })}
              >
                <MenuItem value="primary">
                  {t("googleCalendar.primary", "primary (padrão)")}
                </MenuItem>
                {calendars.map((c) => (
                  <MenuItem key={c.id} value={c.id}>
                    {c.summary} {c.primary ? `(${t("googleCalendar.main", "principal")})` : ""}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                label={t("googleCalendar.defaultDuration", "Duração padrão (minutos)")}
                type="number"
                value={config.defaultDuration || 30}
                onChange={(e) =>
                  setConfig({ ...config, defaultDuration: e.target.value })
                }
              />

              <TextField
                label={t("googleCalendar.timezone", "Fuso horário")}
                value={config.timezone || "America/Sao_Paulo"}
                onChange={(e) => setConfig({ ...config, timezone: e.target.value })}
                helperText={t("googleCalendar.timezoneHelp", "Ex.: America/Sao_Paulo")}
              />

              <Box>
                <Button
                  variant="contained"
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving
                    ? t("googleCalendar.saving", "Salvando...")
                    : t("googleCalendar.save", "Salvar configurações")}
                </Button>
              </Box>
            </Stack>
          </Box>
        )}
      </Paper>
    </Container>
  );
};

export default GoogleCalendarSettings;
