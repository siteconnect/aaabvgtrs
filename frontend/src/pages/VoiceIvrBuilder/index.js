import React, { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";

import { makeStyles } from "@material-ui/core/styles";
import Paper from "@material-ui/core/Paper";
import Button from "@material-ui/core/Button";
import Table from "@material-ui/core/Table";
import TableBody from "@material-ui/core/TableBody";
import TableCell from "@material-ui/core/TableCell";
import TableHead from "@material-ui/core/TableHead";
import TableRow from "@material-ui/core/TableRow";
import IconButton from "@material-ui/core/IconButton";
import TextField from "@material-ui/core/TextField";
import Typography from "@material-ui/core/Typography";
import Tooltip from "@material-ui/core/Tooltip";
import Chip from "@material-ui/core/Chip";
import Switch from "@material-ui/core/Switch";
import FormControlLabel from "@material-ui/core/FormControlLabel";
import CircularProgress from "@material-ui/core/CircularProgress";
import Grid from "@material-ui/core/Grid";
import Divider from "@material-ui/core/Divider";
import Menu from "@material-ui/core/Menu";
import Accordion from "@material-ui/core/Accordion";
import AccordionSummary from "@material-ui/core/AccordionSummary";
import AccordionDetails from "@material-ui/core/AccordionDetails";
import InputAdornment from "@material-ui/core/InputAdornment";
import FormControl from "@material-ui/core/FormControl";
import InputLabel from "@material-ui/core/InputLabel";
import Select from "@material-ui/core/Select";
import MenuItem from "@material-ui/core/MenuItem";

import AddIcon from "@material-ui/icons/Add";
import EditIcon from "@material-ui/icons/Edit";
import DeleteOutlineIcon from "@material-ui/icons/DeleteOutline";
import ArrowBackIcon from "@material-ui/icons/ArrowBack";
import SaveIcon from "@material-ui/icons/Save";
import DialpadIcon from "@material-ui/icons/Dialpad";
import ExpandMoreIcon from "@material-ui/icons/ExpandMore";
import RecordVoiceOverIcon from "@material-ui/icons/RecordVoiceOver";
import VisibilityIcon from "@material-ui/icons/Visibility";
import VisibilityOffIcon from "@material-ui/icons/VisibilityOff";
import RefreshIcon from "@material-ui/icons/Refresh";

import MainContainer from "../../components/MainContainer";
import MainHeader from "../../components/MainHeader";
import MainHeaderButtonsWrapper from "../../components/MainHeaderButtonsWrapper";
import Title from "../../components/Title";
import ConfirmationModal from "../../components/ConfirmationModal";
import TableRowSkeleton from "../../components/TableRowSkeleton";

import api from "../../services/api";
import toastError from "../../errors/toastError";
import { i18n } from "../../translate/i18n";

import PassoCard, { rotuloDoPasso } from "./PassoCard";
import {
  passoPadrao,
  validar,
  montarGrafo,
  lerGrafo,
  modeloInicial
} from "./ura";

const useStyles = makeStyles(theme => ({
  painel: {
    flex: 1,
    padding: theme.spacing(2),
    overflowY: "scroll",
    ...theme.scrollbarStyles
  },
  vazio: {
    padding: theme.spacing(6),
    textAlign: "center",
    color: theme.palette.text.secondary
  },
  barraEditor: {
    display: "flex",
    alignItems: "center",
    gap: theme.spacing(1),
    flexWrap: "wrap",
    marginBottom: theme.spacing(2)
  },
  resumo: {
    padding: theme.spacing(1.5),
    marginBottom: theme.spacing(2),
    backgroundColor:
      theme.mode === "light" ? "rgba(120,120,120,0.08)" : "rgba(120,120,120,0.2)"
  },
  aviso: {
    padding: theme.spacing(1.5),
    marginBottom: theme.spacing(2),
    borderLeft: `4px solid ${theme.palette.error.main}`
  }
}));

/** Mensagem legível pra cada código devolvido pela validação. */
const textoDoErro = codigo => {
  const [a, b] = String(codigo).split(":");
  const chave = b || a;
  const passo = b ? a : null;
  const msg = i18n.t(
    `voiceIvr.erros.${chave}`,
    {
      nomeObrigatorio: "Dê um nome para a URA.",
      semPassos: "Adicione pelo menos um passo.",
      falaVazia: "Escreva o que a URA vai falar.",
      semOpcoes: "O menu precisa de pelo menos uma opção.",
      teclaRepetida: "Há duas opções com a mesma tecla.",
      semDestino: "Escolha uma fila ou um atendente para a transferência."
    }[chave] || chave
  );
  return passo
    ? `${i18n.t("voiceIvr.passo", "Passo")} ${passo}: ${msg}`
    : msg;
};

const VoiceIvrBuilder = () => {
  const classes = useStyles();

  const [carregando, setCarregando] = useState(true);
  const [fluxos, setFluxos] = useState([]);
  const [filas, setFilas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  // Quando `editor` é null estamos na lista; caso contrário, no editor.
  const [editor, setEditor] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [erros, setErros] = useState([]);
  const [confirmar, setConfirmar] = useState(null);
  const [menuNovo, setMenuNovo] = useState(null);
  const [mostrarChave, setMostrarChave] = useState(false);
  // Catálogo vindo do provedor. Fica fora do `editor` de propósito: é dado
  // de consulta, não faz parte da URA que será salva.
  const [catalogo, setCatalogo] = useState({ vozes: [], modelos: [] });
  const [buscandoVozes, setBuscandoVozes] = useState(false);
  const [erroVozes, setErroVozes] = useState("");

  const carregarLista = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/voice-ivr");
      setFluxos(Array.isArray(data) ? data : []);
    } catch (err) {
      toastError(err);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarLista();
  }, [carregarLista]);

  // Filas e atendentes alimentam o passo de transferência. Falham em
  // silêncio de propósito: sem eles a tela ainda serve pra montar o resto.
  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/queue");
        setFilas(Array.isArray(data) ? data : []);
      } catch (err) {
        setFilas([]);
      }
      try {
        const { data } = await api.get("/users/list");
        setUsuarios(Array.isArray(data) ? data : []);
      } catch (err) {
        setUsuarios([]);
      }
    })();
  }, []);

  const abrirNova = usarModelo => {
    setMenuNovo(null);
    setErros([]);
    setEditor({
      id: null,
      nome: "",
      ativo: true,
      // Sem "voz padrão do servidor": toda URA agora escolhe um provedor.
      voz: { provider: "elevenlabs", voiceId: "", model: "" },
      passos: usarModelo ? modeloInicial() : [passoPadrao("message")]
    });
  };

  const abrirExistente = async fluxo => {
    setErros([]);
    const lido = lerGrafo(fluxo.graph);
    if (!lido) {
      // O construtor de fluxos deixou de ser caminho para URA — não faz
      // sentido mandar o usuário para uma tela que ele não vai mais usar.
      // Uma URA ilegível aqui é caso de refazer, e a mensagem diz isso.
      toast.warn(
        i18n.t(
          "voiceIvr.naoEditavel",
          "Esta URA foi criada num formato antigo e não pode ser aberta neste editor. Crie uma nova URA com os passos desejados."
        )
      );
      return;
    }
    setEditor({
      id: fluxo.id,
      nome: fluxo.name || "",
      ativo: fluxo.enabled !== false,
      voz: lido.voz || { provider: "elevenlabs", voiceId: "", model: "" },
      passos: lido.passos.length ? lido.passos : [passoPadrao("message")]
    });
  };

  // Voz da URA. `voz` fica null quando o usuário usa a voz padrão do
  // servidor — é assim que o grafo sai sem o bloco `voice`.
  const alterarVoz = (campo, valor) => {
    const atual = editor.voz || {};
    if (campo === "provider") {
      // ID de voz e modelo de um provedor não valem no outro — zera os dois
      // e descarta o catálogo antigo pra não misturar as listas.
      setCatalogo({ vozes: [], modelos: [] });
      setErroVozes("");
      setEditor({
        ...editor,
        voz: { provider: valor, voiceId: "", model: "", apiKey: atual.apiKey || "" }
      });
      return;
    }
    setEditor({ ...editor, voz: { ...atual, [campo]: valor } });
  };

  /** Busca vozes e modelos no provedor usando a chave informada. */
  const sincronizarVozes = async () => {
    const voz = editor.voz || {};
    const chave = String(voz.apiKey || "").trim();
    if (!chave) {
      setErroVozes(i18n.t("voiceIvr.voz.informeChave", "Informe a chave da API primeiro."));
      return;
    }
    setBuscandoVozes(true);
    setErroVozes("");
    try {
      const { data } = await api.post("/voice-ivr/vozes", {
        provider: voz.provider,
        apiKey: chave
      });
      setCatalogo({
        vozes: Array.isArray(data?.vozes) ? data.vozes : [],
        modelos: Array.isArray(data?.modelos) ? data.modelos : []
      });
      if (!data?.vozes?.length) {
        setErroVozes(i18n.t("voiceIvr.voz.nenhumaVoz", "Nenhuma voz encontrada nesta conta."));
      }
    } catch (err) {
      setErroVozes(
        err?.response?.data?.error ||
          i18n.t("voiceIvr.voz.falhaBusca", "Não foi possível consultar o provedor.")
      );
      setCatalogo({ vozes: [], modelos: [] });
    } finally {
      setBuscandoVozes(false);
    }
  };

  /**
   * Cria um passo de transferência para cada opção do menu que ainda não tem
   * destino, e já aponta a opção para ele.
   *
   * Sem isso o usuário cai num beco: abre "Ir para" e só encontra o próprio
   * menu (desabilitado) e os passos que vieram antes. Ele precisa adivinhar
   * que tem de criar os passos primeiro, lá embaixo, e só então voltar aqui
   * para ligar um no outro.
   */
  const criarDestinosDoMenu = indicePasso => {
    const passo = editor.passos[indicePasso];
    if (!passo || passo.tipo !== "voice_menu") return;

    const criados = [];
    const opcoes = (passo.opcoes || []).map(o => {
      const temTecla = String(o.key || "").trim();
      if (!temTecla || o.irPara) return o;
      const destino = passoPadrao("transfer");
      destino.prompt = o.label
        ? i18n.t("voiceIvr.transferindoPara", "Aguarde, vou transferir você.")
        : "";
      criados.push(destino);
      return { ...o, irPara: destino.id };
    });

    if (!criados.length) return;

    const passos = [...editor.passos];
    passos[indicePasso] = { ...passo, opcoes };
    // Logo depois do menu: assim a leitura de cima pra baixo continua fazendo
    // sentido (menu, e em seguida para onde cada opção leva).
    passos.splice(indicePasso + 1, 0, ...criados);
    setEditor({ ...editor, passos });
    toast.info(
      i18n.t("voiceIvr.destinosCriados", "Transferências criadas. Escolha a fila de cada uma.")
    );
  };

  const alterarPasso = (i, novo) => {
    const passos = [...editor.passos];
    passos[i] = novo;
    setEditor({ ...editor, passos });
  };

  const removerPasso = i => {
    const alvo = editor.passos[i];
    const passos = editor.passos.filter((_, j) => j !== i);
    // Limpa referências ao passo apagado; sem isso o grafo apontaria pra um
    // nó inexistente e a URA travaria na ligação.
    const limpo = passos.map(p =>
      p.tipo !== "voice_menu"
        ? p
        : {
            ...p,
            opcoes: (p.opcoes || []).map(o =>
              o.irPara === alvo.id ? { ...o, irPara: "" } : o
            ),
            seNaoResponder: p.seNaoResponder === alvo.id ? "" : p.seNaoResponder,
            seNaoEntender: p.seNaoEntender === alvo.id ? "" : p.seNaoEntender
          }
    );
    setEditor({ ...editor, passos: limpo });
  };

  const moverPasso = (i, delta) => {
    const j = i + delta;
    if (j < 0 || j >= editor.passos.length) return;
    const passos = [...editor.passos];
    [passos[i], passos[j]] = [passos[j], passos[i]];
    setEditor({ ...editor, passos });
  };

  const adicionarPasso = () =>
    setEditor({ ...editor, passos: [...editor.passos, passoPadrao("message")] });

  const salvar = async () => {
    const problemas = validar(editor.nome, editor.passos);
    setErros(problemas);
    if (problemas.length) return;

    setSalvando(true);
    try {
      const corpo = {
        name: editor.nome.trim(),
        enabled: editor.ativo,
        graph: JSON.stringify(montarGrafo(editor.passos, editor.voz))
      };
      if (editor.id) {
        await api.put(`/voice-ivr/${editor.id}`, corpo);
      } else {
        await api.post("/voice-ivr", corpo);
      }
      toast.success(i18n.t("voiceIvr.salva", "URA salva."));
      setEditor(null);
      carregarLista();
    } catch (err) {
      toastError(err);
    } finally {
      setSalvando(false);
    }
  };

  const excluir = async () => {
    const alvo = confirmar;
    setConfirmar(null);
    if (!alvo) return;
    try {
      await api.delete(`/voice-ivr/${alvo.id}`);
      toast.success(i18n.t("voiceIvr.excluida", "URA excluída."));
      carregarLista();
    } catch (err) {
      toastError(err);
    }
  };

  // ---- Lista -----------------------------------------------------------

  if (!editor) {
    return (
      <MainContainer>
        <ConfirmationModal
          title={i18n.t("voiceIvr.confirmarExclusao", "Excluir esta URA?")}
          open={!!confirmar}
          onClose={() => setConfirmar(null)}
          onConfirm={excluir}
        >
          {i18n.t(
            "voiceIvr.confirmarExclusaoTexto",
            "As conexões que usam esta URA voltam a tocar direto para o atendente."
          )}
        </ConfirmationModal>

        <MainHeader>
          <Title>{i18n.t("voiceIvr.titulo", "Construtor de URA")}</Title>
          <MainHeaderButtonsWrapper>
            <Button
              variant="contained"
              color="primary"
              startIcon={<AddIcon />}
              onClick={e => setMenuNovo(e.currentTarget)}
            >
              {i18n.t("voiceIvr.nova", "Nova URA")}
            </Button>
            <Menu
              anchorEl={menuNovo}
              open={!!menuNovo}
              onClose={() => setMenuNovo(null)}
            >
              <MenuItem onClick={() => abrirNova(true)}>
                {i18n.t("voiceIvr.novaModelo", "Começar com um modelo pronto")}
              </MenuItem>
              <MenuItem onClick={() => abrirNova(false)}>
                {i18n.t("voiceIvr.novaVazia", "Começar do zero")}
              </MenuItem>
            </Menu>
          </MainHeaderButtonsWrapper>
        </MainHeader>

        <Paper className={classes.painel} variant="outlined">
          <Typography variant="body2" color="textSecondary" style={{ marginBottom: 16 }}>
            {i18n.t(
              "voiceIvr.explicacao",
              "Monte o atendimento automático das ligações. Depois de salvar, vá em Conexões e escolha esta URA no campo de atendimento por voz."
            )}
          </Typography>

          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{i18n.t("voiceIvr.colunas.nome", "Nome")}</TableCell>
                <TableCell align="center">
                  {i18n.t("voiceIvr.colunas.situacao", "Situação")}
                </TableCell>
                <TableCell align="center">
                  {i18n.t("voiceIvr.colunas.acoes", "Ações")}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {carregando && <TableRowSkeleton columns={3} />}

              {!carregando && !fluxos.length && (
                <TableRow>
                  <TableCell colSpan={3}>
                    <div className={classes.vazio}>
                      <DialpadIcon style={{ fontSize: 48, opacity: 0.4 }} />
                      <Typography variant="body1" style={{ marginTop: 8 }}>
                        {i18n.t("voiceIvr.semUras", "Nenhuma URA criada ainda.")}
                      </Typography>
                      <Typography variant="body2">
                        {i18n.t(
                          "voiceIvr.semUrasDica",
                          "Crie uma para que as ligações recebidas sejam atendidas automaticamente."
                        )}
                      </Typography>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!carregando &&
                fluxos.map(f => (
                  <TableRow key={f.id} hover>
                    <TableCell>{f.name}</TableCell>
                    <TableCell align="center">
                      <Chip
                        size="small"
                        label={
                          f.enabled !== false
                            ? i18n.t("voiceIvr.ativa", "Ativa")
                            : i18n.t("voiceIvr.inativa", "Inativa")
                        }
                        color={f.enabled !== false ? "primary" : "default"}
                      />
                    </TableCell>
                    <TableCell align="center">
                      <Tooltip title={i18n.t("voiceIvr.editar", "Editar")}>
                        <IconButton size="small" onClick={() => abrirExistente(f)}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title={i18n.t("voiceIvr.excluir", "Excluir")}>
                        <IconButton size="small" onClick={() => setConfirmar(f)}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </Paper>
      </MainContainer>
    );
  }

  // Voz sempre como objeto, pra tela não precisar checar null em cada campo.
  const vozAtual = editor.voz || {
    provider: "elevenlabs",
    voiceId: "",
    model: "",
    apiKey: ""
  };
  const vozEscolhida = catalogo.vozes.find(v => v.id === vozAtual.voiceId) || null;
  const nomeDaVoz = vozEscolhida ? vozEscolhida.nome : vozAtual.voiceId;

  // ---- Editor ----------------------------------------------------------

  return (
    <MainContainer>
      <MainHeader>
        <Title>
          {editor.id
            ? i18n.t("voiceIvr.editando", "Editando URA")
            : i18n.t("voiceIvr.nova", "Nova URA")}
        </Title>
        <MainHeaderButtonsWrapper>
          <Button startIcon={<ArrowBackIcon />} onClick={() => setEditor(null)}>
            {i18n.t("voiceIvr.voltar", "Voltar")}
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={salvando ? <CircularProgress size={16} /> : <SaveIcon />}
            disabled={salvando}
            onClick={salvar}
          >
            {i18n.t("voiceIvr.salvar", "Salvar")}
          </Button>
        </MainHeaderButtonsWrapper>
      </MainHeader>

      <Paper className={classes.painel} variant="outlined">
        <Grid container spacing={2} className={classes.barraEditor}>
          <Grid item xs={12} sm={7}>
            <TextField
              label={i18n.t("voiceIvr.campos.nome", "Nome da URA")}
              value={editor.nome}
              onChange={e => setEditor({ ...editor, nome: e.target.value })}
              variant="outlined"
              margin="dense"
              fullWidth
            />
          </Grid>
          <Grid item xs={12} sm={5}>
            <FormControlLabel
              control={
                <Switch
                  checked={editor.ativo}
                  onChange={e => setEditor({ ...editor, ativo: e.target.checked })}
                  color="primary"
                />
              }
              label={i18n.t("voiceIvr.campos.ativa", "URA ativa")}
            />
          </Grid>
        </Grid>

        {!!erros.length && (
          <Paper className={classes.aviso} variant="outlined">
            <Typography variant="subtitle2" color="error">
              {i18n.t("voiceIvr.corrijaAntes", "Corrija antes de salvar:")}
            </Typography>
            {erros.map(e => (
              <Typography key={e} variant="body2">
                • {textoDoErro(e)}
              </Typography>
            ))}
          </Paper>
        )}

        <Paper className={classes.resumo} variant="outlined">
          <Typography variant="caption">
            {i18n.t(
              "voiceIvr.comoFunciona",
              "Os passos são executados de cima para baixo. Só o menu desvia: cada opção leva ao passo que você escolher."
            )}
          </Typography>
        </Paper>

        {/* Voz da URA. "Voz padrão do servidor" e Piper saíram: os dois
            dependiam de configuração no servidor e não davam escolha de voz
            na tela. Ficaram só os provedores em que a chave da conta permite
            listar as vozes de verdade. */}
        <Accordion variant="outlined" defaultExpanded style={{ marginBottom: 16 }}>
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <RecordVoiceOverIcon fontSize="small" style={{ marginRight: 8 }} />
            <Typography variant="subtitle2">
              {i18n.t("voiceIvr.voz.titulo", "Voz da URA")}
            </Typography>
            <Typography variant="caption" style={{ marginLeft: 12, opacity: 0.7 }}>
              {vozAtual.voiceId
                ? `${i18n.t(`voiceIvr.voz.provedores.${vozAtual.provider}`, vozAtual.provider)} · ${nomeDaVoz}`
                : i18n.t("voiceIvr.voz.semVozEscolhida", "Nenhuma voz escolhida")}
            </Typography>
          </AccordionSummary>

          <AccordionDetails>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}>
                <FormControl variant="outlined" margin="dense" fullWidth>
                  <InputLabel>
                    {i18n.t("voiceIvr.voz.provedor", "Provedor de voz")}
                  </InputLabel>
                  <Select
                    value={vozAtual.provider}
                    label={i18n.t("voiceIvr.voz.provedor", "Provedor de voz")}
                    onChange={e => alterarVoz("provider", e.target.value)}
                  >
                    <MenuItem value="elevenlabs">
                      {i18n.t("voiceIvr.voz.provedores.elevenlabs", "ElevenLabs")}
                    </MenuItem>
                    <MenuItem value="openai">
                      {i18n.t("voiceIvr.voz.provedores.openai", "OpenAI")}
                    </MenuItem>
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={5}>
                <TextField
                  label={i18n.t("voiceIvr.voz.chaveApi", "Chave da API")}
                  value={vozAtual.apiKey}
                  onChange={e => alterarVoz("apiKey", e.target.value)}
                  variant="outlined"
                  margin="dense"
                  fullWidth
                  type={mostrarChave ? "text" : "password"}
                  autoComplete="new-password"
                  onKeyDown={e => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      sincronizarVozes();
                    }
                  }}
                  InputProps={{
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          edge="end"
                          onClick={() => setMostrarChave(v => !v)}
                          aria-label={i18n.t("voiceIvr.voz.verChave", "Mostrar ou esconder a chave")}
                        >
                          {mostrarChave ? (
                            <VisibilityOffIcon fontSize="small" />
                          ) : (
                            <VisibilityIcon fontSize="small" />
                          )}
                        </IconButton>
                      </InputAdornment>
                    )
                  }}
                />
              </Grid>

              <Grid item xs={12} sm={3}>
                <Button
                  variant="outlined"
                  fullWidth
                  style={{ marginTop: 8 }}
                  disabled={buscandoVozes || !vozAtual.apiKey}
                  startIcon={
                    buscandoVozes ? <CircularProgress size={16} /> : <RefreshIcon />
                  }
                  onClick={sincronizarVozes}
                >
                  {i18n.t("voiceIvr.voz.buscarVozes", "Buscar vozes")}
                </Button>
              </Grid>

              {!!erroVozes && (
                <Grid item xs={12}>
                  <Typography variant="caption" color="error">
                    {erroVozes}
                  </Typography>
                </Grid>
              )}

              {/* Lista de vozes. Só aparece depois da busca — antes disso não
                  há o que escolher, e um seletor vazio só confunde. */}
              {catalogo.vozes.length > 0 && (
                <Grid item xs={12} sm={7}>
                  <FormControl variant="outlined" margin="dense" fullWidth>
                    <InputLabel>
                      {i18n.t("voiceIvr.voz.escolhaVoz", "Voz")}
                    </InputLabel>
                    <Select
                      value={vozAtual.voiceId}
                      label={i18n.t("voiceIvr.voz.escolhaVoz", "Voz")}
                      onChange={e => alterarVoz("voiceId", e.target.value)}
                    >
                      {catalogo.vozes.map(v => (
                        <MenuItem key={v.id} value={v.id}>
                          {v.nome}
                          {v.descricao ? (
                            <span style={{ opacity: 0.6, marginLeft: 8, fontSize: "0.8em" }}>
                              {v.descricao}
                            </span>
                          ) : null}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}

              {catalogo.modelos.length > 0 && (
                <Grid item xs={12} sm={5}>
                  <FormControl variant="outlined" margin="dense" fullWidth>
                    <InputLabel>
                      {i18n.t("voiceIvr.voz.modelo", "Modelo")}
                    </InputLabel>
                    <Select
                      value={vozAtual.model}
                      label={i18n.t("voiceIvr.voz.modelo", "Modelo")}
                      onChange={e => alterarVoz("model", e.target.value)}
                    >
                      <MenuItem value="">
                        <em>{i18n.t("voiceIvr.voz.modeloPadrao", "Padrão do provedor")}</em>
                      </MenuItem>
                      {catalogo.modelos.map(m => (
                        <MenuItem key={m.id} value={m.id}>{m.nome}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              )}

              {/* Prévia: ouvir antes de salvar evita descobrir que a voz não
                  serve só quando o cliente ligar. Só o ElevenLabs devolve
                  URL de amostra. */}
              {vozEscolhida && vozEscolhida.previa ? (
                <Grid item xs={12}>
                  <Typography variant="caption" style={{ display: "block", marginBottom: 4 }}>
                    {i18n.t("voiceIvr.voz.previa", "Prévia da voz")}
                  </Typography>
                  <audio controls src={vozEscolhida.previa} style={{ width: "100%", maxWidth: 380, height: 34 }}>
                    <track kind="captions" />
                  </audio>
                </Grid>
              ) : null}

              <Grid item xs={12}>
                <Typography variant="caption" color="textSecondary">
                  {catalogo.vozes.length === 0
                    ? i18n.t(
                        "voiceIvr.voz.comecar",
                        "Cole a chave da API e clique em Buscar vozes para carregar as vozes da sua conta."
                      )
                    : i18n.t(
                        "voiceIvr.voz.avisoChave",
                        "A chave fica guardada junto com esta URA, no servidor de voz. Use uma chave só para isso, com limite de uso, para poder revogar sem afetar o resto."
                      )}
                </Typography>
              </Grid>
            </Grid>
          </AccordionDetails>
        </Accordion>

        {editor.passos.map((p, i) => (
          <PassoCard
            key={p.id}
            passo={p}
            indice={i}
            total={editor.passos.length}
            passos={editor.passos}
            filas={filas}
            usuarios={usuarios}
            onChange={novo => alterarPasso(i, novo)}
            onRemove={() => removerPasso(i)}
            onMover={delta => moverPasso(i, delta)}
            onCriarDestinos={() => criarDestinosDoMenu(i)}
          />
        ))}

        <Divider style={{ margin: "8px 0 16px" }} />

        <Button variant="outlined" startIcon={<AddIcon />} onClick={adicionarPasso}>
          {i18n.t("voiceIvr.adicionarPasso", "Adicionar passo")}
        </Button>

        {editor.passos.length > 1 && (
          <Typography variant="caption" style={{ display: "block", marginTop: 16 }}>
            {i18n.t("voiceIvr.primeiroPasso", "Começa em")}:{" "}
            {rotuloDoPasso(editor.passos[0], 0)}
          </Typography>
        )}
      </Paper>
    </MainContainer>
  );
};

export default VoiceIvrBuilder;
