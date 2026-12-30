r"""Separa o teste 796 na parte que roda ANTES da migration e na que roda DEPOIS.

O teste le por papel, e cada leitura e uma conexao propria (`\connect`), entao ele
nao pode rodar como um `-f -` unico: `-f -` poe tudo numa transacao so e o
`CREATE DATABASE` do setup nunca fica visivel. Aqui so se divide o arquivo.
"""

import pathlib
import sys

MARCA = ("------------------------------------------------------------------------------\n"
         "-- 2)")

origem = pathlib.Path(sys.argv[1]).read_text()
antes, depois = origem.split(MARCA, 1)
pathlib.Path("/tmp/796_antes.sql").write_text(antes)
pathlib.Path("/tmp/796_depois.sql").write_text("-- 2)" + depois)
