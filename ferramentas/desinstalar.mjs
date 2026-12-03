// Remove a equipe de agentes da configuração do Claude Code.
//
// Uso: node desinstalar.mjs [--destino <pasta .claude>] [--arquivo-usuario <.claude.json>]
//                           [--apagar-diario] [--simular]
//
// O que faz, nesta ordem:
//   1. settings.json: tira os hooks da equipe (os scripts equipe-*.mjs que ela registra), as
//      regras de permissão que a equipe acrescenta (settings/global.json, só as que estão lá
//      exatamente iguais; a saída lista cada uma) e o tempo do terminal que o instalador
//      gravou (env.BASH_MAX_TIMEOUT_MS = 3600000). O resto fica como está.
//   2. .claude.json do usuário: tira os servidores codebase-memory, dart e apoio-local.
//   3. Move para <destino>/equipe-removida-<data>-<hora>/ os quatro agentes, a regra global,
//      a guarda e os hooks, o manual do mestre, as skills /retro-equipe e /objetivo e os
//      arquivos equipe-versao.json, equipe-aviso.json e equipe-memoria.json.
// Nada é apagado: o que sai vai para a pasta equipe-removida, e cada arquivo alterado ganha
// uma cópia ao lado, com o sufixo .bak-<data>-<hora>. O histórico (equipe-diario) fica onde
// está, a menos que você passe --apagar-diario (aí ele também vai para a pasta
// equipe-removida).
//
// O settings.json vem primeiro: se ele estiver inválido, nada é movido, para os hooks
// registrados não ficarem apontando para arquivos que saíram.
//
// Não desinstala programas (Node.js, Git, Python, Ollama, o programa do mapa) nem apaga as
// pastas do Apoio Local, da memória e deste repositório: o resumo do fim diz o que sobrou.
//
// Com o app do Claude aberto (Windows), não faz nada: as sessões abertas continuariam chamando
// hooks que saíram, e o app reescreve o .claude.json. Feche o app e rode de novo.
//
// Saída: 0 = feito (ou nada a fazer); 1 = erro no meio (rodar de novo termina o trabalho);
// 2 = opção desconhecida; 3 = settings.json inválido; 4 = app aberto. Em 2, 3 e 4, nada foi
// alterado.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AGENTES = ['Explore.md', 'implementador.md', 'verificador.md', 'revisor.md'];
const SERVIDORES = ['codebase-memory', 'dart', 'apoio-local'];
const SOLTOS = ['equipe-versao.json', 'equipe-aviso.json', 'equipe-memoria.json'];
const TEMPO_DO_INSTALADOR = '3600000';
// Os hooks que a equipe registra ou já registrou no settings.json: a mesma lista fechada do
// instalador (Test-HookDaEquipe). Script do usuário com nome parecido fica.
const HOOK_DA_EQUIPE = /[\\/]hooks[\\/]equipe-(boletim|manual|contexto|pre|pos|eventos|sql|banco|segredos|leitura|aviso|memoria)\.mjs$/i;
const OPCOES = ['--destino', '--arquivo-usuario', '--apagar-diario', '--simular'];

const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function lerJson(arquivo) {
  const texto = fs.readFileSync(arquivo, 'utf8').replace(/^\uFEFF/, '');
  return texto.trim() ? JSON.parse(texto) : {};
}

// As regras de permissão que a equipe acrescenta (settings/global.json). As do
// retiradas.json ficam de fora: o próprio instalador já as tira, então uma que ainda esteja
// no settings.json foi o usuário que pôs.
export function regrasDaEquipe(pastaSettings) {
  const regras = { deny: new Set(), ask: new Set(), allow: new Set() };
  let dados = null;
  try { dados = lerJson(path.join(pastaSettings, 'global.json')); } catch { dados = null; }
  const perm = dados && dados.permissions;
  for (const k of Object.keys(regras)) for (const r of (perm && Array.isArray(perm[k]) ? perm[k] : [])) if (typeof r === 'string') regras[k].add(r);
  return regras;
}

// Os nomes dos scripts da equipe na pasta hooks: os do repositório e os que versões antigas
// instalavam. Só estes são movidos.
export function scriptsDaEquipe(pastaHooksDoRepo) {
  const nomes = new Set(['boletim', 'manual', 'contexto', 'pre', 'pos', 'eventos', 'sql', 'banco', 'segredos', 'leitura', 'aviso', 'memoria'].map((n) => `equipe-${n}.mjs`));
  try { for (const n of fs.readdirSync(pastaHooksDoRepo)) if (/^equipe-[a-z-]+\.mjs$/i.test(n)) nomes.add(n); } catch { /* fica a lista fechada */ }
  return nomes;
}

