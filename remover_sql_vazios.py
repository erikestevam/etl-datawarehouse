from __future__ import annotations

from pathlib import Path


def remover_sql_vazios(pasta: Path) -> tuple[list[Path], list[tuple[Path, OSError]]]:
    """Remove arquivos .sql vazios (0 bytes ou apenas caracteres em branco)."""
    removidos: list[Path] = []
    erros: list[tuple[Path, OSError]] = []

    for arquivo in sorted(pasta.iterdir(), key=lambda item: item.name.casefold()):
        if not arquivo.is_file() or arquivo.suffix.casefold() != ".sql":
            continue

        try:
            if arquivo.read_bytes().strip():
                continue
            arquivo.unlink()
            removidos.append(arquivo)
        except OSError as erro:
            erros.append((arquivo, erro))

    return removidos, erros


def main() -> int:
    pasta = Path(__file__).resolve().parent
    removidos, erros = remover_sql_vazios(pasta)

    print(f"Arquivos SQL vazios excluidos: {len(removidos)}")
    for arquivo in removidos:
        print(f"  - {arquivo.name}")

    if erros:
        print(f"Erros encontrados: {len(erros)}")
        for arquivo, erro in erros:
            print(f"  ! {arquivo.name}: {erro}")
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
