// Testes do desinstalador (ferramentas/desinstalar.mjs), em pastas temporárias.
//   node --test testes/desinstalar.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { desinstalar, lerOpcoes, limparSettings, regrasDaEquipe } from '../ferramentas/desinstalar.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SETTINGS = path.join(RAIZ, 'settings');
const SCRIPT = path.join(RAIZ, 'ferramentas', 'desinstalar.mjs');
const global = JSON.parse(fs.readFileSync(path.join(SETTINGS, 'global.json'), 'utf8'));
const modeloHooks = JSON.parse(fs.readFileSync(path.join(SETTINGS, 'hooks.json'), 'utf8'));

const tmp = (nome) => fs.mkdtempSync(path.join(os.tmpdir(), `desinstalar-${nome}-`));
const escrever = (arq, texto) => { fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, texto); };
const ler = (arq) => JSON.parse(fs.readFileSync(arq, 'utf8'));

// Os hooks da equipe como o instalador grava: o node e a pasta no lugar dos marcadores.
function hooksInstalados(pasta) {
  const h = JSON.parse(JSON.stringify(modeloHooks.hooks));
  for (const grupos of Object.values(h)) for (const g of grupos) for (const x of g.hooks) {
    x.command = '/usr/bin/node';
    x.args = x.args.map((a) => a.replace('__PASTA_CLAUDE__', pasta));
  }
  return h;
}

// Uma instalação de mentira: o que é do usuário e o que é da equipe, misturados.
function instalacao(nome) {
  const destino = tmp(nome);
  const doUsuario = {
    model: 'opus',
    permissions: { deny: ['Bash(curl *)'], ask: ['Bash(docker *)'], allow: ['Bash(npm test)'] },
    hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo', args: ['fim'] }] }] },
    env: { OUTRA: '1' },
    statusLine: { type: 'command', command: 'meu-status' },
  };
  const hooks = hooksInstalados(destino.replace(/\\/g, '/'));
  // No Stop, o hook do usuário divide o grupo com um da equipe.
  hooks.Stop = [{ hooks: [doUsuario.hooks.Stop[0].hooks[0], ...((hooks.Stop || [{ hooks: [] }])[0].hooks)] }, ...(hooks.Stop || []).slice(1)];
  escrever(path.join(destino, 'settings.json'), JSON.stringify({
    ...doUsuario,
    permissions: {
      deny: [...doUsuario.permissions.deny, ...global.permissions.deny],
      ask: [...global.permissions.ask, ...doUsuario.permissions.ask],
      allow: [...doUsuario.permissions.allow, ...global.permissions.allow],
    },
    hooks,
    env: { ...doUsuario.env, BASH_MAX_TIMEOUT_MS: '3600000' },
  }, null, 2));
  escrever(path.join(destino, '.claude.json'), JSON.stringify({ numStartups: 7, mcpServers: { 'codebase-memory': { command: 'x' }, dart: { command: 'dart' }, 'apoio-local': { command: 'py' }, meu: { command: 'meu' } }, projects: { '/p': { a: 1 } } }));
  for (const a of ['Explore', 'implementador', 'verificador', 'revisor', 'meu-agente']) escrever(path.join(destino, 'agents', `${a}.md`), a);
  escrever(path.join(destino, 'rules', 'equipe-agentes.md'), 'regra');
  escrever(path.join(destino, 'rules', 'minha-regra.md'), 'minha');
  for (const h of ['equipe-pre.mjs', 'equipe-pos.mjs', 'equipe-comum.mjs', 'equipe-sql.mjs', 'guarda-comandos.ps1', 'equipe-manual-mestre.md', 'meu-hook.mjs', 'equipe-meu-backup.mjs']) escrever(path.join(destino, 'hooks', h), h);
  escrever(path.join(destino, 'skills', 'retro-equipe', 'SKILL.md'), 'retro');
  escrever(path.join(destino, 'skills', 'objetivo', 'SKILL.md'), 'objetivo');
  escrever(path.join(destino, 'skills', 'minha-skill', 'SKILL.md'), 'minha');
  escrever(path.join(destino, 'equipe-versao.json'), '{}');
  escrever(path.join(destino, 'equipe-diario', 'travas-2026-01.log'), 'x\n');
  return { destino, doUsuario };
}

