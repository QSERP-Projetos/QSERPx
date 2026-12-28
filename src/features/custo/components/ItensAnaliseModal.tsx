import { useState, type FormEvent } from 'react';
import { CampoLeitura, Popup } from '../../../components/ModuloUi';
import { SearchableSelect } from '../../../components/SearchableSelect';
import { useToast } from '../../../contexts/ToastContext';
import { REQUIRED_FIELDS_MESSAGE, useRequiredFields } from '../../../hooks/useRequiredFields';
import { obterPrecoMaterial, type AnaliseMaterial, type AnaliseOperacao, type ApoioCusto } from '../../../services/custoApi';
import { mensagemErro, SELECIONE, type Opcao } from '../../../utils/moduloUtils';
import { deNumero, paraNumero } from '../utils/custoUtils';
import { MaterialCustoSelect } from './CamposCusto';

function Rodape({ onClose, ocupado = false }: { onClose: () => void; ocupado?: boolean }) {
  return (
    <footer className="modal-card__footer form-grid-3__full">
      <button type="submit" className="primary-button" disabled={ocupado}>
        Confirmar
      </button>
      <button type="button" className="secondary-button modal-card__close" onClick={onClose}>
        Cancelar
      </button>
    </footer>
  );
}

/** Material da análise. O custo vem do cadastro pelo tipo de custo escolhido, mas pode ser digitado. */
export function MaterialAnaliseModal({ item, usados, produto, versao, tipoCusto, unidades, onClose, onConfirmar }: {
  item: AnaliseMaterial | null;
  usados: string[];
  produto: string;
  versao: number | null;
  tipoCusto: number;
  unidades: ApoioCusto['unidades'];
  onClose: () => void;
  onConfirmar: (item: AnaliseMaterial) => void;
}) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [material, setMaterial] = useState({ codigo: item?.codigo_Componente ?? '', descricao: item?.descricao_Portug ?? '', procedencia: item?.procedencia ?? '', descricaoProcedencia: item?.descricao_Procedencia ?? '' });
  const [form, setForm] = useState({ quantidade: deNumero(item?.qtd_Utilizada), unidade: item?.unid_Medida ?? '', custo: deNumero(item?.preco_Custo), especificacao: item?.espec_Material ?? '', despesas: deNumero(item?.perc_Despesas_Gerais) });
  const [buscando, setBuscando] = useState(false);
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));

  const buscar = async (codigo: string, unidade?: string) => {
    setBuscando(true);
    try {
      const p = await obterPrecoMaterial({ codigo_Material: codigo, tipo: tipoCusto, unidade, codigo_Produto: produto, versao });
      setMaterial({ codigo: p.codigo_Material, descricao: p.descricao_Portug, procedencia: p.procedencia, descricaoProcedencia: p.descricao_Procedencia });
      mudar({ unidade: p.unid_Medida ?? '', custo: deNumero(p.preco_Custo) });
    } catch (e) {
      showToast(mensagemErro(e), 'error');
    } finally {
      setBuscando(false);
    }
  };
  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    const quantidade = paraNumero(form.quantidade);
    if (!obrig.validate([material.codigo, form.quantidade, form.unidade])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    if (!quantidade || quantidade <= 0) return showToast('Informe uma quantidade maior que zero.', 'error');
    if (usados.includes(material.codigo)) return showToast(`O material ${material.codigo} já está na análise.`, 'error');
    const custo = paraNumero(form.custo) ?? 0;
    onConfirmar({
      codigo_Componente: material.codigo,
      descricao_Portug: material.descricao,
      procedencia: material.procedencia,
      descricao_Procedencia: material.descricaoProcedencia,
      produto_Final: item?.produto_Final ?? false,
      qtd_Utilizada: quantidade,
      unid_Medida: form.unidade,
      preco_Custo: custo,
      espec_Material: form.especificacao || null,
      perc_Despesas_Gerais: paraNumero(form.despesas),
      custo_Total: quantidade * custo,
      custo_Transformacao: item?.custo_Transformacao ?? 0,
    });
  };

  return (
    <Popup titulo={item ? 'Alterar material' : 'Incluir material'} onClose={onClose} largo={false}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={confirmar} noValidate>
        {item ? (
          <CampoLeitura rotulo="Material" valor={`${material.codigo} - ${material.descricao}`} />
        ) : (
          <label>
            <span>Material *</span>
            <MaterialCustoSelect className={obrig.wrapperClass(material.codigo)} value={material.codigo} descricao={material.descricao} onChange={(m) => void buscar(m.codigo_Material)} />
            {obrig.error(material.codigo)}
          </label>
        )}
        <div className="modulo-dupla">
          <label>
            <span>Quantidade *</span>
            <input inputMode="decimal" className={obrig.inputClass(form.quantidade)} value={form.quantidade} onChange={(e) => mudar({ quantidade: e.target.value })} />
            {obrig.error(form.quantidade)}
          </label>
          <label>
            <span>Unidade *</span>
            <SearchableSelect
              className={obrig.wrapperClass(form.unidade)}
              value={form.unidade}
              onChange={(v) => {
                mudar({ unidade: v });
                if (material.codigo && v && material.procedencia !== 'P') void buscar(material.codigo, v);
              }}
              options={[SELECIONE, ...unidades.map((u) => ({ value: u.unidade_Medida, label: u.unidade_Medida }))]}
              ariaLabel="Unidade"
            />
            {obrig.error(form.unidade)}
          </label>
          <label>
            <span>Custo unitário</span>
            <input inputMode="decimal" value={form.custo} disabled={buscando} onChange={(e) => mudar({ custo: e.target.value })} />
          </label>
          <label>
            <span>Despesas gerais (%)</span>
            <input inputMode="decimal" value={form.despesas} onChange={(e) => mudar({ despesas: e.target.value })} />
          </label>
        </div>
        <label>
          <span>Especificação</span>
          <input maxLength={50} value={form.especificacao} onChange={(e) => mudar({ especificacao: e.target.value })} />
        </label>
        {material.procedencia === 'P' ? <p className="modulo-ajuda">Item produzido: o custo vem das operações dele e dos materiais que consome.</p> : null}
        <Rodape onClose={onClose} ocupado={buscando} />
      </form>
    </Popup>
  );
}

