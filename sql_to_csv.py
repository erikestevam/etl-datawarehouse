#!/usr/bin/env python3
"""
Converte todos os arquivos SQL da pasta do script/executável em CSVs.

Os arquivos gerados são salvos na pasta ``data-csv`` no mesmo diretório.
"""

from __future__ import annotations

import argparse
import csv
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, Iterable, List, Optional, Tuple


INSERT_RE = re.compile(
    r"^INSERT\s+INTO\s+([`\"\[]?[A-Za-z0-9_$]+[`\"\]]?)\s*\((.*?)\)\s*VALUES\s*\((.*)\)\s*;\s*$",
    re.IGNORECASE | re.DOTALL,
)


def normalize_identifier(identifier: str) -> str:
    ident = identifier.strip()
    if (ident.startswith("`") and ident.endswith("`")) or (
        ident.startswith('"') and ident.endswith('"')
    ):
        return ident[1:-1]
    if ident.startswith("[") and ident.endswith("]"):
        return ident[1:-1]
    return ident


def split_sql_list(sql_fragment: str) -> List[str]:
    values: List[str] = []
    buffer: List[str] = []
    in_quote = False
    i = 0
    length = len(sql_fragment)

    while i < length:
        ch = sql_fragment[i]

        if ch == "'":
            if in_quote and i + 1 < length and sql_fragment[i + 1] == "'":
                buffer.append("'")
                i += 2
                continue
            in_quote = not in_quote
            i += 1
            continue

        if ch == "," and not in_quote:
            values.append("".join(buffer).strip())
            buffer = []
        else:
            buffer.append(ch)
        i += 1

    if buffer:
        values.append("".join(buffer).strip())

    return values


def parse_sql_value(value: str) -> Optional[str]:
    upper = value.upper()
    if upper == "NULL":
        return None

    if value.startswith("'") and value.endswith("'"):
        inner = value[1:-1].replace("''", "'")
        return inner

    # Mantemos número/datetime/etc como string para preservar dump original.
    return value


@dataclass
class TableWriter:
    table: str
    columns: List[str]
    csv_path: Path
    handle: object
    writer: csv.writer
    rows: int = 0

    def write_row(self, row: List[Optional[str]]) -> None:
        self.writer.writerow(row)
        self.rows += 1

    def close(self) -> None:
        self.handle.close()


class SqlToCsvConverter:
    def __init__(self, output_dir: Path, encoding: str = "latin-1"):
        self.output_dir = output_dir
        self.encoding = encoding
        self.table_writers: Dict[str, TableWriter] = {}

    def _create_writer(self, table: str, columns: List[str]) -> TableWriter:
        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", table)
        csv_path = self.output_dir / f"{safe_name}.csv"
        handle = csv_path.open("w", newline="", encoding="utf-8")
        writer = csv.writer(handle)
        writer.writerow(columns)
        tw = TableWriter(table=table, columns=columns, csv_path=csv_path, handle=handle, writer=writer)
        self.table_writers[table] = tw
        return tw

    def _get_or_create_writer(self, table: str, columns: List[str]) -> TableWriter:
        existing = self.table_writers.get(table)
        if existing:
            if existing.columns != columns:
                raise ValueError(
                    f"Tabela {table}: colunas mudaram no meio do arquivo. "
                    f"Esperado={existing.columns} recebido={columns}"
                )
            return existing
        return self._create_writer(table, columns)

    def parse_insert(self, statement: str) -> Optional[Tuple[str, List[str], List[Optional[str]]]]:
        match = INSERT_RE.match(statement.strip())
        if not match:
            return None

        raw_table, raw_columns, raw_values = match.groups()
        table = normalize_identifier(raw_table)
        columns = [normalize_identifier(c) for c in split_sql_list(raw_columns)]
        value_tokens = split_sql_list(raw_values)
        values = [parse_sql_value(v) for v in value_tokens]

        if len(columns) != len(values):
            raise ValueError(
                f"Tabela {table}: quantidade de colunas ({len(columns)}) "
                f"diferente da quantidade de valores ({len(values)})."
            )

        return table, columns, values

    def convert(self, input_files: Iterable[Path]) -> None:
        self.output_dir.mkdir(parents=True, exist_ok=True)

        line_count = 0
        parsed_rows = 0
        ignored_lines = 0
        processed_files = 0

        try:
            for input_sql in input_files:
                processed_files += 1
                print(f"[arquivo] Processando: {input_sql.name}")

                with input_sql.open("r", encoding=self.encoding, errors="replace") as f:
                    for raw_line in f:
                        line_count += 1
                        line = raw_line.strip()

                        if not line:
                            continue
                        if not line.upper().startswith("INSERT INTO"):
                            ignored_lines += 1
                            continue

                        parsed = self.parse_insert(line)
                        if not parsed:
                            ignored_lines += 1
                            continue

                        table, columns, values = parsed
                        writer = self._get_or_create_writer(table, columns)
                        writer.write_row(values)
                        parsed_rows += 1

                        if parsed_rows % 200_000 == 0:
                            print(f"[progresso] {parsed_rows:,} linhas de INSERT processadas...")
        finally:
            for tw in self.table_writers.values():
                tw.close()

        print("\n=== Conversão concluída ===")
        print(f"Arquivos SQL processados: {processed_files}")
        print(f"Tabelas exportadas: {len(self.table_writers)}")
        print(f"INSERTs processados: {parsed_rows:,}")
        print(f"Linhas ignoradas (não INSERT): {ignored_lines:,}")
        print(f"Linhas lidas total: {line_count:,}")
        print(f"CSV em: {self.output_dir}")
        print("\nTop 10 tabelas por volume:")
        top_tables = sorted(self.table_writers.values(), key=lambda tw: tw.rows, reverse=True)[:10]
        for tw in top_tables:
            print(f" - {tw.table}: {tw.rows:,} linhas -> {tw.csv_path.name}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Converte os arquivos .sql da pasta atual em CSVs (1 arquivo por tabela)."
    )
    parser.add_argument(
        "--encoding",
        default="latin-1",
        help="Encoding do dump SQL (padrão: latin-1). Ex.: utf-8, cp1252",
    )
    return parser.parse_args()


def application_directory() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parent


def main() -> None:
    args = parse_args()
    base_dir = application_directory()
    input_files = sorted(base_dir.glob("*.sql"))

    if not input_files:
        print(f"Nenhum arquivo .sql encontrado em: {base_dir}")
        return

    output_dir = base_dir / "data-csv"
    converter = SqlToCsvConverter(output_dir=output_dir, encoding=args.encoding)
    converter.convert(input_files)


if __name__ == "__main__":
    main()
