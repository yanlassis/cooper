// Dados FALSOS no formato do contrato (docs: GET /grupos, /grupos/{id}, POST dossie, POST /relatos, GET /metricas).
// Serve só para o front andar sem esperar o backend. Quando a API real responde, nada daqui é usado.

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(2811);
const pick = (a) => a[Math.floor(r() * a.length)];
const between = (a, b) => Math.round(a + r() * (b - a));
const digits = (n) => Array.from({ length: n }, () => between(0, 9)).join('');
const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[between(0, 15)]).join('');

const BANCOS = ['Nubank', 'Itaú', 'Bradesco', 'Santander', 'Caixa', 'Banco do Brasil', 'Inter', 'C6 Bank', 'Mercado Pago', 'PicPay'];
const MUNIC = ['São Paulo (SP)', 'Belo Horizonte (MG)', 'Recife (PE)', 'Curitiba (PR)', 'Fortaleza (CE)', 'Porto Alegre (RS)', 'Salvador (BA)', 'Goiânia (GO)', 'Manaus (AM)', 'Campinas (SP)', 'Uberlândia (MG)', 'João Pessoa (PB)'];
const RECEB = ['José Carlos da Silva', 'Jose C. Silva', 'Marcos A. Pereira', 'Luana Ferreira Souza', 'Paulo R. Lima', 'Tatiane Gomes'];