const rodar = (destino, extra = {}) => {
  const linhas = [];
  const r = desinstalar({ destino, arquivoUsuario: path.join(destino, '.claude.json'), pastaSettings: SETTINGS, carimbo: '20260102-030405', aberto: false, dizer: (l) => linhas.push(l), ...extra });
  return { ...r, texto: linhas.join('\n') };
};

test('desinstalar: tira só o que é da equipe e guarda tudo o que tirou', () => {
  const { destino, doUsuario } = instalacao('completa');
  const antes = fs.readFileSync(path.join(destino, 'settings.json'), 'utf8');
  const r = rodar(destino);
  assert.equal(r.codigo, 0);
  assert.equal(r.mudou, true);
  // O settings.json volta a ter só o que era do usuário.
  assert.deepEqual(ler(path.join(destino, 'settings.json')), doUsuario);
  assert.equal(fs.readFileSync(path.join(destino, 'settings.json.bak-20260102-030405'), 'utf8'), antes);
  // Os servidores da equipe saem; o do usuário e o resto do arquivo ficam.
  assert.deepEqual(ler(path.join(destino, '.claude.json')), { numStartups: 7, mcpServers: { meu: { command: 'meu' } }, projects: { '/p': { a: 1 } } });
  assert.ok(fs.existsSync(path.join(destino, '.claude.json.bak-20260102-030405')));
  // Os arquivos da equipe vão para a pasta equipe-removida; os do usuário ficam.
  const guardado = path.join(destino, 'equipe-removida-20260102-030405');
  for (const rel of ['agents/Explore.md', 'agents/implementador.md', 'agents/verificador.md', 'agents/revisor.md', 'rules/equipe-agentes.md', 'hooks/equipe-pre.mjs', 'hooks/equipe-pos.mjs', 'hooks/equipe-comum.mjs', 'hooks/guarda-comandos.ps1', 'hooks/equipe-manual-mestre.md', 'skills/retro-equipe/SKILL.md', 'skills/objetivo/SKILL.md', 'equipe-versao.json']) {
    assert.ok(!fs.existsSync(path.join(destino, rel)), `saiu: ${rel}`);
    assert.ok(fs.existsSync(path.join(guardado, rel)), `guardado: ${rel}`);
  }
  for (const rel of ['agents/meu-agente.md', 'rules/minha-regra.md', 'hooks/meu-hook.mjs', 'hooks/equipe-meu-backup.mjs', 'skills/minha-skill/SKILL.md', 'equipe-diario/travas-2026-01.log']) assert.ok(fs.existsSync(path.join(destino, rel)), `ficou: ${rel}`);
  // Script de versão antiga da equipe também sai; as regras tiradas aparecem uma a uma.
  assert.ok(fs.existsSync(path.join(guardado, 'hooks', 'equipe-sql.mjs')));
  assert.ok(r.texto.includes(`deny: ${global.permissions.deny[0]}`));
  assert.ok(r.texto.includes(`ask: ${global.permissions.ask[0]}`));
  assert.match(r.texto, /Se alguma dessas regras já era sua/);
  assert.match(r.texto, /Para desfazer: devolva o conteúdo de/);
  assert.match(r.texto, /"model": "opus"/);
  assert.match(r.texto, /equipe-diario \(o histórico/);
  // De novo: nada a fazer, nada alterado, nenhuma cópia nova.
  const depois = fs.readFileSync(path.join(destino, 'settings.json'), 'utf8');
  const r2 = rodar(destino, { carimbo: '20260102-030406' });
  assert.equal(r2.mudou, false);
  assert.match(r2.texto, /A equipe não estava instalada aqui: nada foi alterado\./);
  assert.equal(fs.readFileSync(path.join(destino, 'settings.json'), 'utf8'), depois);
  assert.ok(!fs.existsSync(path.join(destino, 'settings.json.bak-20260102-030406')));
  assert.ok(!fs.existsSync(path.join(destino, 'equipe-removida-20260102-030406')));
});

test('desinstalar: --simular não altera nada; --apagar-diario leva o histórico junto', () => {
  const { destino } = instalacao('simular');
  const foto = () => JSON.stringify([fs.readFileSync(path.join(destino, 'settings.json'), 'utf8'), fs.readFileSync(path.join(destino, '.claude.json'), 'utf8'), fs.readdirSync(destino).sort(), fs.readdirSync(path.join(destino, 'hooks')).sort()]);
  const antes = foto();
  const r = rodar(destino, { simular: true });
  assert.equal(foto(), antes);
  assert.match(r.texto, /Simulação: nada será alterado\./);
  assert.match(r.texto, /tiraria: \d+ hook\(s\) da equipe/);
  assert.match(r.texto, /moveria \d+ arquivo/);
  rodar(destino, { apagarDiario: true });
  assert.ok(!fs.existsSync(path.join(destino, 'equipe-diario')));
  assert.ok(fs.existsSync(path.join(destino, 'equipe-removida-20260102-030405', 'equipe-diario', 'travas-2026-01.log')));
});

test('desinstalar: settings.json inválido ou app aberto: nada é alterado', () => {
  const { destino } = instalacao('invalido');
  escrever(path.join(destino, 'settings.json'), '{ quebrado');
  const r = rodar(destino);
  assert.equal(r.codigo, 3);
  assert.match(r.texto, /não é um JSON válido\. Nada foi alterado nem movido/);
  assert.ok(fs.existsSync(path.join(destino, 'hooks', 'equipe-pre.mjs')));
  assert.ok(fs.existsSync(path.join(destino, 'agents', 'Explore.md')));
  assert.ok(ler(path.join(destino, '.claude.json')).mcpServers.dart);

  const b = instalacao('aberto');
  const antes = fs.readFileSync(path.join(b.destino, 'settings.json'), 'utf8');
  const rb = rodar(b.destino, { aberto: true });
  assert.equal(rb.codigo, 4);
  assert.match(rb.texto, /O app do Claude está aberto\. Feche o app e rode de novo/);
  assert.equal(fs.readFileSync(path.join(b.destino, 'settings.json'), 'utf8'), antes);
  assert.ok(ler(path.join(b.destino, '.claude.json')).mcpServers.dart);
  assert.ok(fs.existsSync(path.join(b.destino, 'hooks', 'equipe-pre.mjs')));
  assert.ok(!fs.readdirSync(b.destino).some((n) => /^equipe-removida-|\.bak-/.test(n)));
  // A simulação roda mesmo com o app aberto; fechado, a remoção acontece.
  assert.equal(rodar(b.destino, { aberto: true, simular: true }).codigo, 0);
  assert.equal(rodar(b.destino, { carimbo: '20260102-030407' }).codigo, 0);
  assert.deepEqual(Object.keys(ler(path.join(b.destino, '.claude.json')).mcpServers), ['meu']);
});

test('desinstalar: opção desconhecida ou sem valor para tudo, sem alterar nada', () => {
  assert.match(lerOpcoes(['--simulate']).erro, /Opção desconhecida: --simulate/);
  assert.match(lerOpcoes(['--destino']).erro, /Faltou a pasta ou o arquivo depois de --destino/);
  assert.match(lerOpcoes(['--destino', '--simular']).erro, /Faltou a pasta/);
  assert.deepEqual(lerOpcoes(['--simular', '--destino', '/x', '--apagar-diario']), { destino: '/x', arquivoUsuario: '', apagarDiario: true, simular: true });
  const { destino } = instalacao('opcao');
  const antes = fs.readFileSync(path.join(destino, 'settings.json'), 'utf8');
  for (const args of [['--destino', destino, '--simulate'], ['--destino', destino, '-simular'], ['--simular', '--destino']]) {
    const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', env: { ...process.env, EQUIPE_TESTE_APP: 'fechado' } });
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, /Nada foi alterado\./);
  }
  assert.equal(fs.readFileSync(path.join(destino, 'settings.json'), 'utf8'), antes);
  assert.ok(fs.existsSync(path.join(destino, 'hooks', 'equipe-pre.mjs')));
});

