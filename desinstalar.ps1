<#
.SYNOPSIS
  Remove a equipe de agentes da configuracao do Claude Code.

.DESCRIPTION
  Uso, num PowerShell (nao precisa ser administrador), com o app do Claude fechado:

    irm https://raw.githubusercontent.com/renangr87/claude-equipe-agentes/main/desinstalar.ps1 | iex

  Ou, da pasta do repositorio:

    powershell -ExecutionPolicy Bypass -File .\desinstalar.ps1
    pwsh -File ./desinstalar.ps1

  Opcoes (passadas ao ferramentas\desinstalar.mjs):
    --simular         so mostra o que seria removido, sem alterar nada
    --apagar-diario   leva junto o historico das medicoes (equipe-diario)
    --destino <pasta> outra pasta de configuracao (padrao: CLAUDE_CONFIG_DIR ou .claude)
  Opcao desconhecida para tudo, sem alterar nada.
  Com irm, as opcoes vao assim:
    & ([scriptblock]::Create((irm https://raw.githubusercontent.com/renangr87/claude-equipe-agentes/main/desinstalar.ps1))) --simular

  O que sai: os hooks, as regras de permissao iguais as da equipe (a saida lista cada uma)
  e o tempo do terminal que a equipe pos no settings.json; os servidores codebase-memory, dart e apoio-local do .claude.json; os quatro
  agentes, a regra global, a guarda, os hooks, o manual do mestre e as skills /retro-equipe e
  /objetivo.

  Nada e apagado: os arquivos vao para <pasta .claude>\equipe-removida-<data>-<hora>, e cada
  arquivo alterado ganha uma copia .bak-<data>-<hora> ao lado. Programas (Node.js, Git,
  Python, Ollama, o programa do mapa) e as pastas do Apoio Local e deste repositorio ficam:
  o resumo do fim diz o que sobrou.

  O trabalho e feito em Node (ferramentas\desinstalar.mjs), que a equipe ja usa nos hooks.
#>
& {
    $ErrorActionPreference = 'Stop'
    $pasta = $null
    if ($PSScriptRoot -and (Test-Path -LiteralPath (Join-Path (Join-Path $PSScriptRoot 'ferramentas') 'desinstalar.mjs'))) {
        $pasta = $PSScriptRoot
    } else {
        # Rodado pelo irm: usa a copia de onde a equipe foi instalada (o instalador anota a
        # pasta em equipe-versao.json) ou, sem isso, a da pasta do usuario.
        $pasta = Join-Path $HOME 'claude-equipe-agentes'
        $config = Join-Path $HOME '.claude'
        if ($env:CLAUDE_CONFIG_DIR) { $config = $env:CLAUDE_CONFIG_DIR }
        $versao = Join-Path $config 'equipe-versao.json'
        if (Test-Path -LiteralPath $versao) {
            try {
                $anotada = [string]((Get-Content -LiteralPath $versao -Raw -Encoding UTF8) | ConvertFrom-Json).pasta
                if ($anotada -and (Test-Path -LiteralPath (Join-Path (Join-Path $anotada 'ferramentas') 'desinstalar.mjs'))) { $pasta = $anotada }
            } catch { }
        }
        $git = Get-Command git -ErrorAction SilentlyContinue
        if ($git -and (Test-Path -LiteralPath (Join-Path $pasta '.git'))) {
            Write-Host "Atualizando $pasta..."
            & $git.Source -C $pasta pull --ff-only
            if ($LASTEXITCODE -ne 0) { Write-Host 'Nao deu para atualizar (ha mudancas locais?): sigo com a versao que esta na pasta.' }
        }
    }
    $script = Join-Path (Join-Path $pasta 'ferramentas') 'desinstalar.mjs'
    if (-not (Test-Path -LiteralPath $script)) {
        Write-Host "Nao achei $script."
        Write-Host 'Baixe o repositorio (git clone https://github.com/renangr87/claude-equipe-agentes) e rode o desinstalar.ps1 de dentro dele, ou siga os passos manuais do README (secao Desinstalar).'
        if ($PSScriptRoot) { exit 1 }
        return
    }
    $node = Get-Command node -ErrorAction SilentlyContinue
    if (-not $node) {
        Write-Host 'O Node.js nao foi encontrado. Instale o Node 20 ou mais novo, ou siga os passos manuais do README (secao Desinstalar).'
        if ($PSScriptRoot) { exit 1 }
        return
    }
    & $node.Source $script @args
    # Rodado pelo irm (sem arquivo), sair fecharia a janela do PowerShell de quem chamou.
    if ($PSScriptRoot) { exit $LASTEXITCODE }
} @args