const cpf = () => { const d = digits(11); return r() < 0.5 ? d : `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`; };
const cnpj = () => { const d = digits(14); return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`; };
const aleat = () => `${hex(8)}-${hex(4)}-${hex(4)}-${hex(4)}-${hex(12)}`;
const email = () => `${pick(['joao', 'marcos', 'ana', 'lucas', 'bia'])}${between(10, 99)}@${pick(['mail.com', 'outlook.com'])}`;
const tel = () => `11 9${digits(4)}-${digits(4)}`;
const KEYMAKE = { cpf, cnpj, aleatoria: aleat, email, telefone: tel };

const fmtTel = (d, n) => {
  const a = d.slice(0, 2), b = d.slice(2);
  const h = b.length === 9 ? [b.slice(0, 5), b.slice(5)] : [b.slice(0, 4), b.slice(4)];
  return [d, `(${a}) ${h[0]}-${h[1]}`, `+55 ${a} ${h[0]}-${h[1]}`, `${a} ${h[0]} ${h[1]}`][n % 4];
};

const GANGS = [
  {
    id: 'G-A', rotulo: 'Falsa central do banco', n: 60, keys: ['cpf', 'cpf', 'aleatoria', 'email', 'cpf'],
    vmin: 800, vmax: 5000, periodo: ['2026-10-01', '2026-11-15'], hub: 'Telefone de retorno', conf: 'alta',
    centro: [200, 150],
    tracos: [['Telefone de contato', '(11) 3013-5590', 1.0], ['Nome completo do atendente', 'Ricardo Menezes', 0.5], ['Formato do protocolo', 'SEG-NNNNNN', 0.5], ['Frase típica', 'conta bloqueada em 30 minutos', 0.2]],
    motivo: 'mesmo telefone de contato', evid: 'ligue no (11) 3013-5590',
  },
  {
    id: 'G-B', rotulo: 'Falso parente no WhatsApp', n: 60, keys: ['cpf', 'telefone', 'cpf', 'aleatoria'],
    vmin: 300, vmax: 2000, periodo: ['2026-10-05', '2026-11-25'], hub: 'Só traços fracos', conf: 'baixa',
    centro: [330, 370],
    tracos: [['Frase típica', 'celular caiu na água', 0.2], ['Primeiro nome', 'Sandro', 0.2]],
    motivo: 'frase e nome parecidos (traço fraco)', evid: 'meu celular caiu na água',
  },
  {
    id: 'G-C', rotulo: 'Loja falsa no Instagram', n: 60, keys: ['cpf', 'cnpj', 'email', 'aleatoria'],
    vmin: 150, vmax: 1200, periodo: ['2026-11-12', '2026-11-28'], hub: 'Perfil da loja', conf: 'alta',
    centro: [760, 150],
    tracos: [['Perfil / site da loja', '@bruna.outlet', 1.0], ['Primeiro nome', 'Bruna', 0.2], ['Frase típica', 'frete grátis até meia-noite', 0.2]],
    motivo: 'mesmo perfil da loja', evid: 'comprei pelo perfil @bruna.outlet',
  },
  {
    id: 'G-D', rotulo: 'Falsa central quase igual à A', n: 60, keys: ['cpf', 'aleatoria', 'cpf', 'email'],
    vmin: 800, vmax: 5000, periodo: ['2026-10-20', '2026-11-30'], hub: 'WhatsApp de contato', conf: 'alta',
    centro: [470, 150],
    tracos: [['WhatsApp de contato', '(11) 98877-6655', 1.0], ['Link do token', 'token-seguro.app', 1.0], ['Nome completo do atendente', 'Dra. Patrícia Albuquerque', 0.5], ['Formato do protocolo', '2026/NNNNNN', 0.5]],
    motivo: 'mesmo WhatsApp de contato', evid: 'chame no WhatsApp (11) 98877-6655',
  },
];

function nova(gang, chave) {
  const parts = [], ev = [];
  const add = (t, tipo) => { parts.push(t); if (tipo) ev.push({ trecho: t, tipo }); };
  const valor = Math.round(between(gang.vmin, gang.vmax) / 50) * 50;
  const bancoVit = pick(BANCOS);
  const bancoDest = pick(BANCOS);
  const rec = pick(RECEB);
  const mun = pick(MUNIC);
  const pix = (frasePre) => {
    if (chave) { add(`${frasePre} R$ ${valor} para a chave `); add(chave.valor, 'chave'); add(`, em nome de ${rec}, no ${bancoDest}. `); }
    else add(`Transferi R$ ${valor} para a conta que ele passou por mensagem, no ${bancoDest}. `);
  };
  const n = between(0, 3);
  if (gang.id === 'G-A') {
    add(`Recebi uma ligação em nome do ${bancoVit}. A pessoa se apresentou como `);
    add(r() < 0.6 ? 'Ricardo Menezes' : 'Ricardo', r() < 0.6 ? 'nome' : null);
    add(' e disse que havia compras estranhas no meu cartão. ');
    if (r() < 0.65) { add('O protocolo era '); add(`SEG-${between(100000, 999999)}`, 'protocolo'); add('. '); }
    if (r() < 0.6) { add('Avisou: '); add('conta bloqueada em 30 minutos', 'frase'); add(' se eu não agisse. '); }
    if (r() < 0.7) { add('Pediu para eu ligar de volta no '); add(fmtTel('1130135590', n), 'telefone'); add('. '); }
    pix('Fui orientado a transferir');
  } else if (gang.id === 'G-D') {
    add(`Atendeu uma ligação do suposto setor de segurança do ${bancoVit}. `);
    if (r() < 0.6) { add('Era a '); add('Dra. Patrícia Albuquerque', 'nome'); add('. '); } else add('A mulher disse ser a doutora Patrícia. ');
    if (r() < 0.6) { add('O protocolo informado: '); add(`2026/${between(100000, 999999)}`, 'protocolo'); add('. '); }
    if (r() < 0.6) { add('Mandou validar o token pelo link '); add(`https://token-seguro.app/${hex(5)}`, 'link'); add('. '); }
    if (r() < 0.6) { add('Disse para eu chamar no WhatsApp '); add(fmtTel('11988776655', n), 'telefone'); add('. '); }
    pix('Para "proteger" a conta, transferi');
  } else if (gang.id === 'G-C') {
    add('Aproveitei a Black Friday e comprei numa loja que vi no Instagram. ');
    if (r() < 0.65) { add('Comprei pelo perfil '); add('@bruna.outlet', 'link'); add('. '); }
    if (r() < 0.5) { add('Quem me atendeu foi a '); add('Bruna', null); add('. '); }
    if (r() < 0.5) { add('Prometeram '); add('frete grátis até meia-noite', 'frase'); add('. '); }
    pix('Paguei por Pix, R$');
    parts.push('Nunca chegou nada.');
  } else {
    add('Recebi uma mensagem no WhatsApp de um número desconhecido dizendo ser meu filho. ');
    if (r() < 0.5) { add('Escreveu que '); add('meu celular caiu na água', 'frase'); add(' e que estava com número novo. '); }
    if (r() < 0.3) { add('Assinou como '); add('Sandro', null); add('. '); }
    pix('Pediu urgente um Pix de');
  }
  add(` Moro em ${mun}.`);
  return { texto: parts.join(''), evidencias: ev, valor, municipio: mun };
}

