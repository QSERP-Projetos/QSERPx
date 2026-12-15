# Atualização de Alíquotas em Lote — Contrato das APIs

Tela: **Fiscal → Atualizar Alíquotas em Lote** (`src/features/fiscal/pages/AtualizarAliquotasLotePage.tsx`)
Rota: `/fiscal/atualizar-aliquotas-lote` · Transação: **`FIS001`** · Serviço no front: `src/services/aliquotasLoteApi.ts`

Uma tela única: escolhe **imposto → alíquota nova → tabelas atingidas → filtros**, vê a **prévia**, **aplica** numa transação e pode **estornar**, **reverter o estorno** ou **excluir** o lote estornado.

> Contrato alinhado com o back-end em 01/12/2026.
Usos previstos: zerar IPI e PIS/Cofins em 2027, reduzir ICMS 10% ao ano em 2029–2032, atualizar IBS/CBS, mudança de alíquota de um estado.

> O front já está pronto e chama as rotas abaixo. Enquanto o back não existir, ponha `VITE_ALIQUOTAS_LOTE_MOCK=true` no `.env` para a tela usar dados simulados (`src/services/aliquotasLoteMock.ts`).

---

## 1. Resumo das rotas

Todas com `Authorization: Bearer {jwt}` e `codigoEmpresa` na query (o front sempre envia). Erros: HTTP 4xx/5xx com `{ "message": "texto para o usuário" }` — o front mostra `message` no toast.

| # | Método | Rota | Usada em |
|---|---|---|---|
| 1 | GET | `/api/v1/aliquotas-lote/destinos?imposto={IMPOSTO}` | Alterar → ao escolher o imposto |
| 2 | POST | `/api/v1/aliquotas-lote/previa` | Alterar → botão **Prévia** |
| 3 | POST | `/api/v1/aliquotas-lote/aplicar` | Alterar → **Aplicar** (após confirmação) |
| 4 | DELETE | `/api/v1/aliquotas-lote/previa/{idPrevia}` | Alterar → **Cancelar prévia**, **Limpar** e ao sair da tela |
| 5 | GET | `/api/v1/aliquotas-lote/lotes` | Estornar → lista de lotes |
| 6 | GET | `/api/v1/aliquotas-lote/lotes/{numeroLote}/itens` | Estornar → **Ver itens** |
| 7 | POST | `/api/v1/aliquotas-lote/lotes/{numeroLote}/estornar` | Estornar → **Estornar** (lote APLICADO) |
| 8 | POST | `/api/v1/aliquotas-lote/lotes/{numeroLote}/reverter-estorno` | Estornar → **Reverter estorno** (lote ESTORNADO) |
| 9 | DELETE | `/api/v1/aliquotas-lote/lotes/{numeroLote}` | Estornar → **Excluir** (lote ESTORNADO) |

**Ciclo de vida:** prévia (salva no servidor, `idPrevia` negativo em texto) → confirmada vira lote **APLICADO**; cancelada é excluída. APLICADO → **ESTORNADO** (estornar). ESTORNADO → **APLICADO** (reverter estorno) ou **excluído** definitivamente. Lote APLICADO não pode ser excluído (409). Depois de qualquer ação a tela recarrega a lista de lotes.

Permissão: todas as rotas devolvem 403 para usuário sem a transação `FIS001`. Erros de negócio: 400, 403, 404 ou 409 com `{ "message" }`. No front, a tela e o menu só aparecem para quem tem `FIS001` liberada.

---

## 2. Enumerações

**Imposto** (`imposto`) — só os que existem nos cadastros do sistema:

