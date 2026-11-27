param([string]$Python = "py", [switch]$SomenteVerificar)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
$venvPython = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $venvPython)) {
    & $Python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar .venv. Verifique a instalacao do Python.' }
}
& $venvPython -m pip install -r requirements-xgboost.txt
if ($LASTEXITCODE -ne 0) { throw 'Falha ao instalar dependencias.' }
if ($SomenteVerificar) {
    & $venvPython -X utf8 -u scripts\executar_experimento.py --dry-run
} else {
    & $venvPython -X utf8 -u scripts\executar_experimento.py
}
if ($LASTEXITCODE -ne 0) { throw 'Execucao interrompida. Envie o ZIP informado ou copie o erro do terminal.' }