function iso() {
  const valor = Math.round(between(200, 3000) / 50) * 50;
  const chaveV = pick([cpf(), email(), aleat()]);
  const isca = r() < 0.34 ? pick(['Patrícia', 'Ricardo Souza']) : pick(['o vendedor', 'um rapaz', 'uma moça']);
  const mun = pick(MUNIC);
  const motivo = pick(['um anúncio de celular usado', 'uma vaga de emprego falsa', 'um boleto adulterado', 'a venda de um ingresso']);
  const texto = `Fui atrás de ${motivo} e acabei falando com ${isca}. Transferi R$ ${valor} para a chave ${chaveV} em nome de ${pick(RECEB)}, no ${pick(BANCOS)}. Depois sumiu. Moro em ${mun}.`;
  return { texto, evidencias: [{ trecho: chaveV, tipo: 'chave' }], valor, municipio: mun };
}

const addDias = (iso0, d) => { const dt = new Date(iso0 + 'T12:00:00Z'); dt.setUTCDate(dt.getUTCDate() + d); return dt.toISOString().slice(0, 10); };
const span = (p) => Math.round((new Date(p[1]) - new Date(p[0])) / 86400000);

// ---- chaves e relatos
export const KEYS = [];
const RELS = [];
GANGS.forEach((g) => {
  g.keyObjs = g.keys.map((t, i) => {
    const k = { id: `K-${g.id.slice(2)}${i + 1}`, gang: g.id, tipo: t, valor: KEYMAKE[t](), n: 0 };
    KEYS.push(k);
    return k;
  });
  for (let i = 0; i < g.n; i++) {
    const k = r() < 0.1 ? null : pick(g.keyObjs);
    if (k) k.n++;
    const base = nova(g, k);
    RELS.push({ ...base, grupo: g.id, chave: k ? k.id : null, data: addDias(g.periodo[0], between(0, span(g.periodo))) });
  }
});
for (let i = 0; i < 60; i++) RELS.push({ ...iso(), grupo: null, chave: null, data: addDias('2026-10-01', between(0, 58)) });
// embaralha e numera
for (let i = RELS.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [RELS[i], RELS[j]] = [RELS[j], RELS[i]]; }
RELS.forEach((x, i) => { x.id = `R-${String(i + 1).padStart(3, '0')}`; });

// ---- posições (calculadas uma vez; no backend real isso vem pronto)
const W = 1000;
const POS_CHAVE = {}, POS_COMP = {}, POS_HUB = {};
const ring = (cx, cy, rad, i, n, off = 0) => { const a = (i / Math.max(n, 1)) * 2 * Math.PI + off; return { x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad }; };

KEYS.forEach((k, idx) => {
  const col = idx % 6, row = Math.floor(idx / 6);
  k.cx = 90 + col * 165; k.cy = 80 + row * 135;
  POS_CHAVE[k.id] = { x: k.cx, y: k.cy };
});
GANGS.forEach((g) => {
  POS_HUB[g.id] = { x: g.centro[0], y: g.centro[1] };
  g.keyObjs.forEach((k, i) => { POS_COMP[k.id] = ring(g.centro[0], g.centro[1], 80, i, g.keyObjs.length, -Math.PI / 2); });
});
const cnt = {};
let loneIdx = 0;
RELS.forEach((x) => {
  if (!x.grupo) {
    const p = { x: 40 + r() * (W - 80), y: 530 + r() * 80 };
    POS_CHAVE[x.id] = p; POS_COMP[x.id] = p;
  } else if (x.chave) {
    const k = KEYS.find((q) => q.id === x.chave);
    cnt[k.id] = (cnt[k.id] || 0) + 1;
    const i = cnt[k.id] - 1, rad = 22 + (i % 2) * 9;
    const pc = POS_CHAVE[k.id], pk = POS_COMP[k.id];
    const off = i * 0.37;
    POS_CHAVE[x.id] = ring(pc.x, pc.y, rad, i, k.n, off);
    POS_COMP[x.id] = ring(pk.x, pk.y, rad, i, k.n, off);
  } else {
    const g = GANGS.find((q) => q.id === x.grupo);
    const h = POS_HUB[g.id];
    POS_COMP[x.id] = ring(h.x, h.y, 24, loneIdx++, 8, r());
    POS_CHAVE[x.id] = { x: 40 + r() * (W - 80), y: 400 + r() * 90 };
  }
});