test('desinstalar: settings.json com BOM, vazio ou com chaves de outro tipo não quebra nem perde nada', () => {
  const regras = regrasDaEquipe(SETTINGS);
  for (const estranho of [{ permissions: ['x'], hooks: 'texto', env: 'x' }, { permissions: null, hooks: [], env: [] }, {}]) {
    assert.deepEqual(limparSettings(estranho, regras).dados, estranho);
  }
  const a = instalacao('bom');
  const comBom = `\uFEFF${fs.readFileSync(path.join(a.destino, 'settings.json'), 'utf8')}`;
  fs.writeFileSync(path.join(a.destino, 'settings.json'), comBom);
  assert.equal(rodar(a.destino).codigo, 0);
  assert.deepEqual(ler(path.join(a.destino, 'settings.json')), a.doUsuario);
  const b = instalacao('vazio');
  fs.writeFileSync(path.join(b.destino, 'settings.json'), '');
  assert.equal(rodar(b.destino).codigo, 0);
  assert.equal(fs.readFileSync(path.join(b.destino, 'settings.json'), 'utf8'), '', 'arquivo vazio fica vazio');
  assert.ok(!fs.existsSync(path.join(b.destino, 'hooks', 'equipe-pre.mjs')));
});

test('desinstalar: o que o usuário mudou fica (tempo próprio, regra parecida, hook com nome parecido)', () => {
  const regras = regrasDaEquipe(SETTINGS);
  const r = limparSettings({
    env: { BASH_MAX_TIMEOUT_MS: '900000', ANTHROPIC_DEFAULT_FABLE_MODEL: 'claude-fable-5-2' },
    permissions: { deny: ['Bash(git clean -n)', global.permissions.deny[0]], ask: [] },
    hooks: {
      PreToolUse: [
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node', args: ['/home/u/.claude/hooks/equipe-pre.mjs'] }] },
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node', args: ['/home/u/meus/hooks/minha-equipe-pre.mjs'] }] },
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node', args: ['/srv/scripts/hooks/equipe-backup.mjs'] }] },
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node "C:\\Users\\u\\.claude\\hooks\\equipe-sql.mjs"' }] },
      ],
    },
  }, regras);
  assert.equal(r.dados.env.BASH_MAX_TIMEOUT_MS, '900000');
  // A regra que o instalador já retira (retiradas.json) e ainda está lá é do usuário: fica.
  const retiradas = JSON.parse(fs.readFileSync(path.join(SETTINGS, 'retiradas.json'), 'utf8')).ask;
  assert.deepEqual(limparSettings({ permissions: { ask: [retiradas[0], 'mcp__*__execute_sql'] } }, regras).dados, { permissions: { ask: [retiradas[0], 'mcp__*__execute_sql'] } });
  assert.deepEqual(r.dados.permissions, { deny: ['Bash(git clean -n)'], ask: [] });
  assert.deepEqual(r.regras, [`deny: ${global.permissions.deny[0]}`]);
  // Saem o hook da equipe e o de versão antiga (comando numa string só, com aspas e barra
  // invertida); os do usuário com nome parecido ficam.
  assert.deepEqual(r.dados.hooks.PreToolUse.map((g) => g.hooks[0].args[0]), ['/home/u/meus/hooks/minha-equipe-pre.mjs', '/srv/scripts/hooks/equipe-backup.mjs']);
  assert.ok(r.ficou.some((f) => /BASH_MAX_TIMEOUT_MS = 900000/.test(f)));
  assert.ok(r.ficou.some((f) => /ANTHROPIC_DEFAULT_FABLE_MODEL/.test(f)));
  // Sem nada da equipe, o objeto volta igual.
  const limpo = { permissions: { allow: ['Bash(ls)'] }, hooks: { Stop: [] } };
  assert.deepEqual(limparSettings(limpo, regras), { dados: limpo, feito: [], ficou: [], regras: [] });
});

test('desinstalar: pela linha de comando, com --destino', () => {
  const { destino, doUsuario } = instalacao('cli');
  const r = spawnSync(process.execPath, [SCRIPT, '--destino', destino], { encoding: 'utf8', env: { ...process.env, EQUIPE_TESTE_APP: 'fechado' } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Pronto\. Feche as sessões abertas do Claude Code e abra de novo para valer\./);
  assert.deepEqual(ler(path.join(destino, 'settings.json')), doUsuario);
  assert.deepEqual(Object.keys(ler(path.join(destino, '.claude.json')).mcpServers), ['meu']);
  assert.equal(spawnSync(process.execPath, [SCRIPT, '--destino', path.join(destino, 'nao-existe')], { encoding: 'utf8' }).status, 0);
});
