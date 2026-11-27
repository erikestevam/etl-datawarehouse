param(
    [string]$Banco = "$PSScriptRoot\database\tcc_demanda_24_09.db",
    [string]$Extracao = '2026-09-24',
    [string]$Python = 'C:\Users\marke\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
)
$ErrorActionPreference = 'Stop'
$depsColecoes = Join-Path $PSScriptRoot '.tmp\ml_deps'
$env:PYTHONPATH = "$depsColecoes;$env:PYTHONPATH"
& $Python -X utf8 -u "$PSScriptRoot\scripts\treinar_demanda_colecoes.py" --db $Banco --extracao $Extracao
if ($LASTEXITCODE -ne 0) { throw "Treino falhou: codigo $LASTEXITCODE" }
