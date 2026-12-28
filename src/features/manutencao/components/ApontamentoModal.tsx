import { useCallback, useEffect, useMemo, useState } from 'react';
import { IoAddOutline, IoAttachOutline, IoPlayOutline, IoTrashOutline } from 'react-icons/io5';
import { CustomDatePicker } from '../../../components/CustomDatePicker';
import { CustomTimePicker } from '../../../components/CustomTimePicker';
import { DecimalInput } from '../../../components/DecimalInput';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import {
  anexarArquivoManut,
  gravarApontamentoManut,
  listarLotesManut,
  pesquisarMateriaisManut,
  type ApoioManut,
  type ApontamentoManut,
  type LoteManut,
  type OrdemManutDetalhe,
  type PlanoItem,
} from '../../../services/manutencaoApi';
import { SELECIONE, hoje, horaAtual, mensagemErro, moeda, numero } from '../../../utils/moduloUtils';
import { opcoesAtividades, opcoesEquipamentos, opcoesTecnicos, opcoesTipos } from '../utils/manutencaoUtils';
import { BotaoLinha, CampoMarcar, Popup } from '../../../components/ModuloUi';
import { MaterialSelect } from './MaterialSelect';

type LinhaMaterial = {
  chave: number;
  codigo: string;
  descricao: string;
  unidade: string;
  exigeLote: boolean;
  /** "lote|local"; vazio usa o local padrão do material. */
  lote: string;
  quantidade: number;
};
type LinhaIdent = { chave: number; tipo: string; numIdent: string; motivo: string; minutos: string; unidades: number };

const TIPOS_IDENT = [
  { value: '1', label: 'Retirar componente' },
  { value: '2', label: 'Colocar componente' },
  { value: '3', label: 'Equipamento auxiliar' },
];
const DESTINOS = [
  { value: '0', label: 'Liberar para uso' },
  { value: '2', label: 'Sucata' },
];
const TAMANHO_MAXIMO = 10 * 1024 * 1024;

let proximaChave = 1;
const novaChave = () => proximaChave++;

const lerBase64 = (arquivo: File) =>
  new Promise<string>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(',')[1] ?? '');
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    leitor.readAsDataURL(arquivo);
  });

const textoLote = (l: LoteManut, unidade: string) =>
  `${[l.codigo_Lote, l.endereco_Local ?? String(l.codigo_Local)].filter(Boolean).join(' / ')} (${numero(l.quantidade)} ${unidade}${l.separado ? ' separado' : ''})`;

