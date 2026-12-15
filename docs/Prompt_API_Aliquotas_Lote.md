# Prompt — Back-end da Atualização de Alíquotas em Lote (QS API)

> Copie tudo abaixo da linha e cole no assistente que vai trabalhar no projeto da **QS API**.

---

Você vai implementar, na QS API, o back-end da tela **Fiscal → Atualizar Alíquotas em Lote** do QSERPx (transação `FIS001`). O front-end já está pronto e chama as rotas abaixo com exatamente esses nomes de campo; não mude o contrato.

## Antes de escrever código

1. Estude o projeto e siga os padrões que já existem: estrutura de controllers/serviços/repositórios, acesso ao banco, autenticação JWT, leitura de `codigoEmpresa`, validação de permissão por transação e formato de erro.
2. Localize e reutilize:
   - a gravação no **`Historico_Alteracoes`** (já existe a rota `GET /api/v1/historico-alteracoes`; procure a rotina equivalente à `Histórico.GravaDadosAlteradosConsultas(CodigoTransacao, ChaveRegistro, ValorNovo, ValorAntigo, NomeCampo)` do QSERP/Access);
   - o contador de número de transação em **`Empresas`** (equivalente à `Histórico.ObterNumeroTransacao()`);
   - a tabela de trabalho **`Arq_Trabalho`** e como ela é usada na Nota de Ajuste ("Selecionar notas Ref"). Veja as colunas dela antes de decidir como guardar a prévia.
3. Confira no banco os **nomes reais** das tabelas e colunas listadas na seção "Tabelas e impostos". Se algo não bater, me mostre o que encontrou antes de seguir.
4. Faça funcionar no banco que a API usa (SQL Server e/ou PostgreSQL, se a API suportar os dois).

## Regras gerais

- Todas as rotas: `Authorization: Bearer`, `codigoEmpresa` na query, JSON em camelCase.
- Erro: HTTP 4xx/5xx com corpo `{ "message": "texto para o usuário" }`.
- Permissão: `POST /previa`, `POST /aplicar` e `POST /lotes/{n}/estornar` devolvem **403** se o usuário não tiver a transação `FIS001`.
- **Nunca** monte SQL com nome de tabela/coluna vindo do corpo da requisição. O corpo só traz `idDestino`; o back resolve tabela/coluna a partir do resultado do SELECT de destinos do imposto (whitelist) e recusa (400) qualquer `idDestino` que não esteja lá. Valores sempre por parâmetro.
- **Não alterar documentos** (NF, recebimento, pedido, orçamento): só os cadastros listados abaixo.
- A alíquota nova **substitui** a atual (não há somar/multiplicar). Para zerar, vem `0`. Validar `0 ≤ valor ≤ 100`.
- Usar `Codigo_Transacao = 'FIS001'` em todo o histórico.

## Rota 1 — listar as tabelas que têm o imposto

`GET /api/v1/aliquotas-lote/destinos?codigoEmpresa=1&imposto=PIS`

`imposto` ∈ `ICMS`, `ICMS_INTER`, `ICMS_ST`, `ICMS_IMPORTACAO`, `ICMS_SIMPLES`, `FCP`, `IPI`, `PIS`, `COFINS`, `IBS`, `CBS`, `IS` (outro valor → 400).

A API faz um **SELECT** e devolve as **tabelas/colunas que contêm aquele imposto**. Implementação sugerida:

- Consultar `INFORMATION_SCHEMA.COLUMNS` restrito à whitelist de tabelas da seção "Tabelas e impostos", só colunas numéricas, com um padrão de nome por imposto (ex.: PIS → colunas com `pis`; ICMS → `icms` sem `inter`, `st`, `importacao`, `simples`, `fcp`), excluindo colunas de código: `cst`, `csosn`, `cbenef`, `enquadramento`, `codigo`, `receita`, `modo`, `tipo`.
- Se o padrão por nome não for confiável no banco real, use um mapa fixo imposto → (tabela, coluna) numa classe/arquivo de configuração. O importante é que a resposta e a validação usem a mesma fonte.
- `camposChave`: chave primária da tabela (`INFORMATION_SCHEMA.KEY_COLUMN_USAGE` / constraints), sem `codigo_empresa` quando a tabela já é filtrada por empresa.
- `filtrosAceitos`, derivado das colunas-chave: `codigo_estado` → `UF_ORIGEM` e/ou `UF_DESTINO`; `codigo_material` → `MATERIAL` e `NCM` (NCM via `Materiais.codigo_cf` ou equivalente); `codigo_cf` → `NCM`; `codigo_cliente` → `CLIENTE`; `codigo_fornecedor` → `FORNECEDOR`.
- `tabelaDescricao` / `campoDescricao`: nome amigável (dicionário no back; se não houver, use o nome físico).
- `marcadoPorPadrao`: `true` para o campo principal do imposto em cada tabela; `false` para variações (retenção, importação, ST, diferenciada, abatimento) e cadastros de cliente/fornecedor.
- `idDestino`: `"TABELA.coluna"`.
- Pode guardar o resultado em cache (por imposto).