| Código | Tela | Grupo |
|---|---|---|
| `ICMS` | ICMS | Atual |
| `ICMS_INTER` | ICMS interestadual | Atual |
| `ICMS_ST` | ICMS-ST | Atual |
| `ICMS_IMPORTACAO` | ICMS de importação | Atual |
| `ICMS_SIMPLES` | ICMS do Simples | Atual |
| `FCP` | FCP | Atual |
| `IPI` | IPI | Atual |
| `PIS` | PIS | Atual |
| `COFINS` | Cofins | Atual |
| `IBS` | IBS | Reforma tributária |
| `CBS` | CBS | Reforma tributária |
| `IS` | IS | Reforma tributária |

**Alíquota nova** (`valor`): sempre **substitui** a alíquota atual (não há somar/multiplicar). Para zerar, enviar `0`. Aceita de 0 a 100, até 4 casas.

**Filtro** (`filtrosAceitos`): `UF_ORIGEM`, `UF_DESTINO`, `NCM`, `MATERIAL`, `CLIENTE`, `FORNECEDOR`.

**Situação do lote**: `APLICADO`, `ESTORNADO`.

---

## 3. Rotas em detalhe

### 3.1 GET `/destinos?imposto=ICMS`

A API recebe o imposto, **faz um SELECT** e devolve as **tabelas (e campos) que contêm aquele imposto**. Uma mesma tabela pode vir mais de uma vez quando tem vários campos do imposto (ex.: `Empresas` → PIS normal, diferenciada, importação, ST, retenção, abatimento) — cada linha vira uma caixa na tela.

O front monta "Tabelas a alterar" com esse retorno, mostra só os filtros aceitos pelas tabelas marcadas e, ao aplicar, **altera somente as tabelas/campos que ficaram marcados** (vão em `destinos[]`).

Como montar o SELECT: um mapa imposto → (tabela, campo) no back, ou uma consulta ao dicionário do banco (`INFORMATION_SCHEMA.COLUMNS`) filtrada por um padrão de nome de campo por imposto. Em qualquer caso:

- `filtrosAceitos` sai das colunas-chave da tabela: `codigo_estado` → `UF_ORIGEM`/`UF_DESTINO`, `codigo_material` → `MATERIAL` e `NCM`, `codigo_cf` → `NCM`, `codigo_cliente` → `CLIENTE`, `codigo_fornecedor` → `FORNECEDOR`.
- Não devolver campos de **código** (CST, CSOSN, cBenef, enquadramento IPI, código de receita, modo de cálculo do DIFAL) nem as tabelas `Classificacao_Tributaria_IBS_CBS`/`_IS` e `Situacao_Tributaria_CBS_IBS`/`_IS`: são tabelas de CST/cClassTrib, não de alíquota.

