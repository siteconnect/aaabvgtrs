/**
 * Tradução entre a lista de passos que o usuário monta na tela e o
 * FlowGraph que o executor de voz do wacalls-chat sabe rodar.
 *
 * Toda a lógica de conversão vive aqui, separada da interface, porque é a
 * parte que precisa estar exatamente certa: um grafo malformado só falha na
 * hora da ligação, quando já é tarde pra descobrir.
 *
 * Contrato do executor (flowexec.go), confirmado no código do Go:
 *   - nós: { id, type, data }  — sem posição, é lista mesmo
 *   - arestas: { id, source, target, sourceHandle }
 *   - a saída padrão de um nó é a aresta SEM sourceHandle (ou "out")
 *   - num menu, a aresta escolhida é a que tem sourceHandle == tecla da opção
 *   - "__timeout" = ninguém respondeu; "__invalid" = respondeu mas não bateu
 *   - se essas duas não existirem, o executor cai na primeira aresta do nó
 */

/** Tipos de passo que a tela oferece, na ordem em que aparecem no menu. */
export const TIPOS_DE_PASSO = [
  "message",
  "voice_menu",
  "dtmf_capture",
  "record_audio",
  "transfer",
  "end"
];

/** Gera um id curto e estável pro passo. */
export const novoId = () =>
  `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Passo novo já com valores padrão sensatos pro tipo escolhido. */
export const passoPadrao = tipo => {
  const base = { id: novoId(), tipo };
  switch (tipo) {
    case "voice_menu":
      return {
        ...base,
        prompt: "",
        timeout: 8,
        opcoes: [
          { key: "1", label: "", irPara: "" },
          { key: "2", label: "", irPara: "" }
        ],
        seNaoResponder: "",
        seNaoEntender: ""
      };
    case "dtmf_capture":
      return { ...base, prompt: "", maxDigits: 4, timeout: 6, saveAs: "digitos" };
    case "record_audio":
      return { ...base, seconds: 30, saveAs: "recado" };
    case "transfer":
      return { ...base, prompt: "", queueId: "", userId: "" };
    case "end":
      return { ...base, prompt: "" };
    case "message":
    default:
      return { ...base, prompt: "" };
  }
};

/**
 * Problemas que impedem a URA de funcionar.
 *
 * Validamos antes de salvar em vez de deixar o Go recusar: o erro do
 * microserviço não diz QUAL passo está errado, e o usuário ficaria adivinhando.
 */
export const validar = (nome, passos) => {
  const erros = [];
  if (!String(nome || "").trim()) erros.push("nomeObrigatorio");
  if (!passos.length) erros.push("semPassos");

  passos.forEach((p, i) => {
    const n = i + 1;
    if (p.tipo === "message" || p.tipo === "end") {
      if (!String(p.prompt || "").trim()) erros.push(`${n}:falaVazia`);
    }
    if (p.tipo === "voice_menu") {
      if (!String(p.prompt || "").trim()) erros.push(`${n}:falaVazia`);
      const validas = (p.opcoes || []).filter(o => String(o.key || "").trim());
      if (!validas.length) erros.push(`${n}:semOpcoes`);
      const teclas = validas.map(o => String(o.key).trim());
      if (new Set(teclas).size !== teclas.length) erros.push(`${n}:teclaRepetida`);
    }
    if (p.tipo === "transfer") {
      if (!String(p.queueId || "").trim() && !String(p.userId || "").trim()) {
        erros.push(`${n}:semDestino`);
      }
    }
  });

  return erros;
};

/**
 * Monta o FlowGraph a partir da lista de passos.
 *
 * Regra de encadeamento: cada passo segue para o passo seguinte da lista.
 * Só o menu foge disso — cada opção aponta para onde o usuário escolheu.
 * Isso é o que torna a URA montável como lista em vez de canvas: o caminho
 * "normal" é a própria ordem visual.
 */
export const montarGrafo = (passos, voz) => {
  const nodes = [];
  const edges = [];
  const ids = passos.map(p => p.id);

  const ligar = (origem, destino, handle) => {
    if (!destino) return;
    edges.push({
      id: `e_${origem}_${handle || "out"}_${destino}`,
      source: origem,
      target: destino,
      ...(handle ? { sourceHandle: handle } : {})
    });
  };

  // Destino informado pelo usuário; vazio ou apagado = seguir a ordem da lista.
  const resolver = (irPara, indiceAtual) => {
    if (irPara && ids.includes(irPara)) return irPara;
    return passos[indiceAtual + 1] ? passos[indiceAtual + 1].id : "";
  };

  passos.forEach((p, i) => {
    const proximo = passos[i + 1] ? passos[i + 1].id : "";

    switch (p.tipo) {
      case "voice_menu": {
        const validas = (p.opcoes || []).filter(o => String(o.key || "").trim());

        nodes.push({
          id: p.id,
          type: "voice_menu",
          data: {
            prompt: p.prompt || "",
            options: validas.map(o => ({
              key: String(o.key).trim(),
              label: String(o.label || "").trim()
            })),
            timeout: Number(p.timeout) > 0 ? Number(p.timeout) : 8,
            // Teclas de 1 dígito habilitam o casamento instantâneo por DTMF:
            // assim que o tom é reconhecido o executor já segue, sem esperar
            // o tempo inteiro. Por isso a tela recomenda teclas de 1 dígito.
            voiceOnly: false
          }
        });

        validas.forEach(o => ligar(p.id, resolver(o.irPara, i), String(o.key).trim()));

        // Saídas de exceção. Só entram no grafo se o usuário escolheu um
        // destino — sem elas o executor usa o próprio fallback dele.
        if (p.seNaoResponder) ligar(p.id, p.seNaoResponder, "__timeout");
        if (p.seNaoEntender) ligar(p.id, p.seNaoEntender, "__invalid");
        break;
      }

      case "dtmf_capture":
        nodes.push({
          id: p.id,
          type: "dtmf_capture",
          data: {
            prompt: p.prompt || "",
            maxDigits: Number(p.maxDigits) > 0 ? Number(p.maxDigits) : 4,
            timeout: Number(p.timeout) > 0 ? Number(p.timeout) : 6,
            saveAs: String(p.saveAs || "digitos").trim() || "digitos"
          }
        });
        ligar(p.id, proximo);
        break;

      case "record_audio":
        nodes.push({
          id: p.id,
          type: "record_audio",
          data: {
            seconds: Number(p.seconds) > 0 ? Number(p.seconds) : 30,
            saveAs: String(p.saveAs || "recado").trim() || "recado"
          }
        });
        ligar(p.id, proximo);
        break;

      case "transfer":
        nodes.push({
          id: p.id,
          type: "transfer",
          data: {
            prompt: p.prompt || "",
            queueId: String(p.queueId || ""),
            userId: String(p.userId || "")
          }
        });
        // Transferência encerra o fluxo na prática: a ligação passa pro
        // atendente. Não encadeamos nada depois pra não tocar áudio por cima
        // da conversa.
        break;

      case "end":
        nodes.push({
          id: p.id,
          type: "end",
          data: { prompt: p.prompt || "", finalText: p.prompt || "" }
        });
        break;

      case "message":
      default:
        nodes.push({
          id: p.id,
          type: "message",
          data: { prompt: p.prompt || "" }
        });
        ligar(p.id, proximo);
        break;
    }
  });

  const grafo = {
    nodes,
    edges,
    startNodeId: nodes.length ? nodes[0].id : "",
    kind: "voice"
  };

  // Bloco de voz. Só entra no grafo quando o usuário escolheu um provedor;
  // sem ele o executor usa a voz padrão do servidor (WACALLS_TTS_VOICE), que
  // é o comportamento de quem não quer se preocupar com isso.
  const provedor = String((voz && voz.provider) || "").trim();
  if (provedor) {
    // A tela usa um campo único `apiKey`; o executor espera um nome por
    // provedor. A tradução acontece aqui, num lugar só.
    const chave = String((voz && voz.apiKey) || "").trim();
    grafo.voice = {
      provider: provedor,
      voiceId: String((voz && voz.voiceId) || "").trim(),
      ...(voz && voz.model ? { model: String(voz.model).trim() } : {}),
      ...(chave && provedor === "elevenlabs" ? { elevenlabsApiKey: chave } : {}),
      ...(chave && provedor === "openai" ? { openaiApiKey: chave } : {})
    };
  }

  return grafo;
};

/**
 * Caminho inverso: lê um FlowGraph salvo e devolve a lista de passos.
 *
 * Precisa existir pra tela conseguir reabrir uma URA já criada. Fluxos
 * montados fora daqui (ou no construtor visual) podem ter nós que a lista
 * não representa — nesse caso devolvemos `null` e a tela avisa, em vez de
 * mostrar um fluxo incompleto como se estivesse inteiro.
 */
/**
 * Converte o bloco `voice` do grafo para o formato da tela: chave única em
 * `apiKey`, seja ela do ElevenLabs ou do OpenAI.
 */
const normalizarVoz = voice => {
  if (!voice || !voice.provider) return null;
  return {
    provider: String(voice.provider),
    voiceId: String(voice.voiceId || ""),
    model: String(voice.model || ""),
    apiKey: String(voice.elevenlabsApiKey || voice.openaiApiKey || "")
  };
};

export const lerGrafo = texto => {
  let g;
  try {
    g = typeof texto === "string" ? JSON.parse(texto || "{}") : texto || {};
  } catch {
    return null;
  }

  const nodes = Array.isArray(g.nodes) ? g.nodes : [];
  if (!nodes.length) return { passos: [], voz: normalizarVoz(g.voice) };

  if (nodes.some(n => !TIPOS_DE_PASSO.includes(String(n.type)))) return null;

  const edges = Array.isArray(g.edges) ? g.edges : [];
  const saida = (id, handle) => {
    const alvo = String(handle || "");
    const e = edges.find(
      x => x.source === id && String(x.sourceHandle || "") === alvo
    );
    return e ? e.target : "";
  };

  // Reordena começando pelo nó inicial e seguindo as saídas padrão. O que
  // sobrar (alvos que só são alcançados por opção de menu) entra depois,
  // preservando a ordem original do arquivo.
  const porId = {};
  nodes.forEach(n => {
    porId[n.id] = n;
  });

  const ordem = [];
  const visto = new Set();
  let atual = g.startNodeId || nodes[0].id;
  while (atual && porId[atual] && !visto.has(atual)) {
    visto.add(atual);
    ordem.push(porId[atual]);
    atual = saida(atual, "");
  }
  nodes.forEach(n => {
    if (!visto.has(n.id)) ordem.push(n);
  });

  const passos = ordem.map(n => {
    const d = n.data || {};
    switch (n.type) {
      case "voice_menu":
        return {
          id: n.id,
          tipo: "voice_menu",
          prompt: d.prompt || "",
          timeout: Number(d.timeout) || 8,
          opcoes: (Array.isArray(d.options) ? d.options : []).map(o => ({
            key: String(o.key || ""),
            label: String(o.label || ""),
            irPara: saida(n.id, String(o.key || ""))
          })),
          seNaoResponder: saida(n.id, "__timeout"),
          seNaoEntender: saida(n.id, "__invalid")
        };
      case "dtmf_capture":
        return {
          id: n.id,
          tipo: "dtmf_capture",
          prompt: d.prompt || "",
          maxDigits: Number(d.maxDigits) || 4,
          timeout: Number(d.timeout) || 6,
          saveAs: d.saveAs || "digitos"
        };
      case "record_audio":
        return {
          id: n.id,
          tipo: "record_audio",
          seconds: Number(d.seconds) || 30,
          saveAs: d.saveAs || "recado"
        };
      case "transfer":
        return {
          id: n.id,
          tipo: "transfer",
          prompt: d.prompt || d.message || "",
          queueId: String(d.queueId || d.queue || ""),
          userId: String(d.userId || d.operatorId || "")
        };
      case "end":
        return { id: n.id, tipo: "end", prompt: d.prompt || d.finalText || "" };
      default:
        return { id: n.id, tipo: "message", prompt: d.prompt || "" };
    }
  });

  return { passos, voz: normalizarVoz(g.voice) };
};

/** Modelo pronto pra quem está criando a primeira URA. */
export const modeloInicial = () => {
  const boasVindas = passoPadrao("message");
  boasVindas.prompt =
    "Olá! Você ligou para a nossa empresa. Esta chamada pode ser gravada.";

  const menu = passoPadrao("voice_menu");
  menu.prompt =
    "Para falar com Vendas, digite 1. Para Suporte, digite 2. Para falar com um atendente, digite 9.";

  const vendas = passoPadrao("transfer");
  const suporte = passoPadrao("transfer");
  const atendente = passoPadrao("transfer");

  menu.opcoes = [
    { key: "1", label: "Vendas", irPara: vendas.id },
    { key: "2", label: "Suporte", irPara: suporte.id },
    { key: "9", label: "Atendente", irPara: atendente.id }
  ];
  menu.seNaoResponder = atendente.id;
  menu.seNaoEntender = atendente.id;

  return [boasVindas, menu, vendas, suporte, atendente];
};

export default {
  TIPOS_DE_PASSO,
  novoId,
  passoPadrao,
  validar,
  montarGrafo,
  lerGrafo,
  modeloInicial
};
