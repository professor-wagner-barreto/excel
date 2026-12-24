# Curso de Planilhas · WBarreto (material do aluno)

Site publicado pelo GitHub Pages a partir da branch `main` (pasta raiz):
https://professor-wagner-barreto.github.io/excel/

- `index.html`: página do curso. A opção principal é o simulador online; o download do .xlsx fica como reserva.
- `simulador/`: simulador de planilhas no navegador, no padrão do Excel para a Web, com funções em português (separador `;`) e correção automática. O trabalho do aluno fica salvo no `localStorage` do navegador.
  - `simulador/dados/aula1.json` e `aula2.json`: as planilhas do aluno convertidas do .xlsx (gerados fora deste repositório, a partir do mesmo gerador das planilhas).
  - `simulador/vendor/`: HyperFormula 3.5.0 (motor de fórmulas, GPLv3) e Chart.js 4 (gráficos, MIT).
- `arquivos/`: planilhas .xlsx da versão do aluno (Aula 1 e Aula 2).
- `img/`: logo WBarreto e ícone.

Este repositório é público e contém só a versão do aluno. Versão do professor, gabarito e gerador ficam fora dele.

## Licenças

O código do simulador usa o HyperFormula sob a licença GPLv3 (chave `gpl-v3`), por isso o simulador também é distribuído sob a GPLv3. O texto completo está em `simulador/LICENSE`; os avisos e o código-fonte das bibliotecas, em `simulador/vendor/LICENSES.md`.