```json
[
  {
    "idDestino": "EST.ICMS",
    "tabela": "Estados",
    "tabelaDescricao": "Estados",
    "campo": "aliquota_icms",
    "campoDescricao": "Alíquota ICMS interna",
    "camposChave": ["codigo_estado"],
    "filtrosAceitos": ["UF_ORIGEM"],
    "marcadoPorPadrao": true
  },
  {
    "idDestino": "MTUF.ICMS",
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

- `idDestino` (ex.: `TABELA.campo`) é o que o front devolve em `destinos[]` na prévia e no aplicar. **No aplicar, o back refaz o mesmo SELECT do imposto e só aceita `idDestino` que estiver nele** — nome de tabela/campo nunca vem direto do corpo para o SQL.
- Exemplo do retorno para cada imposto: ver seção 6.

### 3.2 POST `/previa`

Lê os registros das tabelas marcadas com os filtros, calcula o valor novo e grava as linhas na **tabela de trabalho `Arq_Trabalho`** (a mesma usada em Nota de Ajuste – Selecionar notas Ref). Pode substituir a prévia anterior do mesmo usuário.

Corpo:

```json
{
  "imposto": "ICMS",
  "valor": 16.2,
  "somenteAliquotaAtual": 18,
  "destinos": ["EST.ICMS", "MTUF.ICMS"],
  "filtros": { "ufOrigem": "SP", "ufDestino": "SP", "ncm": "7318", "codigoMaterial": "", "codigoCliente": "", "codigoFornecedor": "" },
  "motivo": "Redução ICMS 10% 2029"
}
```

- `valor`: alíquota nova que substitui a atual; `0` para zerar.
- `somenteAliquotaAtual`: `null` quando a caixa "Só onde a alíquota atual for" está desmarcada.
- `filtros`: o front só envia os filtros preenchidos **e** aceitos por alguma tabela marcada. Cada tabela aplica apenas os filtros que aceita. `ncm` pode ser prefixo (ex.: `7318`).
- Não devolver registros em que `valorNovo == valorAtual`.

Retorno:

```json
{
  "idPrevia": "a3f9…",
  "totalRegistros": 245,
  "totaisPorTabela": [
    { "idDestino": "EST.ICMS", "tabelaDescricao": "Estados", "campoDescricao": "Alíquota ICMS interna", "quantidade": 1 },
    { "idDestino": "MTUF.ICMS", "tabelaDescricao": "Tributação do Material – UF", "campoDescricao": "Alíquota ICMS", "quantidade": 244 }
  ],
  "itens": [
    {
      "idItem": 1,
      "idDestino": "MTUF.ICMS",
      "tabela": "Materiais_Tributacao_UF",
      "tabelaDescricao": "Tributação do Material – UF",
      "campo": "aliquota_icms",
      "campoDescricao": "Alíquota ICMS",
      "chave": { "codigo_material": "000123", "codigo_estado": "SP" },
      "registroDescricao": "SP • 000123 – PARAFUSO SEXTAVADO 3/8",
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

- `idItem`: id da linha na `Arq_Trabalho` (o front devolve os desmarcados em `itensExcluidos`).
- `difereDoEstado` / `aliquotaEstado`: só para ICMS em `Materiais_Tributacao_UF` — destaca material com alíquota por UF diferente da alíquota do estado.
- `avisos`: mensagens livres (ex.: "Há registros com alíquota nova fora de 0 a 100. Eles não serão gravados."). Linhas com `valorNovo` fora de 0–100 vêm na lista, mas o front já as deixa desmarcadas e travadas.

### 3.3 POST `/aplicar`

A prévia já guarda imposto, valor, destinos e filtros no servidor; o corpo só confirma:

```json
{ "idPrevia": "-15", "itensExcluidos": [12, 57], "motivo": "Redução ICMS 10% 2029" }
```

- `itensExcluidos`: `idItem` das linhas desmarcadas na grade. `motivo` é opcional.
- **409** = prévia expirada ou dados mudaram depois da prévia → o front mostra a mensagem e o usuário gera a prévia de novo.

Retorno:

```json
{ "numeroLote": 123, "qtdRegistros": 243, "totaisPorTabela": [ … ] }
```

### 3.3.1 DELETE `/previa/{idPrevia}`

Descarta a prévia sem aplicar. O front chama no botão **Cancelar prévia**, no **Limpar** e ao sair da tela com prévia aberta. Gerar uma nova prévia já substitui a anterior do mesmo usuário (não precisa cancelar antes).

Retorno: `{ "qtdExcluidos": 245 }`

### 3.4 GET `/lotes`

Query opcional: `dataInicio`, `dataFim` (`yyyy-mm-dd`), `imposto`, `situacao` (`APLICADO`/`ESTORNADO`). Lê as linhas de cabeçalho (`Nome_Campo = 'LOTE'`) do `Historico_Alteracoes` com `Codigo_Transacao = 'FIS001'` que sejam de **aplicação** (`|ALT|`).

```json
[
  {
    "numeroLote": 123,
    "data": "2026-11-10",
    "hora": "09:42",
    "codigoUsuario": "FISCAL",
    "imposto": "ICMS",
    "valor": 16.2,
    "motivo": "Redução ICMS 10% 2029",
    "qtdRegistros": 243,
    "situacao": "APLICADO",
    "numeroLoteEstorno": null,
    "motivoEstorno": null
  }
]
```

- `situacao = ESTORNADO` quando existe cabeçalho com `EST=<numeroLote>`; nesse caso preencher `numeroLoteEstorno` e `motivoEstorno` (Valor_Novo do cabeçalho do estorno).
- Ordenação sugerida: `numeroLote` decrescente.

### 3.5 GET `/lotes/{numeroLote}/itens`

Linhas de campo do lote (todas as `Chave_Registro` que começam com `LOTE={n}|ALT|TAB=`), campo a campo:

```json
[
  {
    "tabela": "Materiais_Tributacao_UF",
    "tabelaDescricao": "Tributação do Material – UF",
    "campo": "aliquota_icms",
    "campoDescricao": "Alíquota ICMS",
    "chave": { "codigo_material": "000123", "codigo_estado": "SP" },
    "registroDescricao": "SP • 000123 – PARAFUSO SEXTAVADO 3/8",
    "valorAntigo": 20,
    "valorNovo": 18,
    "valorAtual": 18
  }
]
```

`valorAtual` (opcional, recomendado) = valor gravado hoje na tabela; o front destaca em vermelho quando difere de `valorNovo` (foi mudado depois do lote).

### 3.6 POST `/lotes/{numeroLote}/estornar`

Corpo: `{ "motivo": "Alíquota aplicada no estado errado" }` (obrigatório, até 50 caracteres).

Regras (`EstornarLoteAliquotas`):

1. Lote já estornado (existe cabeçalho `EST=<n>`) → 409 `"Lote já estornado."`.
2. Novo número de lote (`Histórico.ObterNumeroTransacao()`).
3. Em **uma transação**: para cada linha do lote, se o valor atual do registro ainda é o `Valor_Novo` do lote → volta ao `Valor_Antigo` e grava o histórico do estorno; senão → **não mexe** e devolve em `divergencias`.

```json
{
  "numeroLoteEstorno": 130,
  "qtdEstornados": 242,
  "divergencias": [
    {
      "tabela": "Materiais_Tributacao_UF", "tabelaDescricao": "Tributação do Material – UF",
      "campo": "aliquota_icms", "campoDescricao": "Alíquota ICMS",
      "chave": { "codigo_material": "000245", "codigo_estado": "SP" },
      "registroDescricao": "SP • 000245 – PORCA AUTOTRAVANTE M10",
      "valorAntigo": 20, "valorNovo": 18, "valorAtual": 12
    }
  ]
}
```

---

### 3.7 POST `/lotes/{numeroLote}/reverter-estorno`

Sem corpo. O lote ESTORNADO volta a **APLICADO**. Retorno:

```json
{ "numeroLoteReversao": 131, "qtdRevertidos": 242, "divergencias": [ … mesmo formato do estorno … ] }
```

Divergências: registros cujo valor atual já não é o que o estorno devolveu; ficam como estão e o front mostra a lista.

### 3.8 DELETE `/lotes/{numeroLote}`

Exclui definitivamente um lote **ESTORNADO** (o front pede confirmação). Em lote APLICADO → **409**. Retorno: `{ "qtdExcluidos": 486 }`.

---

## 4. Gravação no `Historico_Alteracoes`

Tudo pela rotina existente `Histórico.GravaDadosAlteradosConsultas(CodigoTransacao, ChaveRegistro, ValorNovo, ValorAntigo, NomeCampo)` com `CodigoTransacao = 'FIS001'`. Aparece também na tela **Consulta Histórico de Alterações** (`/seguranca/historico-alteracoes`).

- Número do lote: `Histórico.ObterNumeroTransacao()` (contador em `Empresas`).
- Limites: `Chave_Registro` ≤ 255, `Nome_Campo` ≤ 30 (por isso a tabela vai na chave), `Valor_*` ≤ 50.

| Linha | Nome_Campo | Chave_Registro | Valor_Antigo | Valor_Novo |
|---|---|---|---|---|
| Cabeçalho da aplicação (1 por lote) | `LOTE` | `LOTE=123\|ALT\|IMPOSTO=ICMS\|VALOR=16,20\|QTD=245` | — | motivo (≤ 50) |
| Campo alterado (1 por registro/campo) | nome do campo (ex.: `aliquota_icms`) | `LOTE=123\|ALT\|TAB=Materiais_Tributacao_UF\|codigo_material=000123\|codigo_estado=SP` | alíquota antes | alíquota depois |
| Cabeçalho do estorno | `LOTE` | `LOTE=130\|EST=123\|IMPOSTO=ICMS\|QTD=242` | — | motivo do estorno |
| Campo estornado | nome do campo | `LOTE=130\|EST=123\|TAB=Materiais_Tributacao_UF\|codigo_material=000123\|codigo_estado=SP` | alíquota do lote 123 | alíquota devolvida |

Situação do lote: **estornado** se existir cabeçalho com `EST=<lote>`.

---

## 5. Regras de negócio

- **Não altera documentos** (NF, recebimento, pedido, orçamento): eles guardam a alíquota do momento.
- A alíquota nova sempre substitui a atual (0 para zerar); valores entre 0 e 100.
- **ICMS**: atingir `Estados` e `Materiais_Tributacao_UF` juntos (o cálculo lê primeiro o material por UF). Ambos vêm `marcadoPorPadrao = true`; o front avisa se o usuário desmarcar só um. A prévia destaca material com alíquota por UF diferente da do estado.
- Permissão só para perfil fiscal/administrador (transação `FIS001`).
- Sem agendamento: aplica na hora.
- Ao aplicar, altera **somente** as tabelas/campos marcados (`destinos[]`), validados contra o SELECT do imposto — o corpo só traz `idDestino`.

---

## 6. Tabelas por imposto (exemplo do retorno de `/destinos`)

> Tabelas do sistema. Os **nomes de campo são exemplo** (os usados no modo simulado) — o SELECT da API devolve os reais. "Padrão" = sugestão de `marcadoPorPadrao`.

| Imposto | Tabela | Campo (exemplo) | Descrição | Chave | Filtros | Padrão |
|---|---|---|---|---|---|---|
| ICMS | Estados | aliquota_icms | Alíquota ICMS interna | codigo_estado | UF_ORIGEM | ✔ |
| ICMS | Materiais_Tributacao | aliquota_icms | Alíquota ICMS | codigo_material | NCM, MATERIAL | ✔ |
| ICMS | Materiais_Tributacao_UF | aliquota_icms | Alíquota ICMS | codigo_material, codigo_estado | UF_DESTINO, NCM, MATERIAL | ✔ |
| ICMS | Natureza_Operacao | aliquota_icms_frete | ICMS sobre frete | codigo_natureza | — |  |
| ICMS | Clientes | perc_concessao_icms | Concessão de ICMS | codigo_cliente | UF_DESTINO, CLIENTE |  |
| ICMS | Materiais_Fornec | aliquota_icms | Alíquota ICMS do fornecedor | codigo_fornecedor, codigo_material | FORNECEDOR, MATERIAL |  |
| ICMS | Tributacao_Cbenef | aliquota_icms | Alíquota ICMS (cBenef) | codigo_estado, codigo_cbenef | UF_ORIGEM |  |
| ICMS_INTER | Estados | aliquota_icms_inter | Alíquota ICMS interestadual | codigo_estado | UF_ORIGEM | ✔ |
| ICMS_INTER | Materiais_Tributacao_UF | aliquota_icms_inter | Alíquota ICMS interestadual | codigo_material, codigo_estado | UF_DESTINO, NCM, MATERIAL | ✔ |
| ICMS_ST | Estados | aliquota_icms_st | Alíquota ICMS-ST (convênio) | codigo_estado | UF_ORIGEM | ✔ |
| ICMS_ST | Materiais_Tributacao_UF | perc_reducao_icms_st | % redução ICMS-ST | codigo_material, codigo_estado | UF_DESTINO, NCM, MATERIAL | ✔ |
| ICMS_ST | Clientes | aliquota_icms_st | ICMS-ST do cliente | codigo_cliente | UF_DESTINO, CLIENTE |  |
| ICMS_IMPORTACAO | Estados_Trib_Inter | aliquota_icms_importacao | Alíquota ICMS de importação | codigo_estado_origem, codigo_estado_destino | UF_ORIGEM, UF_DESTINO | ✔ |
| ICMS_SIMPLES | Empresas_Simples | aliquota_icms | Alíquota ICMS do Simples | codigo_empresa, faixa | — | ✔ |
| ICMS_SIMPLES | Empresas | perc_credito_icms_simples | Crédito de ICMS do Simples | codigo_empresa | — | ✔ |
| ICMS_SIMPLES | Clientes | aliquota_simples | Alíquota Simples do cliente | codigo_cliente | UF_DESTINO, CLIENTE |  |
| ICMS_SIMPLES | Fornecedores | aliquota_simples | Alíquota Simples do fornecedor | codigo_fornecedor | UF_ORIGEM, FORNECEDOR |  |
| FCP | Estados | perc_fcp | % FCP | codigo_estado | UF_ORIGEM | ✔ |
| FCP | Materiais_Tributacao_UF | perc_adic_icms_fcp | % FCP | codigo_material, codigo_estado | UF_DESTINO, NCM, MATERIAL | ✔ |
| IPI | Materiais_Tributacao | aliquota_ipi | Alíquota IPI | codigo_material | NCM, MATERIAL | ✔ |
| IPI | Classificacao_Fiscal | aliquota_ipi | Alíquota IPI | codigo_cf | NCM | ✔ |
| IPI | Natureza_Operacao | aliquota_ipi | Alíquota IPI | codigo_natureza | — |  |
| IPI | Clientes_Produtos | aliquota_ipi | Alíquota IPI do cliente | codigo_cliente, codigo_material | CLIENTE, MATERIAL |  |
| IPI | Materiais_Fornec | aliquota_ipi | Alíquota IPI do fornecedor | codigo_fornecedor, codigo_material | FORNECEDOR, MATERIAL |  |
| PIS | Empresas | aliquota_pis | Alíquota PIS | codigo_empresa | — | ✔ |
| PIS | Empresas | aliquota_pis_diferenciada | Alíquota PIS diferenciada | codigo_empresa | — |  |
| PIS | Empresas | aliquota_pis_importacao | Alíquota PIS importação | codigo_empresa | — |  |
| PIS | Empresas | aliquota_pis_st | Alíquota PIS ST | codigo_empresa | — |  |
| PIS | Empresas | perc_pis_retencao | % PIS retenção | codigo_empresa | — |  |
| PIS | Empresas | perc_pis_abatimento | % PIS abatimento | codigo_empresa | — |  |
| PIS | Materiais_Tributacao | aliquota_pis | Alíquota PIS | codigo_material | NCM, MATERIAL | ✔ |
| PIS | Servicos | aliquota_pis | Alíquota PIS | codigo_servico | — | ✔ |
| PIS | Classificacao_Fiscal | perc_pis_retencao | % PIS retenção | codigo_cf | NCM |  |
| PIS | Clientes | aliquota_pis_st | PIS ST do cliente | codigo_cliente | UF_DESTINO, CLIENTE |  |
| COFINS | Empresas | aliquota_cofins | Alíquota Cofins | codigo_empresa | — | ✔ |
| COFINS | Empresas | aliquota_cofins_diferenciada | Alíquota Cofins diferenciada | codigo_empresa | — |  |
| COFINS | Empresas | aliquota_cofins_importacao | Alíquota Cofins importação | codigo_empresa | — |  |
| COFINS | Empresas | aliquota_cofins_st | Alíquota Cofins ST | codigo_empresa | — |  |
| COFINS | Empresas | perc_cofins_retencao | % Cofins retenção | codigo_empresa | — |  |
| COFINS | Empresas | perc_cofins_abatimento | % Cofins abatimento | codigo_empresa | — |  |
| COFINS | Materiais_Tributacao | aliquota_cofins | Alíquota Cofins | codigo_material | NCM, MATERIAL | ✔ |
| COFINS | Servicos | aliquota_cofins | Alíquota Cofins | codigo_servico | — | ✔ |
| COFINS | Classificacao_Fiscal | perc_cofins_retencao | % Cofins retenção | codigo_cf | NCM |  |
| COFINS | Clientes | aliquota_cofins_st | Cofins ST do cliente | codigo_cliente | UF_DESTINO, CLIENTE |  |
| IBS | Empresas | aliquota_ibs | Alíquota IBS | codigo_empresa | — | ✔ |
| IBS | Materiais_Tributacao | aliquota_ibs | Alíquota IBS | codigo_material | NCM, MATERIAL | ✔ |
| IBS | Servicos | aliquota_ibs | Alíquota IBS | codigo_servico | — | ✔ |
| CBS | Empresas | aliquota_cbs | Alíquota CBS | codigo_empresa | — | ✔ |
| CBS | Materiais_Tributacao | aliquota_cbs | Alíquota CBS | codigo_material | NCM, MATERIAL | ✔ |
| CBS | Servicos | aliquota_cbs | Alíquota CBS | codigo_servico | — | ✔ |
| IS | Empresas | aliquota_is | Alíquota IS | codigo_empresa | — | ✔ |
| IS | Materiais_Tributacao | aliquota_is | Alíquota IS | codigo_material | NCM, MATERIAL | ✔ |
| IS | Servicos | aliquota_is | Alíquota IS | codigo_servico | — | ✔ |
| IBS | Natureza_Operacao_CF | aliquota_ibs | Alíquota IBS | codigo_natureza, codigo_cf | NCM |  |
| CBS | Natureza_Operacao_CF | aliquota_cbs | Alíquota CBS | codigo_natureza, codigo_cf | NCM |  |
| IS | Natureza_Operacao_CF | aliquota_is | Alíquota IS | codigo_natureza, codigo_cf | NCM |  |

Fora da lista (não são alíquota): CSOSN e CST de `Materiais_Tributacao`/`Natureza_Operacao_CF`, enquadramento IPI, desoneração, código de receita e modo de cálculo do DIFAL de `Estados`, `Tributacao_Cbenef` (código cBenef) e as tabelas de CST/cClassTrib da reforma.

---

## 7. Arquivos do front

| Arquivo | Conteúdo |
|---|---|
| `src/features/fiscal/pages/AtualizarAliquotasLotePage.tsx` | Página (permissão, guias Alterar/Estornar) |
| `src/features/fiscal/components/AliquotasLoteAlterarTab.tsx` | Guia Alterar: parâmetros, tabelas, filtros, prévia, confirmação, número do lote |
| `src/features/fiscal/components/AliquotasLoteEstornarTab.tsx` | Guia Estornar: lotes, filtros, estorno com motivo, divergências |
| `src/features/fiscal/components/AliquotasLoteItensModal.tsx` | Popup campo a campo (Ver itens / Divergências) |
| `src/features/fiscal/utils/aliquotasLote.ts` | Código da transação, listas de imposto/filtro e formatação |
| `src/services/aliquotasLoteApi.ts` | Tipos (DTOs) e chamadas das 6 rotas |
| `src/services/aliquotasLoteMock.ts` | Dados simulados (`VITE_ALIQUOTAS_LOTE_MOCK=true`) |

Menu: módulo **Fiscal** (`FIS`), carregado da API de transações do usuário como os demais módulos (`useDynamicMenu.ts`). A opção aparece para quem tiver a transação `FIS001` liberada.