Resposta:

```json
[
  {
    "idDestino": "Materiais_Tributacao_UF.aliquota_icms",
    "tabela": "Materiais_Tributacao_UF",
    "tabelaDescricao": "Tributação do Material – UF",
    "campo": "aliquota_icms",
    "campoDescricao": "Alíquota ICMS",
    "camposChave": ["codigo_material", "codigo_estado"],
    "filtrosAceitos": ["UF_DESTINO", "NCM", "MATERIAL"],
    "marcadoPorPadrao": true
  }
]
```

## Rota 2 — prévia

`POST /api/v1/aliquotas-lote/previa?codigoEmpresa=1`

```json
{
  "imposto": "ICMS",
  "valor": 16.2,
  "somenteAliquotaAtual": 18,
  "destinos": ["Estados.aliquota_icms", "Materiais_Tributacao_UF.aliquota_icms"],
  "filtros": { "ufOrigem": "SP", "ufDestino": "SP", "ncm": "7318", "codigoMaterial": "", "codigoCliente": "", "codigoFornecedor": "" },
  "motivo": "Redução ICMS 2029"
}
```

- Validar `destinos` contra a rota 1 do mesmo imposto.
- Para cada destino: ler os registros aplicando **só os filtros que aquela tabela aceita** (`ncm` é prefixo), e `somenteAliquotaAtual` quando vier preenchido (`coluna = valor`).
- Não devolver registros em que o valor atual já é igual ao novo.
- Gravar as linhas na **`Arq_Trabalho`** (do usuário logado), substituindo a prévia anterior dele, e gerar um `idPrevia`. Guardar o suficiente para aplicar depois: destino, chave do registro, valor atual e valor novo.
- `registroDescricao`: texto curto do registro (ex.: `"SP • 000123 – PARAFUSO 3/8"`, buscando a descrição do material/cliente/fornecedor quando houver).
- ICMS em `Materiais_Tributacao_UF`: preencher `aliquotaEstado` (alíquota ICMS do `Estados` daquela UF) e `difereDoEstado = valorAtual != aliquotaEstado`.

Resposta:

```json
{
  "idPrevia": "abc123",
  "totalRegistros": 245,
  "totaisPorTabela": [
    { "idDestino": "Materiais_Tributacao_UF.aliquota_icms", "tabelaDescricao": "Tributação do Material – UF", "campoDescricao": "Alíquota ICMS", "quantidade": 244 }
  ],
  "itens": [
    {
      "idItem": 1,
      "idDestino": "Materiais_Tributacao_UF.aliquota_icms",
      "tabela": "Materiais_Tributacao_UF",
      "tabelaDescricao": "Tributação do Material – UF",
      "campo": "aliquota_icms",
      "campoDescricao": "Alíquota ICMS",
      "chave": { "codigo_material": "000123", "codigo_estado": "SP" },
      "registroDescricao": "SP • 000123 – PARAFUSO 3/8",
      "ncm": "73181500",
      "valorAtual": 18,
      "valorNovo": 16.2,
      "difereDoEstado": false,
      "aliquotaEstado": 18
    }
  ],
  "avisos": []
}
```

`idItem` = id da linha na `Arq_Trabalho`.

## Rota 3 — aplicar (alterar)

`POST /api/v1/aliquotas-lote/aplicar?codigoEmpresa=1` — mesmo corpo da prévia + `"idPrevia"` e `"itensExcluidos": [12, 57]` (linhas que o usuário desmarcou).

Tudo numa **única transação** de banco (tudo ou nada):

