import React from 'react';

interface FormHeaderProps {
  tipo: string;
  editando?: boolean;
  dataHoraAbertura?: string;
  alteracoesNaoSalvas?: boolean;
}

export const FormHeader: React.FC<FormHeaderProps> = ({
  tipo,
  editando,
  dataHoraAbertura,
  alteracoesNaoSalvas,
}) => (
  <header className="fv-header">
    <div>
      <div className="fv-eyebrow">Ordem de Serviço</div>
      <div className="fv-title-row">
        <h2 className="fv-title">{editando ? 'Editar O.S' : 'Nova O.S'}</h2>
        <span className="fv-badge">{tipo}</span>
      </div>
      <div className="fv-meta">
        <span>
          Abertura: <strong>{dataHoraAbertura || '—'}</strong>
        </span>
      </div>
    </div>

    {alteracoesNaoSalvas && (
      <span className="fv-dirty">
        <span className="fv-dirty-dot" />
        Alterações não salvas
      </span>
    )}
  </header>
);
