import React, { useEffect, useState, useCallback } from "react";
import * as XLSX from "xlsx";
import {
  Paper,
  Grid,
  TextField,
  MenuItem,
  Button,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Typography,
  Box,
  Chip,
  CircularProgress,
  Tooltip,
} from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import { SaveAlt } from "@material-ui/icons";
import { Campaign as CampaignIcon } from "@mui/icons-material";
import moment from "moment";
import api from "../../services/api";
import MainContainer from "../../components/MainContainer";
import MainHeader from "../../components/MainHeader";
import Title from "../../components/Title";
import toastError from "../../errors/toastError";
import { i18n } from "../../translate/i18n";

const useStyles = makeStyles((theme) => ({
  root: {
    padding: theme.spacing(2),
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(2),
    overflow: "auto",
  },
  filters: {
    padding: theme.spacing(2),
  },
  kpis: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: theme.spacing(1.5),
  },
  kpiCard: {
    padding: theme.spacing(1.5, 2),
    display: "flex",
    flexDirection: "column",
    gap: 4,
  },
  kpiValue: { fontSize: 22, fontWeight: 700 },
  kpiLabel: { fontSize: 12, color: theme.palette.text.secondary, textTransform: "uppercase" },
  tableWrap: { padding: theme.spacing(1.5), overflowX: "auto" },
}));

const STATUS_COLOR = {
  new: "default",
  contact: "primary",
  qualified: "primary",
  purchase: "secondary",
  lost: "default",
};
const statusLabel = (k) =>
  i18n.t(`adsReport.statusOptions.${k}`) || k;

const today = moment().format("YYYY-MM-DD");
const monthAgo = moment().subtract(30, "days").format("YYYY-MM-DD");