1. Ler as linhas do `idPrevia` do usuário na `Arq_Trabalho`, menos `itensExcluidos`. Prévia inexistente ou de outro usuário → **409** `"Prévia expirada. Gere a prévia novamente."`.
2. Revalidar `destinos` (rota 1) e `0 ≤ valorNovo ≤ 100`.
3. Para cada linha, conferir que o valor gravado hoje ainda é o `valorAtual` da prévia; se algum mudou → rollback e **409** `"Os dados mudaram depois da prévia. Gere a prévia novamente."`.
4. `UPDATE` da coluna com o valor novo, filtrando pela chave completa do registro.
5. Número do lote = contador de transação de `Empresas`.
6. Histórico (`Historico_Alteracoes`, `Codigo_Transacao = 'FIS001'`):
   - **cabeçalho** (1 por lote): `Nome_Campo = 'LOTE'`, `Chave_Registro = 'LOTE=123|ALT|IMPOSTO=ICMS|VALOR=16,20|QTD=245'`, `Valor_Novo = motivo` (até 50), `Valor_Antigo` vazio;
   - **uma linha por registro alterado**: `Nome_Campo = <coluna>` (ex.: `aliquota_icms`), `Chave_Registro = 'LOTE=123|ALT|TAB=Materiais_Tributacao_UF|codigo_material=000123|codigo_estado=SP'`, `Valor_Antigo` / `Valor_Novo` = alíquota antes/depois.
   - Limites: `Chave_Registro` ≤ 255, `Nome_Campo` ≤ 30, `Valor_*` ≤ 50. Por isso a tabela vai na chave.
7. Limpar a prévia da `Arq_Trabalho`.

Resposta: `{ "numeroLote": 123, "qtdRegistros": 243, "totaisPorTabela": [ ... ] }`

## Rota 4 — listar lotes

`GET /api/v1/aliquotas-lote/lotes?codigoEmpresa=1&dataInicio=2026-01-01&dataFim=2026-12-31&imposto=ICMS&situacao=APLICADO` (filtros opcionais)

- Cabeçalhos de aplicação: `Codigo_Transacao = 'FIS001' AND Nome_Campo = 'LOTE' AND Chave_Registro LIKE 'LOTE=%|ALT|%'`.
- `situacao = 'ESTORNADO'` quando existir um cabeçalho com `|EST=<numeroLote>|`; nesse caso preencher `numeroLoteEstorno` e `motivoEstorno`.
- Ordenar por `numeroLote` decrescente.

```json
[
  {
    "numeroLote": 123, "data": "2026-11-10", "hora": "09:42", "codigoUsuario": "FISCAL",
    "imposto": "ICMS", "valor": 16.2, "motivo": "Redução ICMS 2029", "qtdRegistros": 243,
    "situacao": "APLICADO", "numeroLoteEstorno": null, "motivoEstorno": null
  }
]
```

## Rota 5 — itens do lote

`GET /api/v1/aliquotas-lote/lotes/{numeroLote}/itens?codigoEmpresa=1`

- Linhas com `Chave_Registro LIKE 'LOTE={n}|ALT|TAB=%'` (o `|` depois do número evita que o lote 12 pegue o 123).
- Interpretar a chave (`TAB=` + pares `coluna=valor`) e devolver também `valorAtual`, lendo o valor gravado hoje na tabela.

```json
[
  {
    "tabela": "Materiais_Tributacao_UF", "tabelaDescricao": "Tributação do Material – UF",
    "campo": "aliquota_icms", "campoDescricao": "Alíquota ICMS",
    "chave": { "codigo_material": "000123", "codigo_estado": "SP" },
    "registroDescricao": "SP • 000123 – PARAFUSO 3/8",
    "valorAntigo": 18, "valorNovo": 16.2, "valorAtual": 16.2
  }
]
```

## Rota 6 — estornar (desfazer)

`POST /api/v1/aliquotas-lote/lotes/{numeroLote}/estornar?codigoEmpresa=1` — corpo `{ "motivo": "Aplicado no estado errado" }` (obrigatório, até 50).

Tudo numa **única transação**:

1. Lote inexistente → 404. Já estornado (existe cabeçalho com `|EST={n}|`) → **409** `"Lote já estornado."`.
2. Novo número de lote (contador de `Empresas`).
3. Para cada linha do lote (rota 5), validando tabela/coluna contra a whitelist:
   - se o valor gravado hoje **ainda é** o `Valor_Novo` do lote → `UPDATE` de volta para o `Valor_Antigo` e grava o histórico do estorno;
   - senão → **não mexe** e coloca em `divergencias`.
4. Histórico do estorno:
   - cabeçalho: `Nome_Campo = 'LOTE'`, `Chave_Registro = 'LOTE=130|EST=123|IMPOSTO=ICMS|QTD=242'`, `Valor_Novo = motivo do estorno`;
   - por registro: `Chave_Registro = 'LOTE=130|EST=123|TAB=<tabela>|<chave>'`, `Nome_Campo = <coluna>`, `Valor_Antigo` = alíquota do lote 123, `Valor_Novo` = alíquota devolvida.

