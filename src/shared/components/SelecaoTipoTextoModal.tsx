import React from 'react';

export interface OpcaoTipoTexto {
  id: string;
  titulo: string;
  descricao?: string;
  icone?: string;
}

interface SelecaoTipoTextoModalProps {
  isOpen: boolean;
  titulo?: string;
  opcoes: OpcaoTipoTexto[];
  onSelecionar: (id: string) => void;
  onClose: () => void;
}

export const SelecaoTipoTextoModal: React.FC<SelecaoTipoTextoModalProps> = ({
  isOpen,
  titulo = 'Qual texto você quer gerar?',
  opcoes,
  onSelecionar,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div style={overlayStyle}>
      <div style={modalStyle}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, color: 'var(--text-main)' }}>{titulo}</h3>
          <button type="button" onClick={onClose} style={closeButtonStyle} aria-label="Fechar">
            ✕
          </button>
        </div>

        <div style={opcoesStyle}>
          {opcoes.map((opcao) => (
            <button
              key={opcao.id}
              type="button"
              onClick={() => onSelecionar(opcao.id)}
              style={opcaoStyle}
            >
              <span style={{ fontSize: '1.4rem' }}>{opcao.icone || '📄'}</span>
              <span style={{ fontWeight: 'bold', color: 'var(--text-main)' }}>
                {opcao.titulo}
              </span>
              {opcao.descricao && (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                  {opcao.descricao}
                </span>
              )}
            </button>
          ))}
        </div>

        <div style={footerStyle}>
          <button type="button" onClick={onClose} style={{ ...actionButtonStyle, backgroundColor: '#6c757d' }}>
            Cancelar
          </button>
        </div>
      </div>
    </div>
  );
};

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  backgroundColor: 'rgba(0, 0, 0, 0.5)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 10000,
};

const modalStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-card)',
  color: 'var(--text-main)',
  borderRadius: '8px',
  width: '90%',
  maxWidth: '520px',
  maxHeight: '90vh',
  display: 'flex',
  flexDirection: 'column',
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
  border: '1px solid var(--border-color)',
};

const headerStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  padding: '16px 20px',
  borderBottom: '1px solid var(--border-color)',
};

const closeButtonStyle: React.CSSProperties = {
  background: 'none',
  border: 'none',
  fontSize: '20px',
  cursor: 'pointer',
  color: 'var(--text-muted)',
  padding: '4px',
};

const opcoesStyle: React.CSSProperties = {
  padding: '20px',
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
  gap: '12px',
};

const opcaoStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  padding: '18px 12px',
  border: '1px solid var(--border-color)',
  borderRadius: '8px',
  backgroundColor: 'var(--input-bg)',
  cursor: 'pointer',
  transition: 'transform 0.15s, border-color 0.15s',
};

const footerStyle: React.CSSProperties = {
  padding: '16px 20px',
  borderTop: '1px solid var(--border-color)',
  display: 'flex',
  justifyContent: 'flex-end',
};

const actionButtonStyle: React.CSSProperties = {
  padding: '8px 16px',
  border: 'none',
  borderRadius: '4px',
  color: 'white',
  fontWeight: 'bold',
  cursor: 'pointer',
};
