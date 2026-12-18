/* Funções mais usadas, com sintaxe e descrição em português (usadas no autocompletar e em Inserir Função). */
(function () {
  'use strict';
  const F = [
    // Matemática
    ['SOMA', 'núm1; [núm2]; ...', 'Soma todos os números de um intervalo.', 'Matemática e Trigonometria'],
    ['SOMASE', 'intervalo; critérios; [intervalo_soma]', 'Soma as células que atendem a um critério.', 'Matemática e Trigonometria'],
    ['SOMASES', 'intervalo_soma; intervalo_critérios1; critérios1; ...', 'Soma as células que atendem a vários critérios.', 'Matemática e Trigonometria'],
    ['SOMARPRODUTO', 'matriz1; [matriz2]; ...', 'Multiplica os intervalos item a item e soma os produtos.', 'Matemática e Trigonometria'],
    ['SUBTOTAL', 'núm_função; ref1; ...', 'Total de uma lista que ignora as linhas ocultas pelo filtro (9 = soma, 1 = média, 3 = contagem).', 'Matemática e Trigonometria'],
    ['ARRED', 'núm; núm_dígitos', 'Arredonda um número para o número de casas decimais indicado.', 'Matemática e Trigonometria'],
    ['ARREDONDAR.PARA.CIMA', 'núm; núm_dígitos', 'Arredonda para cima.', 'Matemática e Trigonometria'],
    ['ARREDONDAR.PARA.BAIXO', 'núm; núm_dígitos', 'Arredonda para baixo.', 'Matemática e Trigonometria'],
    ['ABS', 'núm', 'Valor absoluto (sem sinal).', 'Matemática e Trigonometria'],
    ['INT', 'núm', 'Arredonda para baixo até o inteiro mais próximo.', 'Matemática e Trigonometria'],
    ['MOD', 'núm; divisor', 'Resto de uma divisão.', 'Matemática e Trigonometria'],
    ['POTÊNCIA', 'núm; potência', 'Eleva um número a uma potência.', 'Matemática e Trigonometria'],
    ['RAIZ', 'núm', 'Raiz quadrada.', 'Matemática e Trigonometria'],
    ['ALEATÓRIOENTRE', 'inferior; superior', 'Número inteiro aleatório entre dois valores.', 'Matemática e Trigonometria'],
    // Estatística
    ['MÉDIA', 'núm1; [núm2]; ...', 'Média aritmética.', 'Estatística'],
    ['MÉDIASE', 'intervalo; critérios; [intervalo_média]', 'Média das células que atendem a um critério.', 'Estatística'],
    ['MÁXIMO', 'núm1; [núm2]; ...', 'Maior valor.', 'Estatística'],
    ['MÍNIMO', 'núm1; [núm2]; ...', 'Menor valor.', 'Estatística'],
    ['MÁXIMOSES', 'intervalo_máximo; intervalo_critérios1; critérios1; ...', 'Maior valor entre as células que atendem aos critérios.', 'Estatística'],
    ['MÍNIMOSES', 'intervalo_mínimo; intervalo_critérios1; critérios1; ...', 'Menor valor entre as células que atendem aos critérios.', 'Estatística'],
    ['CONT.NÚM', 'valor1; [valor2]; ...', 'Conta as células com números.', 'Estatística'],
    ['CONT.VALORES', 'valor1; [valor2]; ...', 'Conta as células que não estão vazias.', 'Estatística'],
    ['CONTAR.VAZIO', 'intervalo', 'Conta as células vazias.', 'Estatística'],
    ['CONT.SE', 'intervalo; critérios', 'Conta as células que atendem a um critério.', 'Estatística'],
    ['CONT.SES', 'intervalo_critérios1; critérios1; ...', 'Conta as células que atendem a vários critérios.', 'Estatística'],
    ['MED', 'núm1; [núm2]; ...', 'Mediana (valor do meio).', 'Estatística'],
    ['MAIOR', 'matriz; k', 'O k-ésimo maior valor.', 'Estatística'],
    ['MENOR', 'matriz; k', 'O k-ésimo menor valor.', 'Estatística'],
    // Lógica
    ['SE', 'teste_lógico; [valor_se_verdadeiro]; [valor_se_falso]', 'Retorna um valor se a condição for verdadeira e outro se for falsa.', 'Lógica'],
    ['SES', 'teste_lógico1; valor_se_verdadeiro1; ...', 'Testa várias condições e retorna o valor da primeira verdadeira.', 'Lógica'],
    ['E', 'lógico1; [lógico2]; ...', 'VERDADEIRO se todas as condições forem verdadeiras.', 'Lógica'],
    ['OU', 'lógico1; [lógico2]; ...', 'VERDADEIRO se pelo menos uma condição for verdadeira.', 'Lógica'],
    ['NÃO', 'lógico', 'Inverte VERDADEIRO e FALSO.', 'Lógica'],
    ['SEERRO', 'valor; valor_se_erro', 'Retorna outro valor se a fórmula der erro.', 'Lógica'],
    ['SENÃODISP', 'valor; valor_se_nd', 'Retorna outro valor se o resultado for #N/D.', 'Lógica'],
    ['VERDADEIRO', '', 'O valor lógico VERDADEIRO.', 'Lógica'],
    ['FALSO', '', 'O valor lógico FALSO.', 'Lógica'],
    // Pesquisa
    ['PROCV', 'valor_procurado; matriz_tabela; núm_índice_coluna; [procurar_intervalo]', 'Procura um valor na 1ª coluna da tabela e retorna o valor de outra coluna da mesma linha. Use FALSO para correspondência exata.', 'Pesquisa e Referência'],
    ['PROCX', 'pesquisa_valor; pesquisa_matriz; matriz_retorno; [se_não_encontrada]; [modo_correspondência]; [modo_pesquisa]', 'Procura um valor e retorna o item correspondente de outro intervalo (pode buscar para a esquerda).', 'Pesquisa e Referência'],
    ['PROCH', 'valor_procurado; matriz_tabela; núm_índice_lin; [procurar_intervalo]', 'Como o PROCV, mas procura na 1ª linha.', 'Pesquisa e Referência'],
    ['ÍNDICE', 'matriz; núm_linha; [núm_coluna]', 'Retorna o valor de uma posição do intervalo.', 'Pesquisa e Referência'],
    ['CORRESP', 'valor_procurado; matriz_procurada; [tipo_correspondência]', 'Retorna a posição de um valor no intervalo.', 'Pesquisa e Referência'],
    ['TRANSPOR', 'matriz', 'Troca linhas por colunas. O resultado se espalha pelas células vizinhas.', 'Pesquisa e Referência'],
    ['ESCOLHER', 'núm_índice; valor1; [valor2]; ...', 'Escolhe um valor de uma lista pela posição.', 'Pesquisa e Referência'],
    ['LIN', '[ref]', 'Número da linha.', 'Pesquisa e Referência'],
    ['COL', '[ref]', 'Número da coluna.', 'Pesquisa e Referência'],
    // Texto
    ['ESQUERDA', 'texto; [núm_caract]', 'Primeiros caracteres de um texto.', 'Texto'],
    ['DIREITA', 'texto; [núm_caract]', 'Últimos caracteres de um texto.', 'Texto'],
    ['EXT.TEXTO', 'texto; núm_inicial; núm_caract', 'Caracteres do meio de um texto.', 'Texto'],
    ['NÚM.CARACT', 'texto', 'Quantidade de caracteres.', 'Texto'],
    ['LOCALIZAR', 'texto_procurado; no_texto; [núm_inicial]', 'Posição de um texto dentro de outro (não diferencia maiúsculas).', 'Texto'],
    ['PROCURAR', 'texto_procurado; no_texto; [núm_inicial]', 'Posição de um texto dentro de outro (diferencia maiúsculas).', 'Texto'],
    ['ARRUMAR', 'texto', 'Remove os espaços do início, do fim e os repetidos no meio.', 'Texto'],
    ['MAIÚSCULA', 'texto', 'Converte para MAIÚSCULAS.', 'Texto'],
    ['MINÚSCULA', 'texto', 'Converte para minúsculas.', 'Texto'],
    ['PRI.MAIÚSCULA', 'texto', 'Primeira Letra De Cada Palavra Em Maiúscula.', 'Texto'],
    ['CONCATENAR', 'texto1; [texto2]; ...', 'Junta vários textos.', 'Texto'],
    ['UNIRTEXTO', 'delimitador; ignorar_vazio; texto1; ...', 'Junta textos com um separador.', 'Texto'],
    ['TEXTO', 'valor; formato_texto', 'Formata um número como texto.', 'Texto'],
    ['VALOR', 'texto', 'Converte texto em número.', 'Texto'],
    ['SUBSTITUIR', 'texto; texto_antigo; novo_texto; [núm_da_ocorrência]', 'Troca um trecho de texto por outro.', 'Texto'],
    ['REPT', 'texto; número_vezes', 'Repete um texto.', 'Texto'],
    ['EXATO', 'texto1; texto2', 'Compara dois textos exatamente.', 'Texto'],
    // Data
    ['HOJE', '', 'Data de hoje.', 'Data e Hora'],
    ['AGORA', '', 'Data e hora atuais.', 'Data e Hora'],
    ['DATA', 'ano; mês; dia', 'Monta uma data.', 'Data e Hora'],
    ['DIA', 'núm_série', 'Dia de uma data.', 'Data e Hora'],
    ['MÊS', 'núm_série', 'Mês de uma data.', 'Data e Hora'],
    ['ANO', 'núm_série', 'Ano de uma data.', 'Data e Hora'],
    ['DIA.DA.SEMANA', 'núm_série; [retornar_tipo]', 'Dia da semana (1 = domingo).', 'Data e Hora'],
    ['DIATRABALHOTOTAL', 'data_inicial; data_final; [feriados]', 'Dias úteis entre duas datas.', 'Data e Hora'],
    // Informação
    ['ÉNÚM', 'valor', 'VERDADEIRO se for número.', 'Informações'],
    ['ÉTEXTO', 'valor', 'VERDADEIRO se for texto.', 'Informações'],
    ['ÉCÉL.VAZIA', 'valor', 'VERDADEIRO se a célula estiver vazia.', 'Informações'],
    ['ÉERRO', 'valor', 'VERDADEIRO se for um erro.', 'Informações'],
    ['ÉFÓRMULA', 'referência', 'VERDADEIRO se a célula tiver fórmula.', 'Informações'],
    ['N', 'valor', 'Converte em número.', 'Informações'],
  ];
  const known = window.SimEngine ? new Set(Object.values(window.SimEngine.FN_PT)) : null;
  window.S.FUNCS = F.filter((f) => !known || known.has(f[0])).map(([n, a, d, cat]) => ({ n, a, d, cat }));
  // completa com as demais funções do motor (sem descrição), para o autocompletar
  if (known) {
    const have = new Set(window.S.FUNCS.map((f) => f.n));
    for (const n of [...known].sort()) if (!have.has(n) && /^[A-ZÀ-Ú]/.test(n) && !/^(SPLIT|VERSION|HF\.)/.test(n)) window.S.FUNCS.push({ n, a: '', d: '', cat: 'Outras' });
  }
})();
