import React from "react";

import Paper from "@material-ui/core/Paper";
import Grid from "@material-ui/core/Grid";
import TextField from "@material-ui/core/TextField";
import Typography from "@material-ui/core/Typography";
import IconButton from "@material-ui/core/IconButton";
import Tooltip from "@material-ui/core/Tooltip";
import FormControl from "@material-ui/core/FormControl";
import InputLabel from "@material-ui/core/InputLabel";
import Select from "@material-ui/core/Select";
import MenuItem from "@material-ui/core/MenuItem";
import Button from "@material-ui/core/Button";
import Divider from "@material-ui/core/Divider";
import { makeStyles } from "@material-ui/core/styles";

import AddIcon from "@material-ui/icons/Add";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import ArrowUpwardIcon from "@material-ui/icons/ArrowUpward";
import ArrowDownwardIcon from "@material-ui/icons/ArrowDownward";
import CallSplitIcon from "@material-ui/icons/CallSplit";

import { i18n } from "../../translate/i18n";
import { passoPadrao } from "./ura";

const useStyles = makeStyles(theme => ({
  cartao: {
    padding: theme.spacing(2),
    marginBottom: theme.spacing(2),
    borderLeft: `4px solid ${theme.palette.primary.main}`
  },
  cabecalho: {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1),
    marginBottom: theme.spacing(1),
    flexWrap: "wrap"
  },
  numero: {
    width: 28,
    height: 28,
    borderRadius: "50%",
    backgroundColor: theme.palette.primary.main,
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 13,
    fontWeight: 600,
    flexShrink: 0
  },
  espacador: { flexGrow: 1 },
  opcao: {
    display: "flex",
    alignItems: "flex-end",
    gap: theme.spacing(1),
    marginBottom: theme.spacing(1)
  },
  dica: {
    display: "block",
    marginTop: theme.spacing(0.5),
    color: theme.palette.text.secondary
  },
  secao: {
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(1),
    fontWeight: 600
  }
}));

/** Rótulo legível de um passo, usado nas listas "ir para". */
export const rotuloDoPasso = (p, indice) => {
  const n = indice + 1;
  const titulo = i18n.t(`voiceIvr.tipos.${p.tipo}`, p.tipo);
  const resumo = String(p.prompt || "").trim().slice(0, 40);
  return resumo ? `${n}. ${titulo} — ${resumo}…` : `${n}. ${titulo}`;
};