const brl = (n) => n; // formatação fica no componente
const soma = (arr) => arr.reduce((s, x) => s + x.valor, 0);
const GROUP_REL = (id) => RELS.filter((x) => x.grupo === id);
const periodoDe = (arr) => { const d = arr.map((x) => x.data).sort(); return [d[0], d[d.length - 1]]; };

function grupoResumo(g) {
  const rel = GROUP_REL(g.id);
  return { id: g.id, rotulo: g.rotulo, n_relatos: rel.length, prejuizo: soma(rel), periodo: periodoDe(rel), chaves: g.keyObjs.length, confianca: g.conf };
}

export async function getGrupos(modo = 'completo') {
  await new Promise((res) => setTimeout(res, 150));
  const nos = [], arestas = [];
  if (modo === 'chave') {
    KEYS.forEach((k) => nos.push({ id: k.id, tipo: 'chave', grupo: k.gang, x: POS_CHAVE[k.id].x, y: POS_CHAVE[k.id].y, rotulo: '' }));
    RELS.forEach((x) => {
      nos.push({ id: x.id, tipo: 'relato', grupo: x.grupo, x: POS_CHAVE[x.id].x, y: POS_CHAVE[x.id].y });
      if (x.chave) arestas.push({ de: x.id, para: x.chave, tipo: 'chave', confianca: 'alta', motivo: 'mesma chave Pix', evidencia: '' });
    });
    const grupos = KEYS.filter((k) => k.n >= 2).map((k) => {
      const rel = RELS.filter((x) => x.chave === k.id);
      return { id: `C-${k.id}`, abre: k.gang, rotulo: `Chave ${k.tipo.toUpperCase()} · ${k.valor.slice(0, 14)}`, n_relatos: rel.length, prejuizo: soma(rel), periodo: periodoDe(rel), chaves: 1, confianca: 'media' };
    });
    const ligados = RELS.filter((x) => x.chave);
    const soltos = RELS.length - ligados.length;
    return {
      numeros: { relatos: RELS.length, grupos: grupos.length + soltos, prejuizo_agrupado: soma(ligados), pct_ligados: ligados.length / RELS.length, isolados: soltos },
      grupos, nos, arestas,
    };
  }
  GANGS.forEach((g) => {
    const h = POS_HUB[g.id];
    nos.push({ id: `T-${g.id.slice(2)}`, tipo: 'telefone', grupo: g.id, x: h.x, y: h.y, rotulo: g.hub });
    g.keyObjs.forEach((k) => {
      nos.push({ id: k.id, tipo: 'chave', grupo: g.id, x: POS_COMP[k.id].x, y: POS_COMP[k.id].y });
      arestas.push({ de: k.id, para: `T-${g.id.slice(2)}`, tipo: 'traco', confianca: g.conf, motivo: g.motivo, evidencia: g.evid });
    });
  });
  RELS.forEach((x) => {
    nos.push({ id: x.id, tipo: 'relato', grupo: x.grupo, x: POS_COMP[x.id].x, y: POS_COMP[x.id].y });
    if (x.chave) arestas.push({ de: x.id, para: x.chave, tipo: 'chave', confianca: 'alta', motivo: 'mesma chave Pix', evidencia: '' });
    else if (x.grupo) arestas.push({ de: x.id, para: `T-${x.grupo.slice(2)}`, tipo: 'telefone', confianca: 'media', motivo: 'só o traço de contato, sem chave', evidencia: '' });
  });
  const grupos = GANGS.map(grupoResumo);
  const lig = RELS.filter((x) => x.grupo);
  return {
    numeros: { relatos: RELS.length, grupos: grupos.length, prejuizo_agrupado: soma(lig), pct_ligados: lig.length / RELS.length, isolados: RELS.length - lig.length },
    grupos, nos, arestas,
  };
}

