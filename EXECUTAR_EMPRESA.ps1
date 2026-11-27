param(
    [string]$Python = 'py',
    [string]$Banco = '',
    [switch]$SomenteVerificar,
    [switch]$SomenteBase,
    [switch]$InicializarComplementos,
    [switch]$InstalarPacotes,
    [int]$Arvores = 500
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$venvPython = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $venvPython)) {
    & $Python -m venv .venv
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar ambiente Python.' }
    $InstalarPacotes = $true
}
if ($InstalarPacotes) {
    & $venvPython -m pip install -r requirements-xgboost.txt
    if ($LASTEXITCODE -ne 0) { throw 'Falha na instalacao dos pacotes.' }
}
$argumentosEmpresa = @('-X', 'utf8', '-u', 'scripts\experimento_empresa.py', '--n-estimators', "$Arvores")
if ($Banco) { $argumentosEmpresa += @('--db', $Banco) }
if ($SomenteVerificar) { $argumentosEmpresa += '--dry-run' }
if ($SomenteBase) { $argumentosEmpresa += '--somente-base' }
if ($InicializarComplementos) { $argumentosEmpresa += '--inicializar-complementos' }
& $venvPython @argumentosEmpresa
if ($LASTEXITCODE -ne 0) { throw 'Falha. Envie o ZIP informado ou o erro do terminal.' }
