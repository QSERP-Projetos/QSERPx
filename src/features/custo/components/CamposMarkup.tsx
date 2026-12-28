import { CAMPOS_MARKUP, type MarkupTexto } from '../utils/custoUtils';

export function CamposMarkup({ valor, onChange }: { valor: MarkupTexto; onChange: (m: MarkupTexto) => void }) {
  return (
    <>
      {CAMPOS_MARKUP.map(({ campo, rotulo }) => (
        <label key={campo}>
          <span>{rotulo}</span>
          <input inputMode="decimal" value={valor[campo]} onChange={(e) => onChange({ ...valor, [campo]: e.target.value })} />
        </label>
      ))}
    </>
  );
}