const AdsReport = () => {
  const classes = useStyles();
  const [loading, setLoading] = useState(false);
  const [startDate, setStartDate] = useState(monthAgo);
  const [endDate, setEndDate] = useState(today);
  const [status, setStatus] = useState("all");
  const [searchParam, setSearchParam] = useState("");
  const [data, setData] = useState({ leads: [], totals: {}, byAd: [], count: 0 });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get("/leads/report", {
        params: { startDate, endDate, status, searchParam, pageNumber: 1 },
      });
      setData(res);
    } catch (err) {
      toastError(err);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, status, searchParam]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const exportXlsx = () => {
    const c = (k) => i18n.t(`adsReport.columns.${k}`);
    const rows = data.leads.map((l) => ({
      [c("date")]: moment(l.createdAt).format("DD/MM/YYYY HH:mm"),
      [c("contact")]: l.contact?.name || "",
      [c("phone")]: l.phone,
      [c("ad")]: l.adTitle || "",
      [`${c("ad")} ${c("id")}`]: l.adId || "",
      "CTWA CLID": l.ctwa_clid || "",
      [c("origin")]: l.sourceType || "",
      URL: l.sourceUrl || "",
      [c("channel")]: l.channel,
      [c("status")]: statusLabel(l.status),
      [c("capi")]: l.lastCapiEvent || "",
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, i18n.t("adsReport.leadsTitle"));

    const adsRows = (data.byAd || []).map((a) => ({
      [c("ad")]: a.adTitle,
      [`${c("ad")} ${c("id")}`]: a.adId,
      [c("leads")]: a.total,
      [c("sales")]: a.purchases,
      [c("conv")]: a.total ? ((a.purchases / a.total) * 100).toFixed(1) : "0",
    }));
    const wsAds = XLSX.utils.json_to_sheet(adsRows);
    XLSX.utils.book_append_sheet(wb, wsAds, i18n.t("adsReport.performanceTitle"));

    XLSX.writeFile(wb, `relatorio-anuncios-${today}.xlsx`);
  };

  return (
    <MainContainer>
      <MainHeader>
        <Title>
          <CampaignIcon style={{ verticalAlign: "middle", marginRight: 8 }} />
          {i18n.t("adsReport.title")}
        </Title>
      </MainHeader>

      <Paper className={classes.root} variant="outlined">
        <Paper className={classes.filters} variant="outlined">
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                size="small"
                label={i18n.t("adsReport.startDate")}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                size="small"
                label={i18n.t("adsReport.endDate")}
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                size="small"
                select
                label={i18n.t("adsReport.status")}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <MenuItem value="all">{i18n.t("adsReport.statusOptions.all")}</MenuItem>
                <MenuItem value="new">{i18n.t("adsReport.statusOptions.new")}</MenuItem>
                <MenuItem value="contact">{i18n.t("adsReport.statusOptions.contact")}</MenuItem>
                <MenuItem value="qualified">{i18n.t("adsReport.statusOptions.qualified")}</MenuItem>
                <MenuItem value="purchase">{i18n.t("adsReport.statusOptions.purchase")}</MenuItem>
                <MenuItem value="lost">{i18n.t("adsReport.statusOptions.lost")}</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                size="small"
                label={i18n.t("adsReport.search")}
                value={searchParam}
                onChange={(e) => setSearchParam(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <Box display="flex" gap={1} style={{ gap: 8 }}>
                <Button variant="contained" color="primary" onClick={fetchData} disabled={loading}>
                  {loading ? <CircularProgress size={20} /> : i18n.t("adsReport.filter")}
                </Button>
                <Button variant="outlined" startIcon={<SaveAlt />} onClick={exportXlsx} disabled={!data.leads.length}>
                  {i18n.t("adsReport.export")}
                </Button>
              </Box>
            </Grid>
          </Grid>
        </Paper>

        <Box className={classes.kpis}>
          {[
            { k: "total", label: i18n.t("adsReport.kpis.total") },
            { k: "new", label: i18n.t("adsReport.kpis.new") },
            { k: "contact", label: i18n.t("adsReport.kpis.contact") },
            { k: "qualified", label: i18n.t("adsReport.kpis.qualified") },
            { k: "purchase", label: i18n.t("adsReport.kpis.purchase") },
            { k: "lost", label: i18n.t("adsReport.kpis.lost") },
          ].map((kpi) => (
            <Paper key={kpi.k} className={classes.kpiCard} variant="outlined">
              <span className={classes.kpiLabel}>{kpi.label}</span>
              <span className={classes.kpiValue}>{data.totals?.[kpi.k] || 0}</span>
            </Paper>
          ))}
        </Box>

        <Paper className={classes.tableWrap} variant="outlined">
          <Typography variant="subtitle1" style={{ padding: 8 }}>
            {i18n.t("adsReport.performanceTitle")}
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{i18n.t("adsReport.columns.ad")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.id")}</TableCell>
                <TableCell align="right">{i18n.t("adsReport.columns.leads")}</TableCell>
                <TableCell align="right">{i18n.t("adsReport.columns.sales")}</TableCell>
                <TableCell align="right">{i18n.t("adsReport.columns.conv")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data.byAd || []).map((a, idx) => (
                <TableRow key={`${a.adId}-${idx}`}>
                  <TableCell>{a.adTitle}</TableCell>
                  <TableCell>{a.adId}</TableCell>
                  <TableCell align="right">{a.total}</TableCell>
                  <TableCell align="right">{a.purchases}</TableCell>
                  <TableCell align="right">
                    {a.total ? ((a.purchases / a.total) * 100).toFixed(1) : "0"}%
                  </TableCell>
                </TableRow>
              ))}
              {!data.byAd?.length && (
                <TableRow>
                  <TableCell colSpan={5} align="center" style={{ color: "#888" }}>
                    {i18n.t("adsReport.empty.ads")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>

        <Paper className={classes.tableWrap} variant="outlined">
          <Typography variant="subtitle1" style={{ padding: 8 }}>
            {i18n.t("adsReport.leadsTitle")} ({data.count || 0})
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{i18n.t("adsReport.columns.date")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.contact")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.phone")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.ad")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.origin")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.channel")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.status")}</TableCell>
                <TableCell>{i18n.t("adsReport.columns.capi")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.leads.map((l) => {
                const st = { label: statusLabel(l.status), color: STATUS_COLOR[l.status] || "default" };
                return (
                  <TableRow key={l.id}>
                    <TableCell>{moment(l.createdAt).format("DD/MM/YY HH:mm")}</TableCell>
                    <TableCell>{l.contact?.name || "-"}</TableCell>
                    <TableCell>{l.phone}</TableCell>
                    <TableCell>
                      <Tooltip title={l.adBody || ""}>
                        <span>{l.adTitle || "-"}</span>
                      </Tooltip>
                    </TableCell>
                    <TableCell>{l.sourceType || "-"}</TableCell>
                    <TableCell>{l.channel}</TableCell>
                    <TableCell>
                      <Chip size="small" label={st.label} color={st.color} />
                    </TableCell>
                    <TableCell>
                      {l.lastCapiEvent ? (
                        <Tooltip title={l.lastCapiError || i18n.t("adsReport.capiTooltip", { when: moment(l.lastCapiAt).fromNow() })}>
                          <Chip
                            size="small"
                            label={l.lastCapiEvent}
                            color={l.lastCapiError ? "default" : "primary"}
                          />
                        </Tooltip>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {!data.leads.length && (
                <TableRow>
                  <TableCell colSpan={8} align="center" style={{ color: "#888" }}>
                    {i18n.t("adsReport.empty.leads")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Paper>
      </Paper>
    </MainContainer>
  );
};

export default AdsReport;