function ehHookDaEquipe(h) {
  if (!ehObjeto(h)) return false;
  const partes = [h.command, ...(Array.isArray(h.args) ? h.args : [])];
  return partes.some((p) => typeof p === 'string' && HOOK_DA_EQUIPE.test(p.trim().replace(/["']+$/, '')));
}

// Devolve { dados, feito: [frases], ficou: [frases], regras: [as regras tiradas] }: o
// settings.json sem o que é da equipe.
export function limparSettings(original, regras) {
  const dados = JSON.parse(JSON.stringify(original));
  const feito = [];
  const ficou = [];
  const regrasTiradas = [];
  if (ehObjeto(dados.hooks)) {
    let tirados = 0;
    for (const evento of Object.keys(dados.hooks)) {
      const grupos = dados.hooks[evento];
      if (!Array.isArray(grupos)) continue;
      const mantidos = [];
      for (const g of grupos) {
        if (!ehObjeto(g) || !Array.isArray(g.hooks)) { mantidos.push(g); continue; }
        const resto = g.hooks.filter((h) => !ehHookDaEquipe(h));
        tirados += g.hooks.length - resto.length;
        if (resto.length === g.hooks.length) mantidos.push(g);
        else if (resto.length) mantidos.push({ ...g, hooks: resto });
      }
      if (mantidos.length) dados.hooks[evento] = mantidos;
      else if (grupos.length) delete dados.hooks[evento];
    }
    if (tirados) {
      feito.push(`${tirados} hook(s) da equipe`);
      if (!Object.keys(dados.hooks).length) delete dados.hooks;
    }
  }
  if (ehObjeto(dados.permissions)) {
    let tiradas = 0;
    for (const k of Object.keys(regras)) {
      const lista = dados.permissions[k];
      if (!Array.isArray(lista)) continue;
      const resto = lista.filter((r) => !(typeof r === 'string' && regras[k].has(r)));
      if (resto.length === lista.length) continue;
      tiradas += lista.length - resto.length;
      for (const r of lista) if (typeof r === 'string' && regras[k].has(r)) regrasTiradas.push(`${k}: ${r}`);
      if (resto.length) dados.permissions[k] = resto; else delete dados.permissions[k];
    }
    if (tiradas) {
      feito.push(`${tiradas} regra(s) de permissão iguais às da equipe (lista abaixo)`);
      if (!Object.keys(dados.permissions).length) delete dados.permissions;
    }
  }
  if (ehObjeto(dados.env)) {
    if (String(dados.env.BASH_MAX_TIMEOUT_MS) === TEMPO_DO_INSTALADOR) {
      delete dados.env.BASH_MAX_TIMEOUT_MS;
      feito.push('o tempo do terminal de 60 minutos (BASH_MAX_TIMEOUT_MS)');
      if (!Object.keys(dados.env).length) delete dados.env;
    } else if (dados.env.BASH_MAX_TIMEOUT_MS !== undefined) {
      ficou.push(`env.BASH_MAX_TIMEOUT_MS = ${dados.env.BASH_MAX_TIMEOUT_MS} (valor seu, mantido)`);
    }
    if (dados.env && dados.env.ANTHROPIC_DEFAULT_FABLE_MODEL !== undefined) {
      ficou.push(`env.ANTHROPIC_DEFAULT_FABLE_MODEL = ${dados.env.ANTHROPIC_DEFAULT_FABLE_MODEL} (apague a linha se foi o instalador que gravou, com -ModeloMestre fable)`);
    }
  }
  if (dados.model !== undefined) ficou.push(`"model": "${dados.model}" (o modelo da sessão principal; mantido)`);
  return { dados, feito, ficou, regras: regrasTiradas };
}

function carimboDeAgora() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function appAberto() {
  if (process.platform !== 'win32') return false;
  try {
    const r = spawnSync('tasklist', ['/FI', 'IMAGENAME eq Claude.exe', '/NH'], { encoding: 'utf8', timeout: 8000, windowsHide: true });
    return /claude\.exe/i.test(String(r.stdout || ''));
  } catch { return false; }
}

export function desinstalar({ destino, arquivoUsuario, pastaSettings, pastaHooksDoRepo = path.join(pastaSettings, '..', 'hooks'), apagarDiario = false, simular = false, carimbo = carimboDeAgora(), aberto = appAberto(), dizer = console.log } = {}) {
  const fazer = (frase) => dizer(`  ${simular ? 'tiraria' : 'tirado'}: ${frase}`);
  const guardado = path.join(destino, `equipe-removida-${carimbo}`);
  const copiaDe = (arquivo) => `${arquivo}.bak-${carimbo}`;
  const gravar = (arquivo, dados) => {
    if (simular) return;
    fs.copyFileSync(arquivo, copiaDe(arquivo));
    fs.writeFileSync(arquivo, `${JSON.stringify(dados, null, 2)}\n`);
  };
  dizer(simular ? 'Simulação: nada será alterado.' : `Removendo a equipe de agentes de ${destino}`);
  if (!fs.existsSync(destino)) { dizer('A pasta não existe: nada a remover.'); return { codigo: 0, mudou: false }; }
  if (aberto && !simular) {
    dizer('O app do Claude está aberto. Feche o app e rode de novo: com ele aberto, as sessões continuariam chamando os hooks que saíram, e o app reescreve o .claude.json. Nada foi alterado.');
    return { codigo: 4, mudou: false };
  }
  let mudou = false;
  const ficou = [];

  // 1. settings.json
  dizer('settings.json:');
  const arqSettings = path.join(destino, 'settings.json');
  if (fs.existsSync(arqSettings)) {
    let atual = null;
    try { atual = lerJson(arqSettings); } catch { atual = null; }
    if (!ehObjeto(atual)) {
      dizer(`  o arquivo ${arqSettings} não é um JSON válido. Nada foi alterado nem movido: conserte o arquivo (ou restaure uma cópia .bak) e rode de novo.`);
      return { codigo: 3, mudou: false };
    }
    const r = limparSettings(atual, regrasDaEquipe(pastaSettings));
    ficou.push(...r.ficou);
    if (r.feito.length) {
      gravar(arqSettings, r.dados);
      for (const f of r.feito) fazer(f);
      for (const regra of r.regras) dizer(`      ${regra}`);
      if (r.regras.length) dizer('    Se alguma dessas regras já era sua antes de instalar a equipe, ponha de volta: ela está na cópia de segurança.');
      if (!simular) dizer(`  cópia de segurança: ${copiaDe(arqSettings)}`);
      mudou = true;
    } else dizer('  nada da equipe.');
  } else dizer('  não existe.');

  // 2. .claude.json do usuário
  dizer('Servidores MCP (.claude.json):');
  if (arquivoUsuario && fs.existsSync(arquivoUsuario)) {
    let dados = null;
    try { dados = lerJson(arquivoUsuario); } catch { dados = null; }
    const tem = ehObjeto(dados) && ehObjeto(dados.mcpServers) ? SERVIDORES.filter((n) => dados.mcpServers[n] !== undefined) : [];
    if (!ehObjeto(dados)) dizer(`  o arquivo ${arquivoUsuario} não é um JSON válido: não mexi nele.`);
    else if (!tem.length) dizer('  nenhum servidor da equipe registrado.');
    else {
      for (const n of tem) delete dados.mcpServers[n];
      gravar(arquivoUsuario, dados);
      fazer(`servidor(es) ${tem.join(', ')}`);
      if (!simular) dizer(`  cópia de segurança: ${copiaDe(arquivoUsuario)}`);
      mudou = true;
    }
  } else dizer('  o arquivo não existe.');

  // 3. Arquivos e pastas: vão para a pasta equipe-removida.
  dizer('Arquivos:');
  const itens = [
    ...AGENTES.map((a) => path.join('agents', a)),
    path.join('rules', 'equipe-agentes.md'),
    path.join('hooks', 'guarda-comandos.ps1'),
    path.join('hooks', 'equipe-manual-mestre.md'),
    path.join('skills', 'retro-equipe'),
    path.join('skills', 'objetivo'),
    ...SOLTOS,
  ];
  const scripts = scriptsDaEquipe(pastaHooksDoRepo);
  try {
    for (const n of fs.readdirSync(path.join(destino, 'hooks'))) if (scripts.has(n)) itens.push(path.join('hooks', n));
  } catch { /* sem a pasta hooks */ }
  if (apagarDiario) itens.push('equipe-diario');
  let movidos = 0;
  for (const rel of itens) {
    const de = path.join(destino, rel);
    if (!fs.existsSync(de)) continue;
    movidos++;
    if (simular) continue;
    const para = path.join(guardado, rel);
    fs.mkdirSync(path.dirname(para), { recursive: true });
    try { fs.renameSync(de, para); } catch {
      // Outro disco, ou arquivo em uso: copia e apaga a origem.
      fs.cpSync(de, para, { recursive: true });
      fs.rmSync(de, { recursive: true, force: true });
    }
  }
  if (movidos) {
    dizer(`  ${simular ? 'moveria' : 'movidos'} ${movidos} arquivo(s) e pasta(s) da equipe${simular ? '' : ` para ${guardado}`}`);
    mudou = true;
  } else dizer('  nenhum arquivo da equipe.');
  if (!apagarDiario && fs.existsSync(path.join(destino, 'equipe-diario'))) ficou.push(`${path.join(destino, 'equipe-diario')} (o histórico das medições; --apagar-diario leva junto)`);

  dizer('');
  if (!mudou) dizer('A equipe não estava instalada aqui: nada foi alterado.');
  else if (simular) dizer('Para remover de verdade, rode de novo sem --simular.');
  else {
    dizer('Pronto. Feche as sessões abertas do Claude Code e abra de novo para valer.');
    dizer(`Para desfazer: devolva o conteúdo de ${guardado} à pasta ${destino} e restaure as cópias .bak-${carimbo}.`);
    dizer(`Quando tiver certeza, pode apagar a pasta ${guardado}.`);
  }
  if (ficou.length) {
    dizer('');
    dizer('Ficou como estava:');
    for (const f of ficou) dizer(`  - ${f}`);
  }
  dizer('');
  dizer('Este script não desinstala programas nem apaga pastas de fora da configuração. Se não usar mais:');
  dizer('  - o programa do mapa: codebase-memory-mcp uninstall');
  dizer('  - cópias antigas (.bak-<data>) que o instalador deixou ao lado dos arquivos da pasta de configuração');
  dizer('  - o Apoio Local: a pasta apoio-local-ollama, na sua pasta de usuário, e o Ollama com o modelo dele');
  dizer('  - a memória entre computadores: a pasta claude-memoria, se você usou -Memoria');
  dizer('  - este repositório: a pasta claude-equipe-agentes');
  dizer('  - nos projetos: .claude/verificador-comandos.txt e a pasta .revisao/ não fazem mais nada');
  dizer('  - Node.js, Git, Python e PowerShell 7 servem a outros programas: só tire se souber que não usa');
  return { codigo: 0, mudou };
}

// Lê as opções. Opção desconhecida ou sem o valor para tudo: um "--simulate" digitado errado
// não pode virar uma remoção de verdade. Devolve { erro } ou as opções.
export function lerOpcoes(args) {
  const r = { destino: '', arquivoUsuario: '', apagarDiario: false, simular: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!OPCOES.includes(a)) return { erro: `Opção desconhecida: ${a}. As opções são: ${OPCOES.join(', ')}.` };
    if (a === '--apagar-diario') r.apagarDiario = true;
    else if (a === '--simular') r.simular = true;
    else {
      const v = args[i + 1];
      if (!v || v.startsWith('--')) return { erro: `Faltou a pasta ou o arquivo depois de ${a}.` };
      if (a === '--destino') r.destino = v; else r.arquivoUsuario = v;
      i++;
    }
  }
  return r;
}

function principal() {
  const opcoes = lerOpcoes(process.argv.slice(2));
  if (opcoes.erro) {
    console.error(`${opcoes.erro} Nada foi alterado.`);
    process.exit(2);
  }
  let { destino, arquivoUsuario } = opcoes;
  if (!destino) {
    if (process.env.CLAUDE_CONFIG_DIR) destino = process.env.CLAUDE_CONFIG_DIR;
    else {
      destino = path.join(os.homedir(), '.claude');
      if (!arquivoUsuario) arquivoUsuario = path.join(os.homedir(), '.claude.json');
    }
  }
  if (!arquivoUsuario) arquivoUsuario = path.join(destino, '.claude.json');
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  let r = null;
  try {
    r = desinstalar({
      destino: path.resolve(destino),
      arquivoUsuario: path.resolve(arquivoUsuario),
      pastaSettings: path.join(aqui, '..', 'settings'),
      apagarDiario: opcoes.apagarDiario,
      simular: opcoes.simular,
      // Só para os testes: não olhar se o app está aberto na máquina de quem testa.
      ...(process.env.EQUIPE_TESTE_APP === 'fechado' ? { aberto: false } : {}),
    });
  } catch (e) {
    console.error('');
    console.error(`Parei no meio: ${e && e.message ? e.message : e}`);
    console.error('O que já saiu está guardado (pasta equipe-removida e cópias .bak), e não sobra hook registrado sem o arquivo dele. Feche os programas que usam a pasta e rode de novo: ele termina o que faltou.');
    process.exit(1);
  }
  process.exit(r.codigo);
}

let direto = false;
try { direto = Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { direto = false; }
if (direto) principal();