Resposta:

```json
{
  "numeroLoteEstorno": 130,
  "qtdEstornados": 242,
  "divergencias": [
    {
      "tabela": "Materiais_Tributacao_UF", "tabelaDescricao": "Tributação do Material – UF",
      "campo": "aliquota_icms", "campoDescricao": "Alíquota ICMS",
      "chave": { "codigo_material": "000245", "codigo_estado": "SP" },
      "registroDescricao": "SP • 000245 – PORCA M10",
      "valorAntigo": 18, "valorNovo": 16.2, "valorAtual": 12
    }
  ]
}
```

## Tabelas e impostos (whitelist)

| Tabela | Impostos com alíquota |
|---|---|
| Empresas | PIS, COFINS (normal, diferenciada, importação, ST, retenção, abatimento), crédito de ICMS do Simples, IBS, CBS, IS |
| Empresas_Simples | ICMS do Simples |
| Estados | ICMS, ICMS interestadual, ICMS-ST, FCP |
| Estados_Trib_Inter | ICMS de importação |
| Materiais_Tributacao | ICMS, IPI, PIS, COFINS, IBS, CBS, IS |
| Materiais_Tributacao_UF / Mater_Trib_UF | ICMS, ICMS-ST (redução), FCP, ICMS interestadual |
| Classificacao_Fiscal (NCM) | IPI, retenção de PIS/COFINS |
| Natureza_Operacao | ICMS sobre frete, IPI |
| Natureza_Operacao_CF | IBS, CBS, IS |
| Servicos | PIS, COFINS, IBS, CBS, IS |
| Clientes | ICMS-ST, PIS/COFINS ST, concessão de ICMS, Simples |
| Clientes_Produtos | IPI |
| Fornecedores | Simples |
| Materiais_Fornec / Materiais_Fornec_Precos | ICMS, IPI |
| Tributacao_Cbenef | ICMS |

Mapa imposto → onde procurar:

- `ICMS`: Estados, Materiais_Tributacao, Materiais_Tributacao_UF, Natureza_Operacao (frete), Clientes (concessão), Materiais_Fornec, Tributacao_Cbenef
- `ICMS_INTER`: Estados, Materiais_Tributacao_UF
- `ICMS_ST`: Estados, Materiais_Tributacao_UF (redução), Clientes
- `ICMS_IMPORTACAO`: Estados_Trib_Inter
- `ICMS_SIMPLES`: Empresas_Simples, Empresas (crédito), Clientes, Fornecedores
- `FCP`: Estados, Materiais_Tributacao_UF
- `IPI`: Materiais_Tributacao, Classificacao_Fiscal, Natureza_Operacao, Clientes_Produtos, Materiais_Fornec
- `PIS` / `COFINS`: Empresas (todas as variações), Materiais_Tributacao, Servicos, Classificacao_Fiscal (retenção), Clientes (ST)
- `IBS` / `CBS` / `IS`: Empresas, Materiais_Tributacao, Servicos, Natureza_Operacao_CF

**Fora do escopo** (são códigos, não alíquotas): colunas de CST, CSOSN, cBenef, enquadramento IPI, desoneração, código de receita, modo de cálculo do DIFAL, e as tabelas `Classificacao_Tributaria_IBS_CBS`, `Classificacao_Tributaria_IS`, `Situacao_Tributaria_CBS_IBS`, `Situacao_Tributaria_IS`.

ICMS: `Estados` e `Materiais_Tributacao_UF` devem vir com `marcadoPorPadrao = true`, porque o cálculo lê primeiro o material por UF.

## Entregáveis

1. Controller + serviço + acesso a dados das 6 rotas, no padrão do projeto.
2. DTOs com os nomes de campo exatamente como acima.
3. Testes (ou um roteiro de teste manual) cobrindo:
   - `/destinos` de cada imposto, sem colunas de código;
   - `idDestino` fora da whitelist → 400;
   - prévia com cada filtro e com `somenteAliquotaAtual`;
   - aplicar com `itensExcluidos` → só as linhas marcadas mudam, e o histórico tem cabeçalho + 1 linha por registro;
   - erro no meio do aplicar → nada gravado (rollback);
   - estornar → volta os valores, registro alterado depois do lote vai para `divergencias`, segundo estorno → 409;
   - lote 12 não mistura itens com o lote 123.
4. Um resumo do que encontrou no banco (nomes reais de tabela/coluna, estrutura da `Arq_Trabalho`) e de qualquer ponto em que precisou fugir deste contrato.