const PassoCard = ({
  passo,
  indice,
  total,
  passos,
  filas,
  usuarios,
  onChange,
  onRemove,
  onMover,
  onCriarDestinos
}) => {
  const classes = useStyles();

  const set = (campo, valor) => onChange({ ...passo, [campo]: valor });

  /**
   * Lista de destinos possíveis. Sempre inclui "seguir a ordem da lista"
   * como primeira escolha, porque é o comportamento padrão e o mais comum —
   * obrigar a escolher um passo específico deixaria a montagem cansativa.
   */
  const destinos = (
    <>
      <MenuItem value="">
        <em>{i18n.t("voiceIvr.seguirOrdem", "Seguir para o próximo passo")}</em>
      </MenuItem>
      {passos.map((p, i) => (
        <MenuItem key={p.id} value={p.id} disabled={p.id === passo.id}>
          {rotuloDoPasso(p, i)}
        </MenuItem>
      ))}
    </>
  );

  const campoFala = (label, ajuda) => (
    <TextField
      label={label}
      value={passo.prompt || ""}
      onChange={e => set("prompt", e.target.value)}
      variant="outlined"
      margin="dense"
      fullWidth
      multiline
      rows={2}
      helperText={ajuda}
    />
  );

  // Alguma opção com tecla preenchida mas sem destino escolhido?
  const faltamDestinos =
    passo.tipo === "voice_menu" &&
    (passo.opcoes || []).some(o => String(o.key || "").trim() && !o.irPara);

  const atualizarOpcao = (i, campo, valor) => {
    const opcoes = [...(passo.opcoes || [])];
    opcoes[i] = { ...opcoes[i], [campo]: valor };
    set("opcoes", opcoes);
  };

  const removerOpcao = i => {
    const opcoes = [...(passo.opcoes || [])];
    opcoes.splice(i, 1);
    set("opcoes", opcoes);
  };

  const adicionarOpcao = () => {
    const opcoes = [...(passo.opcoes || [])];
    // Sugere a próxima tecla livre pra não cair em tecla repetida.
    const usadas = new Set(opcoes.map(o => String(o.key || "")));
    const livre = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].find(
      k => !usadas.has(k)
    );
    opcoes.push({ key: livre || "", label: "", irPara: "" });
    set("opcoes", opcoes);
  };

  const seletorDestino = (label, valor, campo) => (
    <FormControl variant="outlined" margin="dense" fullWidth>
      <InputLabel>{label}</InputLabel>
      <Select value={valor || ""} onChange={e => set(campo, e.target.value)} label={label}>
        {destinos}
      </Select>
    </FormControl>
  );

  const corpo = () => {
    switch (passo.tipo) {
      case "message":
        return campoFala(
          i18n.t("voiceIvr.campos.falar", "O que a URA vai falar"),
          i18n.t(
            "voiceIvr.campos.falarAjuda",
            "Este texto é lido em voz alta para quem ligou."
          )
        );

      case "voice_menu":
        return (
          <>
            {campoFala(
              i18n.t("voiceIvr.campos.menuFala", "Texto do menu"),
              i18n.t(
                "voiceIvr.campos.menuFalaAjuda",
                "Diga as opções em voz alta. Ex.: para Vendas, digite 1."
              )
            )}

            <Typography variant="subtitle2" className={classes.secao}>
              {i18n.t("voiceIvr.campos.opcoes", "Opções")}
            </Typography>

            {(passo.opcoes || []).map((o, i) => (
              <div key={i} className={classes.opcao}>
                <TextField
                  label={i18n.t("voiceIvr.campos.tecla", "Tecla")}
                  value={o.key || ""}
                  onChange={e => atualizarOpcao(i, "key", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  style={{ width: 90 }}
                  inputProps={{ maxLength: 2 }}
                />
                <TextField
                  label={i18n.t("voiceIvr.campos.rotulo", "Nome da opção")}
                  value={o.label || ""}
                  onChange={e => atualizarOpcao(i, "label", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  style={{ width: 190 }}
                />
                <FormControl variant="outlined" margin="dense" style={{ flexGrow: 1, minWidth: 200 }}>
                  <InputLabel>{i18n.t("voiceIvr.campos.irPara", "Ir para")}</InputLabel>
                  <Select
                    value={o.irPara || ""}
                    onChange={e => atualizarOpcao(i, "irPara", e.target.value)}
                    label={i18n.t("voiceIvr.campos.irPara", "Ir para")}
                  >
                    {destinos}
                  </Select>
                </FormControl>
                <Tooltip title={i18n.t("voiceIvr.removerOpcao", "Remover opção")}>
                  <IconButton size="small" onClick={() => removerOpcao(i)}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              </div>
            ))}

            <Button size="small" startIcon={<AddIcon />} onClick={adicionarOpcao}>
              {i18n.t("voiceIvr.adicionarOpcao", "Adicionar opção")}
            </Button>

            {/* Atalho para sair do beco: cria o passo de destino de cada
                opção que ainda não tem para onde ir e já faz o vínculo. */}
            {faltamDestinos && (
              <Button
                size="small"
                color="primary"
                startIcon={<CallSplitIcon />}
                onClick={onCriarDestinos}
              >
                {i18n.t("voiceIvr.criarDestinos", "Criar transferência para cada opção")}
              </Button>
            )}

            <Typography variant="caption" className={classes.dica}>
              {i18n.t(
                "voiceIvr.campos.teclaDica",
                "Use teclas de um dígito (1 a 9). Assim a URA reconhece o tom na hora, sem esperar. Quem ligou também pode falar o nome da opção."
              )}
            </Typography>

            <Divider style={{ margin: "16px 0 8px" }} />

            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={i18n.t("voiceIvr.campos.tempo", "Tempo de espera (s)")}
                  value={passo.timeout ?? 8}
                  onChange={e => set("timeout", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  type="number"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                {seletorDestino(
                  i18n.t("voiceIvr.campos.seNaoResponder", "Se não responder"),
                  passo.seNaoResponder,
                  "seNaoResponder"
                )}
              </Grid>
              <Grid item xs={12} sm={4}>
                {seletorDestino(
                  i18n.t("voiceIvr.campos.seNaoEntender", "Se não entender"),
                  passo.seNaoEntender,
                  "seNaoEntender"
                )}
              </Grid>
            </Grid>
          </>
        );

      case "dtmf_capture":
        return (
          <>
            {campoFala(
              i18n.t("voiceIvr.campos.pedirDigitos", "O que pedir"),
              i18n.t(
                "voiceIvr.campos.pedirDigitosAjuda",
                "Ex.: digite o número do seu CPF e finalize com a tecla jogo da velha."
              )
            )}
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={i18n.t("voiceIvr.campos.maxDigitos", "Máximo de dígitos")}
                  value={passo.maxDigits ?? 4}
                  onChange={e => set("maxDigits", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  type="number"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={i18n.t("voiceIvr.campos.tempo", "Tempo de espera (s)")}
                  value={passo.timeout ?? 6}
                  onChange={e => set("timeout", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  type="number"
                  fullWidth
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={i18n.t("voiceIvr.campos.guardarEm", "Guardar como")}
                  value={passo.saveAs || ""}
                  onChange={e => set("saveAs", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  fullWidth
                  helperText={i18n.t("voiceIvr.campos.guardarEmAjuda", "Use {{nome}} nos textos seguintes")}
                />
              </Grid>
            </Grid>
          </>
        );

      case "record_audio":
        return (
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                label={i18n.t("voiceIvr.campos.segundos", "Duração máxima (s)")}
                value={passo.seconds ?? 30}
                onChange={e => set("seconds", e.target.value)}
                variant="outlined"
                margin="dense"
                type="number"
                fullWidth
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label={i18n.t("voiceIvr.campos.guardarEm", "Guardar como")}
                value={passo.saveAs || ""}
                onChange={e => set("saveAs", e.target.value)}
                variant="outlined"
                margin="dense"
                fullWidth
              />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="caption" className={classes.dica}>
                {i18n.t(
                  "voiceIvr.campos.gravarAjuda",
                  "Grave um aviso antes deste passo, com um passo de fala, para a pessoa saber que pode começar."
                )}
              </Typography>
            </Grid>
          </Grid>
        );

      case "transfer":
        return (
          <>
            {campoFala(
              i18n.t("voiceIvr.campos.avisoTransferencia", "Aviso antes de transferir"),
              i18n.t(
                "voiceIvr.campos.avisoTransferenciaAjuda",
                "Opcional. Ex.: aguarde, vou transferir você."
              )
            )}
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl variant="outlined" margin="dense" fullWidth>
                  <InputLabel>{i18n.t("voiceIvr.campos.fila", "Fila")}</InputLabel>
                  <Select
                    value={passo.queueId || ""}
                    onChange={e => set("queueId", e.target.value)}
                    label={i18n.t("voiceIvr.campos.fila", "Fila")}
                  >
                    <MenuItem value="">
                      <em>{i18n.t("voiceIvr.nenhuma", "Nenhuma")}</em>
                    </MenuItem>
                    {filas.map(f => (
                      <MenuItem key={f.id} value={String(f.id)}>
                        {f.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12} sm={6}>
                <FormControl variant="outlined" margin="dense" fullWidth>
                  <InputLabel>{i18n.t("voiceIvr.campos.atendente", "Atendente")}</InputLabel>
                  <Select
                    value={passo.userId || ""}
                    onChange={e => set("userId", e.target.value)}
                    label={i18n.t("voiceIvr.campos.atendente", "Atendente")}
                  >
                    <MenuItem value="">
                      <em>{i18n.t("voiceIvr.qualquer", "Qualquer um da fila")}</em>
                    </MenuItem>
                    {usuarios.map(u => (
                      <MenuItem key={u.id} value={String(u.id)}>
                        {u.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
              <Grid item xs={12}>
                <Typography variant="caption" className={classes.dica}>
                  {i18n.t(
                    "voiceIvr.campos.transferirAjuda",
                    "A URA termina aqui: a ligação passa para o atendimento humano."
                  )}
                </Typography>
              </Grid>
            </Grid>
          </>
        );

      case "end":
      default:
        return campoFala(
          i18n.t("voiceIvr.campos.despedida", "Mensagem de despedida"),
          i18n.t("voiceIvr.campos.despedidaAjuda", "A ligação é encerrada depois desta fala.")
        );
    }
  };

  return (
    <Paper className={classes.cartao} variant="outlined">
      <div className={classes.cabecalho}>
        <div className={classes.numero}>{indice + 1}</div>

        <FormControl variant="outlined" margin="dense" style={{ minWidth: 210 }}>
          <InputLabel>{i18n.t("voiceIvr.campos.tipo", "Tipo do passo")}</InputLabel>
          <Select
            value={passo.tipo}
            label={i18n.t("voiceIvr.campos.tipo", "Tipo do passo")}
            onChange={e => {
              // Troca o tipo mantendo o id: assim as opções de menu que já
              // apontam pra este passo continuam válidas.
              const novo = passoPadrao(e.target.value);
              onChange({ ...novo, id: passo.id, prompt: passo.prompt || novo.prompt });
            }}
          >
            <MenuItem value="message">{i18n.t("voiceIvr.tipos.message", "Falar mensagem")}</MenuItem>
            <MenuItem value="voice_menu">{i18n.t("voiceIvr.tipos.voice_menu", "Menu de opções")}</MenuItem>
            <MenuItem value="dtmf_capture">{i18n.t("voiceIvr.tipos.dtmf_capture", "Pedir dígitos")}</MenuItem>
            <MenuItem value="record_audio">{i18n.t("voiceIvr.tipos.record_audio", "Gravar recado")}</MenuItem>
            <MenuItem value="transfer">{i18n.t("voiceIvr.tipos.transfer", "Transferir para atendimento")}</MenuItem>
            <MenuItem value="end">{i18n.t("voiceIvr.tipos.end", "Encerrar ligação")}</MenuItem>
          </Select>
        </FormControl>

        <div className={classes.espacador} />

        <Tooltip title={i18n.t("voiceIvr.subir", "Mover para cima")}>
          <span>
            <IconButton size="small" disabled={indice === 0} onClick={() => onMover(-1)}>
              <ArrowUpwardIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={i18n.t("voiceIvr.descer", "Mover para baixo")}>
          <span>
            <IconButton size="small" disabled={indice === total - 1} onClick={() => onMover(1)}>
              <ArrowDownwardIcon fontSize="small" />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title={i18n.t("voiceIvr.removerPasso", "Remover passo")}>
          <IconButton size="small" onClick={onRemove}>
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </div>

      {corpo()}
    </Paper>
  );
};

export default PassoCard;