export function ApontamentoModal({
  ordem,
  apoio,
  apontamento,
  item,
  onClose,
  onGravado,
}: {
  ordem: OrdemManutDetalhe;
  apoio: ApoioManut;
  /** Rascunho a continuar. */
  apontamento?: ApontamentoManut;
  /** Item do plano a apontar. */
  item?: PlanoItem;
  onClose: () => void;
  onGravado: (finalizada: boolean) => void;
}) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [salvando, setSalvando] = useState<'' | 'confirmar' | 'rascunho'>('');
  const [numApont, setNumApont] = useState<number | null>(apontamento?.num_Apont ?? null);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [lotes, setLotes] = useState<Record<string, LoteManut[]>>({});

  const ultimoTecnico = ordem.num_Registro_Tecnico ?? '';
  const [form, setForm] = useState(() => ({
    item: String(apontamento?.num_Item ?? item?.num_Item ?? ''),
    atividade: String(apontamento?.codigo_Atividade ?? item?.codigo_Atividade ?? ''),
    tecnico: apontamento?.num_Registro_Tecnico ?? ultimoTecnico,
    tipo: String(ordem.codigo_Tipo_Plano_Manut ?? ''),
    dataInicio: apontamento?.data_Inicio || hoje(),
    horaInicio: apontamento?.hora_Inicio || '',
    dataFim: apontamento?.data_Fim || hoje(),
    horaFim: apontamento?.hora_Fim || (apontamento ? horaAtual() : ''),
    descricao: apontamento?.descricao_Manutencao ?? item?.descricao_Item ?? '',
    observacoes: apontamento?.observacoes_Apont ?? '',
    encontrado: apontamento?.valor_Regulado_Encontrado ?? null,
    regulado: apontamento?.valor_Regulado ?? null,
    quebrado: apontamento?.periodo_Quebrado ?? false,
    custo: apontamento?.custo_Apont ?? null,
    finalizar: false,
    destino: '0',
    creditos: String(ordem.planejada ? (ordem.creditos_Uso_Plano ?? 0) : 0),
  }));
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  const [materiais, setMateriais] = useState<LinhaMaterial[]>(() =>
    apontamento
      ? apontamento.materiais.map((m) => ({
          chave: novaChave(),
          codigo: m.codigo_Material,
          descricao: m.descricao_Portug,
          unidade: m.unidade_Medida ?? '',
          exigeLote: Boolean(m.codigo_Lote),
          lote: m.codigo_Local ? `${m.codigo_Lote ?? ''}|${m.codigo_Local}` : '',
          quantidade: m.qtd_Utilizada,
        }))
      : [],
  );
  const [idents, setIdents] = useState<LinhaIdent[]>(() =>
    (apontamento?.idents ?? []).map((i) => ({
      chave: novaChave(),
      tipo: String(i.tipo_Movimento),
      numIdent: i.num_Ident,
      motivo: String(i.codigo_Motivo_Retirada ?? ''),
      minutos: i.minutos_Utilizados == null ? '' : String(i.minutos_Utilizados),
      unidades: i.unidades_Utilizados ?? 0,
    })),
  );

  const itemPlano = ordem.itens.find((i) => String(i.num_Item) === form.item);
  const tipoAtividade = itemPlano?.tipo_Atividade ?? apoio.atividades.find((a) => String(a.codigo_Atividade) === form.atividade)?.tipo_Atividade ?? 1;
  const regulagem = tipoAtividade === 2;
  const externa = tipoAtividade === 3;
  const pedeTipo = !ordem.planejada && !ordem.codigo_Tipo_Plano_Manut;
  const mostraCreditos = form.finalizar && (!ordem.planejada || ordem.parametros.validacao_Credito_Uso);

  const carregarLotes = useCallback(
    async (codigo: string) => {
      try {
        const lista = await listarLotesManut(codigo, ordem.num_Ordem);
        setLotes((l) => ({ ...l, [codigo]: lista }));
      } catch (e) {
        showToast(mensagemErro(e), 'error');
      }
    },
    [ordem.num_Ordem, showToast],
  );

  const codigosIniciais = useMemo(() => [...new Set((apontamento?.materiais ?? []).map((m) => m.codigo_Material))], [apontamento]);
  useEffect(() => {
    codigosIniciais.forEach((codigo) => void carregarLotes(codigo));
  }, [codigosIniciais, carregarLotes]);

  const mudarMaterial = (chave: number, parte: Partial<LinhaMaterial>) =>
    setMateriais((lista) => lista.map((m) => (m.chave === chave ? { ...m, ...parte } : m)));
  const mudarIdent = (chave: number, parte: Partial<LinhaIdent>) => setIdents((lista) => lista.map((i) => (i.chave === chave ? { ...i, ...parte } : i)));

  const escolherItem = (valor: string) => {
    const novo = ordem.itens.find((i) => String(i.num_Item) === valor);
    mudar({ item: valor, atividade: String(novo?.codigo_Atividade ?? ''), descricao: novo?.descricao_Item ?? '' });
  };

  const usarMateriaisDoPlano = async () => {
    if (!itemPlano) return;
    const novos = itemPlano.materiais.filter((p) => !materiais.some((m) => m.codigo === p.codigo_Material));
    try {
      const linhas = await Promise.all(
        novos.map(async (p) => {
          const estoque = (await pesquisarMateriaisManut(p.codigo_Material)).find((m) => m.codigo_Material === p.codigo_Material);
          const unidade = estoque?.unidade_Medida ?? '';
          return {
            chave: novaChave(),
            codigo: p.codigo_Material,
            descricao: p.descricao_Portug,
            unidade,
            exigeLote: Boolean(estoque?.controlar_Lote),
            lote: '',
            // Com unidade diferente da do estoque, quem apontar informa quanto usou.
            quantidade: p.unidade_Medida === unidade ? p.qtd_Material : 0,
          };
        }),
      );
      setMateriais((lista) => [...lista, ...linhas]);
      novos.forEach((p) => void carregarLotes(p.codigo_Material));
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    }
  };

  const equipamentosPara = (tipo: string) => {
    if (tipo === '1') return ordem.componentes.map((c) => ({ value: c.num_Ident, label: `${c.num_Ident} - ${c.descricao_Portug}` }));
    const lista = apoio.equipamentos.filter((e) => e.num_Ident !== ordem.num_Ident && (tipo === '3' || (!e.num_Ident_Estrutura && e.situacao_Uso !== 2)));
    return opcoesEquipamentos(lista);
  };

  const adicionarArquivos = (lista: FileList | null) => {
    const novos = Array.from(lista ?? []);
    if (novos.some((a) => a.size > TAMANHO_MAXIMO)) showToast('Cada arquivo deve ter no máximo 10 MB.', 'error');
    setArquivos((atual) => [...atual, ...novos.filter((a) => a.size <= TAMANHO_MAXIMO)]);
  };

  const gravar = async (confirmar: boolean) => {
    const obrigatorios: unknown[] = [form.atividade];
    if (!externa) obrigatorios.push(form.tecnico);
    if (confirmar) {
      if (pedeTipo) obrigatorios.push(form.tipo);
      if (externa) obrigatorios.push(form.custo);
      else obrigatorios.push(form.dataInicio, form.horaInicio, form.dataFim, form.horaFim);
      if (regulagem) obrigatorios.push(form.encontrado, form.regulado);
    }
    if (!obrig.validate(obrigatorios)) {
      showToast(REQUIRED_FIELDS_MESSAGE, 'error');
      return;
    }
    if (materiais.some((m) => !m.codigo || m.quantidade <= 0)) {
      showToast('Informe o material e a quantidade de cada linha.', 'error');
      return;
    }
    if (materiais.some((m) => !m.lote && (m.exigeLote || lotes[m.codigo]?.some((l) => l.codigo_Lote)))) {
      showToast('Informe o lote dos materiais com controle de lote.', 'error');
      return;
    }
    if (idents.some((i) => !i.numIdent || (i.tipo === '1' && !i.motivo))) {
      showToast('Informe o equipamento e, na retirada, o motivo.', 'error');
      return;
    }

    setSalvando(confirmar ? 'confirmar' : 'rascunho');
    try {
      const comInicio = Boolean(form.horaInicio);
      const resp = await gravarApontamentoManut({
        num_Ordem: ordem.num_Ordem,
        num_Apont: numApont,
        num_Item: form.item ? Number(form.item) : null,
        codigo_Atividade: Number(form.atividade),
        num_Registro_Tecnico: externa ? null : form.tecnico,
        codigo_Tipo_Plano_Manut: form.tipo ? Number(form.tipo) : null,
        data_Inicio: comInicio ? form.dataInicio : '',
        hora_Inicio: form.horaInicio,
        data_Fim: confirmar ? form.dataFim : '',
        hora_Fim: confirmar ? form.horaFim : '',
        descricao_Manutencao: form.descricao,
        observacoes_Apont: form.observacoes,
        valor_Regulado_Encontrado: regulagem ? form.encontrado : null,
        valor_Regulado: regulagem ? form.regulado : null,
        periodo_Quebrado: form.quebrado,
        custo_Apont: externa ? form.custo : null,
        confirmar,
        finalizar_OM: confirmar && form.finalizar,
        destino_Manut: form.finalizar ? Number(form.destino) : null,
        creditos_Uso: mostraCreditos ? Number(form.creditos || 0) : null,
        materiais: materiais.map((m) => {
          const [codigo_Lote, local] = m.lote.split('|');
          return { codigo_Material: m.codigo, codigo_Lote: codigo_Lote || null, codigo_Local: local ? Number(local) : null, qtd_Utilizada: m.quantidade };
        }),
        idents: idents.map((i) => ({
          num_Ident: i.numIdent,
          tipo_Movimento: Number(i.tipo),
          codigo_Motivo_Retirada: i.tipo === '1' ? Number(i.motivo) : null,
          minutos_Utilizados: i.tipo === '3' && i.minutos ? Number(i.minutos) : null,
          unidades_Utilizados: i.tipo === '3' && i.unidades > 0 ? i.unidades : null,
        })),
      });
      setNumApont(resp.num_Apont);

      // O apontamento já está gravado: falha em anexo só avisa.
      let falhou = false;
      for (const arquivo of arquivos) {
        try {
          await anexarArquivoManut(ordem.num_Ordem, resp.num_Apont, arquivo.name, await lerBase64(arquivo));
        } catch (e) {
          falhou = true;
          showToast(`O apontamento foi gravado, mas o arquivo ${arquivo.name} não foi anexado: ${mensagemErro(e)}`, 'error');
        }
      }
      if (!falhou) {
        showToast(
          resp.ordem_Finalizada
            ? 'Ordem de manutenção finalizada com sucesso.'
            : confirmar
              ? 'Apontamento confirmado com sucesso.'
              : comInicio
                ? 'Rascunho salvo com sucesso.'
                : 'Apontamento iniciado com sucesso.',
          'success',
        );
      }
      onGravado(resp.ordem_Finalizada);
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setSalvando('');
    }
  };

  const faixa =
    itemPlano && (itemPlano.valor_Regulagem_Min !== null || itemPlano.valor_Regulagem_Max !== null)
      ? `Faixa do plano: ${numero(itemPlano.valor_Regulagem_Min)} a ${numero(itemPlano.valor_Regulagem_Max)}.`
      : '';

  return (
    <Popup titulo={numApont ? `Apontamento ${numApont}` : 'Novo apontamento'} onClose={onClose} disabled={Boolean(salvando)}>
      <form
        className="module-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void gravar(true);
        }}
      >
        <div className="form-grid-3">
          {ordem.planejada ? (
            <label className="form-grid-3__full">
              <span>Atividade do plano *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.atividade)}
                value={form.item}
                onChange={escolherItem}
                disabled={Boolean(apontamento)}
                options={[SELECIONE, ...ordem.itens.map((i) => ({ value: String(i.num_Item), label: `${i.num_Item} - ${i.descricao_Atividade}${i.descricao_Item ? `: ${i.descricao_Item}` : ''}` }))]}
                ariaLabel="Atividade do plano"
              />
              {obrig.error(form.atividade)}
            </label>
          ) : (
            <label className="form-grid-3__full">
              <span>Atividade *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.atividade)}
                value={form.atividade}
                onChange={(v) => mudar({ atividade: v })}
                options={[SELECIONE, ...opcoesAtividades(apoio)]}
                ariaLabel="Atividade"
              />
              {obrig.error(form.atividade)}
            </label>
          )}

          {itemPlano?.descricao_Detalhada ? <p className="modulo-ajuda form-grid-3__full">{itemPlano.descricao_Detalhada}</p> : null}

          {!externa ? (
            <label className="form-grid-3__span2">
              <span>Técnico *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.tecnico)}
                value={form.tecnico}
                onChange={(v) => mudar({ tecnico: v })}
                options={[SELECIONE, ...opcoesTecnicos(apoio)]}
                ariaLabel="Técnico"
              />
              {obrig.error(form.tecnico)}
            </label>
          ) : (
            <label>
              <span>Custo do serviço *</span>
              <DecimalInput className={obrig.inputClass(form.custo)} value={form.custo} onChange={(v) => mudar({ custo: v })} min={0} ariaLabel="Custo do serviço" />
              {obrig.error(form.custo)}
            </label>
          )}

          {pedeTipo ? (
            <label>
              <span>Tipo de plano *</span>
              <SearchableSelect
                className={obrig.wrapperClass(form.tipo)}
                value={form.tipo}
                onChange={(v) => mudar({ tipo: v })}
                options={[SELECIONE, ...opcoesTipos(apoio, 1)]}
                ariaLabel="Tipo de plano"
              />
              {obrig.error(form.tipo)}
            </label>
          ) : null}
        </div>

        {!externa ? (
          <div className="modulo-periodo">
            <label>
              <span>Data início *</span>
              <CustomDatePicker className={obrig.wrapperClass(form.dataInicio)} value={form.dataInicio} onChange={(v) => mudar({ dataInicio: v })} />
              {obrig.error(form.dataInicio)}
            </label>
            <label>
              <span>Hora início *</span>
              <CustomTimePicker className={obrig.wrapperClass(form.horaInicio)} value={form.horaInicio} onChange={(v) => mudar({ horaInicio: v })} />
              {obrig.error(form.horaInicio)}
            </label>
            <label>
              <span>Data fim *</span>
              <CustomDatePicker className={obrig.wrapperClass(form.dataFim)} value={form.dataFim} onChange={(v) => mudar({ dataFim: v })} />
              {obrig.error(form.dataFim)}
            </label>
            <label>
              <span>Hora fim *</span>
              <CustomTimePicker className={obrig.wrapperClass(form.horaFim)} value={form.horaFim} onChange={(v) => mudar({ horaFim: v })} />
              {obrig.error(form.horaFim)}
            </label>
          </div>
        ) : null}

        <div className="form-grid-3">
          {!externa ? <CampoMarcar full rotulo="Descontar horas fora do expediente" checked={form.quebrado} onChange={(v) => mudar({ quebrado: v })} /> : null}
          {regulagem ? (
            <>
              <label>
                <span>Valor encontrado *</span>
                <DecimalInput className={obrig.inputClass(form.encontrado)} value={form.encontrado} onChange={(v) => mudar({ encontrado: v })} decimals={3} minDecimals={0} ariaLabel="Valor encontrado" />
                {obrig.error(form.encontrado)}
              </label>
              <label>
                <span>Valor regulado *</span>
                <DecimalInput className={obrig.inputClass(form.regulado)} value={form.regulado} onChange={(v) => mudar({ regulado: v })} decimals={3} minDecimals={0} ariaLabel="Valor regulado" />
                {obrig.error(form.regulado)}
              </label>
              {faixa ? <p className="modulo-ajuda">{faixa}</p> : null}
            </>
          ) : null}
          <label className="form-grid-3__full">
            <span>Serviço executado</span>
            <textarea rows={2} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} placeholder="Descreva o serviço executado" />
          </label>
          <label className="form-grid-3__full">
            <span>Observações</span>
            <textarea rows={2} value={form.observacoes} onChange={(e) => mudar({ observacoes: e.target.value })} placeholder="Observações adicionais" />
          </label>
        </div>

        <section className="modulo-bloco" aria-label="Materiais utilizados">
          <header>
            <h3>Materiais utilizados</h3>
            <span className="modulo-bloco__acoes">
              {itemPlano?.materiais.length ? (
                <button type="button" className="secondary-button" onClick={() => void usarMateriaisDoPlano()}>
                  Usar os do plano
                </button>
              ) : null}
              <BotaoLinha
                titulo="Adicionar material"
                icone={<IoAddOutline size={16} />}
                onClick={() => setMateriais((l) => [...l, { chave: novaChave(), codigo: '', descricao: '', unidade: '', exigeLote: false, lote: '', quantidade: 0 }])}
              />
            </span>
          </header>
          {itemPlano?.materiais.length ? (
            <p className="modulo-ajuda">
              {`Previsto no plano: ${itemPlano.materiais.map((m) => `${m.descricao_Portug} ${numero(m.qtd_Material)} ${m.unidade_Medida ?? ''}`.trim()).join('; ')}.`}
            </p>
          ) : null}
          {materiais.map((m) => (
            <div key={m.chave} className="modulo-linha modulo-linha--material">
              <label>
                <span>Material</span>
                <MaterialSelect
                  value={m.codigo}
                  descricao={m.descricao}
                  onChange={(novo) => {
                    mudarMaterial(m.chave, { codigo: novo.codigo_Material, descricao: novo.descricao_Portug, unidade: novo.unidade_Medida ?? '', exigeLote: novo.controlar_Lote, lote: '' });
                    void carregarLotes(novo.codigo_Material);
                  }}
                />
              </label>
              <label>
                <span>{m.exigeLote || lotes[m.codigo]?.some((l) => l.codigo_Lote) ? 'Lote / local' : 'Local'}</span>
                <SearchableSelect
                  value={m.lote}
                  onChange={(v) => mudarMaterial(m.chave, { lote: v })}
                  options={(lotes[m.codigo] ?? []).map((l) => ({ value: `${l.codigo_Lote}|${l.codigo_Local}`, label: textoLote(l, m.unidade) }))}
                  placeholder={m.exigeLote ? 'Selecione' : 'Local padrão'}
                  emptyText="Sem saldo disponível."
                  ariaLabel="Lote ou local"
                  disabled={!m.codigo}
                />
              </label>
              <label>
                <span>{m.unidade ? `Quantidade (${m.unidade})` : 'Quantidade'}</span>
                <DecimalInput value={m.quantidade} onChange={(v) => mudarMaterial(m.chave, { quantidade: v })} decimals={3} minDecimals={0} min={0} ariaLabel="Quantidade" />
              </label>
              <BotaoLinha titulo="Remover material" perigo icone={<IoTrashOutline size={16} />} onClick={() => setMateriais((l) => l.filter((x) => x.chave !== m.chave))} />
            </div>
          ))}
        </section>

        <section className="modulo-bloco" aria-label="Componentes e equipamentos auxiliares">
          <header>
            <h3>Componentes e equipamentos auxiliares</h3>
            <BotaoLinha
              titulo="Adicionar equipamento"
              icone={<IoAddOutline size={16} />}
              onClick={() => setIdents((l) => [...l, { chave: novaChave(), tipo: ordem.componentes.length ? '1' : '2', numIdent: '', motivo: '', minutos: '', unidades: 0 }])}
            />
          </header>
          {idents.map((i) => (
            <div key={i.chave} className="modulo-linha modulo-linha--ident">
              <label>
                <span>Movimento</span>
                <SearchableSelect value={i.tipo} onChange={(v) => mudarIdent(i.chave, { tipo: v, numIdent: '', motivo: '' })} options={TIPOS_IDENT} enableSearch={false} ariaLabel="Movimento" />
              </label>
              <label>
                <span>Equipamento</span>
                <SearchableSelect value={i.numIdent} onChange={(v) => mudarIdent(i.chave, { numIdent: v })} options={equipamentosPara(i.tipo)} emptyText="Nenhum equipamento disponível." ariaLabel="Equipamento" />
              </label>
              {i.tipo === '1' ? (
                <label>
                  <span>Motivo da retirada</span>
                  <SearchableSelect
                    value={i.motivo}
                    onChange={(v) => mudarIdent(i.chave, { motivo: v })}
                    options={apoio.motivos_Retirada.filter((m) => m.ativo).map((m) => ({ value: String(m.codigo_Motivo), label: m.descricao_Motivo }))}
                    ariaLabel="Motivo da retirada"
                  />
                </label>
              ) : null}
              {i.tipo === '3' ? (
                <div className="modulo-dupla">
                  <label>
                    <span>Minutos usados</span>
                    <input type="text" inputMode="numeric" value={i.minutos} onChange={(e) => mudarIdent(i.chave, { minutos: e.target.value.replace(/\D/g, '') })} />
                  </label>
                  <label>
                    <span>Unidades usadas</span>
                    <DecimalInput value={i.unidades} onChange={(v) => mudarIdent(i.chave, { unidades: v })} decimals={3} minDecimals={0} min={0} ariaLabel="Unidades usadas" />
                  </label>
                </div>
              ) : null}
              <BotaoLinha titulo="Remover equipamento" perigo icone={<IoTrashOutline size={16} />} onClick={() => setIdents((l) => l.filter((x) => x.chave !== i.chave))} />
            </div>
          ))}
        </section>

        <section className="modulo-bloco" aria-label="Certificados e anexos">
          <header>
            <h3>Certificados e anexos</h3>
            <label className="icon-button modulo-anexar" title="Anexar arquivo">
              <IoAttachOutline size={16} />
              <input
                type="file"
                multiple
                aria-label="Anexar arquivo"
                onChange={(e) => {
                  adicionarArquivos(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </header>
          {[...(apontamento?.arquivos ?? []).map((a) => a.nome_Arquivo)].map((nome) => (
            <div key={nome} className="modulo-arquivo">
              <span data-no-translate>{nome}</span>
            </div>
          ))}
          {arquivos.map((a, i) => (
            <div key={`${a.name}-${i}`} className="modulo-arquivo">
              <span data-no-translate>{a.name}</span>
              <BotaoLinha titulo="Remover arquivo" perigo icone={<IoTrashOutline size={16} />} onClick={() => setArquivos((l) => l.filter((_, x) => x !== i))} />
            </div>
          ))}
        </section>

        <div className="form-grid-3">
          <CampoMarcar full rotulo="Finalizar a ordem de manutenção" checked={form.finalizar} onChange={(v) => mudar({ finalizar: v })} />
          {form.finalizar ? (
            <>
              <label>
                <span>Destino da máquina</span>
                <SearchableSelect value={form.destino} onChange={(v) => mudar({ destino: v })} options={DESTINOS} enableSearch={false} ariaLabel="Destino da máquina" dropUp />
              </label>
              {mostraCreditos ? (
                <label>
                  <span>Novos créditos de uso</span>
                  <input type="text" inputMode="numeric" value={form.creditos} onChange={(e) => mudar({ creditos: e.target.value.replace(/\D/g, '') })} />
                </label>
              ) : null}
              {ordem.planejada ? (
                <p className="modulo-ajuda form-grid-3__full">
                  {`O plano renova ${numero(ordem.creditos_Uso_Plano, 0)} créditos de uso e agenda a próxima manutenção.`}
                </p>
              ) : (
                <p className="modulo-ajuda form-grid-3__full">Com zero, os créditos de uso da máquina não são renovados.</p>
              )}
              {ordem.custo_Total ? <p className="modulo-ajuda form-grid-3__full">{`Custo já apontado nesta ordem: ${moeda(ordem.custo_Total)}.`}</p> : null}
            </>
          ) : null}
        </div>

        <footer className="modal-card__footer">
          <button type="submit" className="primary-button" disabled={Boolean(salvando)}>
            {salvando === 'confirmar' ? 'Confirmando...' : form.finalizar ? 'Confirmar e finalizar' : 'Confirmar'}
          </button>
          <button type="button" className="secondary-button" onClick={() => void gravar(false)} disabled={Boolean(salvando)}>
            {!form.horaInicio && !externa ? <IoPlayOutline size={15} /> : null}
            {salvando === 'rascunho' ? 'Salvando...' : form.horaInicio || externa ? 'Salvar rascunho' : 'Iniciar agora'}
          </button>
          <button type="button" className="secondary-button modal-card__close" onClick={onClose} disabled={Boolean(salvando)}>
            Cancelar
          </button>
        </footer>
      </form>
    </Popup>
  );
}