export async function getGrupo(id) {
  await new Promise((res) => setTimeout(res, 120));
  const g = GANGS.find((q) => q.id === id) || GANGS[0];
  const rel = GROUP_REL(g.id);
  const ligacoes = g.keyObjs.map((k) => ({ de: k.id, para: `T-${g.id.slice(2)}`, tipo: 'traco', confianca: g.conf, motivo: g.motivo, evidencia: g.evid, chave: k.valor }));
  if (g.id === 'G-D') ligacoes.push({ de: 'G-D', para: 'G-A', tipo: 'traco', confianca: 'baixa', motivo: 'mesmo roteiro de falsa central (kit vendido pronto): sugestão, não funde', evidencia: 'protocolo e frase parecidos, sem telefone ou link em comum', sugestao: true });
  if (g.id === 'G-A') ligacoes.push({ de: 'G-A', para: 'G-D', tipo: 'traco', confianca: 'baixa', motivo: 'mesmo roteiro de falsa central (kit vendido pronto): sugestão, não funde', evidencia: 'protocolo e frase parecidos, sem telefone ou link em comum', sugestao: true });
  return {
    grupo: grupoResumo(g),
    entidades: {
      chaves: g.keyObjs.map((k) => ({ id: k.id, tipo: k.tipo, valor: k.valor, n_relatos: k.n })),
      tracos: g.tracos.map(([tipo, valor, peso]) => ({ tipo, valor, peso })),
    },
    ligacoes,
    relatos: [...rel].sort((a, b) => a.id.localeCompare(b.id)).map(({ id, data, municipio, valor, texto, evidencias }) => ({ id, data, municipio, valor, texto, evidencias })),
  };
}

export async function postDossie(id) {
  await new Promise((res) => setTimeout(res, 900));
  const g = GANGS.find((q) => q.id === id) || GANGS[0];
  const rel = GROUP_REL(g.id).sort((a, b) => a.id.localeCompare(b.id));
  const ids = rel.slice(0, 12).map((x) => x.id);
  const cite = (a, b) => ids.slice(a, b);
  const total = soma(rel);
  return {
    grupo: g.id,
    secoes: [
      { titulo: 'Resumo', frases: [
        { texto: `${rel.length} vítimas ligadas a este grupo, com prejuízo somado de R$ ${total.toLocaleString('pt-BR')}.`, citacoes: cite(0, 3) },
        { texto: `Os relatos vão de ${periodoDe(rel).map((d) => d.split('-').reverse().join('/')).join(' a ')} e passam por ${g.keyObjs.length} chaves Pix.`, citacoes: cite(3, 5) },
      ] },
      { titulo: 'Modus operandi', frases: [
        { texto: `${g.rotulo}: o golpista repete ${g.tracos[0][0].toLowerCase()} (${g.tracos[0][1]}) ao longo de todo o período, mesmo trocando de conta.`, citacoes: cite(5, 8) },
        { texto: 'As vítimas são conduzidas a transferir por Pix sob pressão de tempo.', citacoes: cite(8, 11) },
      ] },
      { titulo: 'Próximos passos', frases: [
        { texto: 'Pedir bloqueio das chaves ativas via MED, sempre revisado pelo analista.', citacoes: cite(0, 2) },
        { texto: 'Enviar ofício aos bancos de destino com a lista de relatos.', citacoes: cite(2, 4) },
      ] },
    ],
  };
}

const digitos = (s) => s.replace(/\D/g, '');
export async function postRelato(texto) {
  await new Promise((res) => setTimeout(res, 800));
  const d = digitos(texto);
  const t = texto.toLowerCase();
  let grupo = null, conf = 'baixa', motivos = [];

  // Casos de A
  if (d.includes('1130135590') || d.includes('1105330697') || d.includes('905330697') || d.includes('05330697')) {
    grupo = 'G-A'; conf = 'alta'; motivos = ['Mesmo telefone de contato da quadrilha A (11) 90533-0697 / (11) 3013-5590'];
  } else if (d.includes('11988776655') || d.includes('21919862635') || d.includes('919862635') || t.includes('token-seguro') || t.includes('token-seguranca')) {
    grupo = 'G-D'; conf = 'alta'; motivos = ['Mesmo WhatsApp de contato / link de validação de token da quadrilha D'];
  } else if (t.includes('bruna.outlet') || t.includes('achadinhos.blackfriday') || t.includes('achadinhos')) {
    grupo = 'G-C'; conf = 'alta'; motivos = ['Mesmo perfil e domínio de loja falsa da quadrilha C'];
  } else if (t.includes('ricardo menezes') && t.includes('seg-')) {
    grupo = 'G-A'; conf = 'media'; motivos = ['Mesmo nome do atendente (Ricardo Menezes)', 'Mesmo formato de protocolo (SEG-NNNNNN)'];
  } else if (t.includes('patrícia albuquerque') || t.includes('patricia albuquerque')) {
    grupo = 'G-D'; conf = 'media'; motivos = ['Mesmo nome de atendente (Dra. Patrícia Albuquerque)', 'Mesmo formato de protocolo'];
  }

  return {
    grupo,
    confianca: grupo ? conf : 'baixa',
    motivos: grupo ? motivos : ['Nenhuma chave Pix, telefone de contato ou link em comum com quadrilhas catalogadas: caso novo'],
    extracao: {
      chaves_pix: (texto.match(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g) || []).map((v) => ({ valor: v, evidencia: v })),
      telefones_golpista: (texto.match(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/g) || []).map((v) => ({ valor: v, evidencia: v })),
      assinatura: {},
    },
  };
}