/** Operação da análise. Os tempos são em minutos. */
export function OperacaoAnaliseModal({ item, componentes, usadas, centros, onClose, onConfirmar }: {
  item: AnaliseOperacao | null;
  componentes: Opcao[];
  /** componente|operação já usados pelas outras linhas. */
  usadas: string[];
  centros: ApoioCusto['centros_Custo'];
  onClose: () => void;
  onConfirmar: (item: AnaliseOperacao) => void;
}) {
  const { showToast } = useToast();
  const obrig = useRequiredFields();
  const [form, setForm] = useState({
    componente: item?.codigo_Componente ?? componentes[0]?.value ?? '',
    operacao: item ? String(item.num_Operacao) : '',
    descricao: item?.descricao_Operacao ?? '',
    centro: item?.centro_Custo ? String(item.centro_Custo) : '',
    producao: deNumero(item?.tempo_Producao),
    preparacao: deNumero(item?.tempo_Preparacao ?? 0),
    operadores: deNumero(item?.qtd_Operador ?? 1),
    maquinas: deNumero(item?.qtd_Maquina ?? 1),
  });
  const mudar = (parte: Partial<typeof form>) => setForm((f) => ({ ...f, ...parte }));
  const confirmar = (e: FormEvent) => {
    e.preventDefault();
    if (!obrig.validate([form.componente, form.operacao, form.descricao, form.centro, form.producao, form.preparacao])) return showToast(REQUIRED_FIELDS_MESSAGE, 'error');
    if (usadas.includes(`${form.componente}|${Number(form.operacao)}`)) return showToast(`A operação ${form.operacao} já está na análise.`, 'error');
    const numeros = [form.producao, form.preparacao, form.operadores || '0', form.maquinas || '0'].map(paraNumero);
    if (numeros.some((n) => n === null || n < 0)) return showToast('Confira os tempos e as quantidades da operação.', 'error');
    const [producao, preparacao, operadores, maquinas] = numeros as number[];
    onConfirmar({
      codigo_Componente: form.componente,
      descricao_Portug: componentes.find((c) => c.value === form.componente)?.label ?? null,
      num_Processo: item?.num_Processo ?? 0,
      num_Revisao: item?.num_Revisao ?? 0,
      num_Operacao: Number(form.operacao),
      descricao_Operacao: form.descricao,
      centro_Custo: Number(form.centro),
      descricao_CCusto: centros.find((c) => String(c.iD_CCusto) === form.centro)?.descricao_CCusto ?? null,
      tempo_Producao: producao,
      tempo_Preparacao: preparacao,
      tempo_Maquina: item?.tempo_Maquina ?? 0,
      qtd_Producao_Hora: producao > 0 ? Math.round((60 / producao) * 1000) / 1000 : null,
      qtd_Operador: operadores,
      qtd_Maquina: maquinas,
      custo: item?.custo ?? 0,
    });
  };

  return (
    <Popup titulo={item ? 'Alterar operação' : 'Incluir operação'} onClose={onClose} largo={false}>
      <form className="module-form form-grid-3 modulo-coluna" onSubmit={confirmar} noValidate>
        <label>
          <span>Produto ou componente *</span>
          <SearchableSelect className={obrig.wrapperClass(form.componente)} value={form.componente} onChange={(v) => mudar({ componente: v })} options={componentes} disabled={item !== null} ariaLabel="Produto ou componente" />
          {obrig.error(form.componente)}
        </label>
        <div className="modulo-dupla">
          <label>
            <span>Operação *</span>
            <input inputMode="numeric" maxLength={4} readOnly={item !== null} className={obrig.inputClass(form.operacao)} value={form.operacao} onChange={(e) => mudar({ operacao: e.target.value.replace(/\D/g, '') })} />
            {obrig.error(form.operacao)}
          </label>
          <label>
            <span>Centro de custo *</span>
            <SearchableSelect className={obrig.wrapperClass(form.centro)} value={form.centro} onChange={(v) => mudar({ centro: v })} options={[SELECIONE, ...centros.map((c) => ({ value: String(c.iD_CCusto), label: c.descricao_CCusto }))]} ariaLabel="Centro de custo" />
            {obrig.error(form.centro)}
          </label>
        </div>
        <label>
          <span>Descrição *</span>
          <input maxLength={100} className={obrig.inputClass(form.descricao)} value={form.descricao} onChange={(e) => mudar({ descricao: e.target.value })} />
          {obrig.error(form.descricao)}
        </label>
        <div className="modulo-dupla">
          <label>
            <span>Produção por peça (min) *</span>
            <input inputMode="decimal" className={obrig.inputClass(form.producao)} value={form.producao} onChange={(e) => mudar({ producao: e.target.value })} />
            {obrig.error(form.producao)}
          </label>
          <label>
            <span>Preparação (min) *</span>
            <input inputMode="decimal" className={obrig.inputClass(form.preparacao)} value={form.preparacao} onChange={(e) => mudar({ preparacao: e.target.value })} />
            {obrig.error(form.preparacao)}
          </label>
          <label>
            <span>Operadores</span>
            <input inputMode="decimal" value={form.operadores} onChange={(e) => mudar({ operadores: e.target.value })} />
          </label>
          <label>
            <span>Máquinas</span>
            <input inputMode="decimal" value={form.maquinas} onChange={(e) => mudar({ maquinas: e.target.value })} />
          </label>
        </div>
        <Rodape onClose={onClose} />
      </form>
    </Popup>
  );
}