export const EXEMPLOS = [
  {
    rotulo: 'Falsa central (A) · laranja nova',
    texto: 'Bom dia, quero registrar o que aconteceu ontem. Me ligaram dizendo que era da central de segurança do meu banco, o rapaz se apresentou como Ricardo Menezes e falou que tinha uma compra suspeita e que minha conta ia ser bloqueada em 30 minutos se eu não fizesse a validação. Ele me passou o protocolo SEG-771204 e pediu pra eu ligar de volta no (11) 9 0533-0697 caso a ligação caísse. Fiquei nervosa e fiz um Pix de R$ 3.150,00 pra chave marcos.rocha77@gmail.com, titular Marcos Antonio Rocha, conta no Nubank, que ele disse que era uma conta de proteção. Depois liguei no banco e não existia nada disso. Moro em Sorocaba/SP.',
  },
  {
    rotulo: 'Loja falsa (C) · Instagram + laranja nova',
    texto: 'Vi uma promoção de air fryer na página instagram.com/achadinhos.blackfriday, estava quase metade do preço. Chamei no direct e uma moça chamada Bruna me atendeu, disse que o frete era grátis só até meia-noite. Paguei R$ 389,90 no Pix, chave 11 97345 2210, no nome de Rafael Lima, banco Inter. Nunca recebi código de rastreio e agora a página me bloqueou. Sou de Joinville/SC.',
  },
  {
    rotulo: 'Falsa central (D) · link token + WhatsApp',
    texto: 'Recebi uma ligação de uma mulher que se identificou como doutora Patrícia Albuquerque, do setor jurídico do banco. Ela disse que minha conta seria bloqueada em 30 minutos por causa de um acesso estranho e me mandou um link pra gerar um token: https://token-seguranca.net/validar. Disse pra eu falar com ela pelo WhatsApp +55 21 91986-2635 e me deu o protocolo 2026/004417. Seguindo as instruções transferi R$ 4.200 para a chave renata.prado@hotmail.com, titular Renata Prado, Banco Original. Sou de Juiz de Fora - MG.',
  },
  {
    rotulo: 'Só telefone (A) · sem chave Pix',
    texto: 'Minha mãe de 78 anos caiu num golpe semana passada. Ligaram dizendo ser do banco e pediram pra ela retornar no número 11 90533 0697. Ela fez a transferência mas não anotou a chave, só lembra que era uns R$ 1.800. Estamos em Bauru/SP.',
  },
  {
    rotulo: 'Isolado com isca · deve dar “caso novo”',
    texto: 'Um tal de Ricardo Souza me ligou falando que era do banco e que a conta seria bloqueada em 30 minutos. Pediu pra eu ligar no (31) 9 8812-4407 para confirmar. Fiz um Pix de R$ 950 para a chave 52a1c7e0-3f4d-4b2a-9e61-0d7c55a9b812 do Banco Pan, titular Gilberto Nunes. Belo Horizonte/MG.',
  },
];

export async function getMetricas() {
  await new Promise((res) => setTimeout(res, 100));
  return {
    fonte: 'exemplo',
    teste: { relatos: 60, descricao: '20% de teste (dados sintéticos)' },
    chave: { precisao: 0.91, revocacao: 0.21, f1: 0.34, ari: 0.54, quadrilhas: [0, 4], isolados: [16, 16] },
    completo: { precisao: 0.98, revocacao: 0.96, f1: 0.97, ari: 0.98, quadrilhas: [4, 4], isolados: [16, 16] },
    kit: { relatos: 17, regex: null, llm: null, ligacoes_certas: null, ligacoes_total: null },
  };
}

// ponto do relato novo no grafo (usado só pelo mock; o back real devolve x,y se quiser)
export const POS = { hub: POS_HUB, iso: () => ({ x: 120 + Math.random() * 760, y: 560 }) };
