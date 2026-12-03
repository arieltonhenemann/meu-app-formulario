import { logger } from '../../shared/utils/logger';
import React, { useState, useEffect } from 'react';
import { OrdemServicoLINK, criarLINKVazia, LinkInfo, criarLinkVazio } from '../../shared/types/link';
import {
  gerarArquivoLINKAbertura,
  gerarArquivoLINKEnvio,
  gerarArquivoLINKFechamento,
  gerarArquivoLINKMaterial,
} from '../../shared/utils/gerarArquivoTxt';
import { firebaseFormularioStorage } from '../../shared/services/firebaseFormularioStorage';
import { useAuth } from '../../shared/contexts/AuthContext';
import { TxtModal } from '../../shared/components/TxtModal';
import { SelecaoTipoTextoModal, OpcaoTipoTexto } from '../../shared/components/SelecaoTipoTextoModal';
import { formContainerStyle, formCardStyle } from '../../shared/styles/forms';
import { toast } from '../../shared/components/Toast';
import { registrarAcaoAuditoria } from '../../shared/utils/auditoriaHelper';
import { StatusFormulario } from '../../shared/types/formularioSalvo';
import { FormIcon } from '../../shared/components/FormIcon';
import { FormHeader } from '../../shared/components/FormHeader';
import '../../shared/styles/formVisual.css';

type FinalidadeTxtLINK = 'abertura' | 'envio' | 'fechamento' | 'material';

const opcoesTxtLINK: OpcaoTipoTexto[] = [
  {
    id: 'abertura',
    titulo: 'Abertura de O.S',
    descricao: 'Problema, região e links configurados',
    icone: '🆕',
  },
  {
    id: 'envio',
    titulo: 'Envio de O.S',
    descricao: 'Texto completo, do jeito que já era gerado',
    icone: '📤',
  },
  {
    id: 'fechamento',
    titulo: 'Fechamento de O.S',
    descricao: 'Problema, resolução e links configurados',
    icone: '✅',
  },
  {
    id: 'material',
    titulo: 'Material utilizado',
    descricao: 'Somente o material aplicado na O.S',
    icone: '🧰',
  },
];

interface FormularioLINKProps {
  onSubmit?: (dados: OrdemServicoLINK) => void;
  dadosIniciais?: Partial<OrdemServicoLINK>;
  formularioId?: string;
  modoGerenciamento?: boolean;
  onFinalizar?: (formularioId: string) => void;
}

export const FormularioLINK: React.FC<FormularioLINKProps> = ({ onSubmit, dadosIniciais, formularioId, modoGerenciamento, onFinalizar }) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFormulario>('pendente');
  const [formData, setFormData] = useState<OrdemServicoLINK>(() => {
    if (dadosIniciais) {
      return { ...criarLINKVazia(), ...dadosIniciais };
    }
    return criarLINKVazia();
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alteracoesNaoSalvas, setAlteracoesNaoSalvas] = useState(false);

  const [seletorTxtAberto, setSeletorTxtAberto] = useState(false);
  const [txtModalAberto, setTxtModalAberto] = useState(false);
  const [txtConteudo, setTxtConteudo] = useState('');
  const [txtTitulo, setTxtTitulo] = useState('Visualização de Arquivo TXT - LINK');

  useEffect(() => {
    if (dadosIniciais) {
      setFormData({ ...criarLINKVazia(), ...dadosIniciais });
      setAlteracoesNaoSalvas(false);
    }
  }, [dadosIniciais]);

  const limparErro = (field: string) => {
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleChange = (field: keyof Omit<OrdemServicoLINK, 'links'>, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setAlteracoesNaoSalvas(true);
    limparErro(field);
  };

  const handleLinkChange = (linkId: string, field: keyof Omit<LinkInfo, 'id'>, value: string) => {
    setFormData(prev => ({
      ...prev,
      links: prev.links.map(link =>
        link.id === linkId
          ? { ...link, [field]: value }
          : link
      )
    }));
    setAlteracoesNaoSalvas(true);
  };

  const adicionarLink = () => {
    setFormData(prev => ({
      ...prev,
      links: [...prev.links, criarLinkVazio()]
    }));
    setAlteracoesNaoSalvas(true);
  };

  const removerLink = (linkId: string) => {
    setFormData(prev => ({
      ...prev,
      links: prev.links.filter(link => link.id !== linkId)
    }));
    setAlteracoesNaoSalvas(true);
  };

  const validarFormulario = (): boolean => {
    const novosErros: Record<string, string> = {};

    if (!formData.codigoOS.trim()) {
      novosErros.codigoOS = 'Informe o código da O.S.';
    }

    setErrors(novosErros);

    if (Object.keys(novosErros).length > 0) {
      document.getElementById('fv-link-codigoOS')?.focus();
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    try {
      logger.log('Dados da O.S LINK:', formData);

      if (formularioId) {
        await firebaseFormularioStorage.atualizar(formularioId, formData);

        await registrarAcaoAuditoria(user, 'EDITAR_FORMULARIO', {
          formularioId,
          codigoOS: formData.codigoOS,
          tipoFormulario: 'LINK',
          dadosAlterados: formData
        });

        toast.success('Ordem de Serviço LINK atualizada com sucesso!');
        setAlteracoesNaoSalvas(false);
      } else {
        const criadoPor = user ? {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName
        } : undefined;
        const formularioSalvo = await firebaseFormularioStorage.salvar('LINK', formData, criadoPor, status);

        await registrarAcaoAuditoria(user, 'CRIAR_FORMULARIO', {
          formularioId: formularioSalvo.id,
          codigoOS: formData.codigoOS,
          tipoFormulario: 'LINK'
        });

        toast.success('Ordem de Serviço LINK salva com sucesso!');

        limparFormulario();
      }

      onSubmit?.(formData);
    } catch (error) {
      logger.error('Erro ao salvar formulário:', error);
      toast.error('Erro ao salvar. Os dados foram salvos localmente e serão sincronizados quando possível.');
    }
  };

  const handleGerarTxt = () => {
    setSeletorTxtAberto(true);
  };

  const handleSelecionarFinalidadeTxt = (finalidade: string) => {
    try {
      const tipo = finalidade as FinalidadeTxtLINK;
      const geradores: Record<FinalidadeTxtLINK, () => string> = {
        abertura: () => gerarArquivoLINKAbertura(formData),
        envio: () => gerarArquivoLINKEnvio(formData),
        fechamento: () => gerarArquivoLINKFechamento(formData),
        material: () => gerarArquivoLINKMaterial(formData),
      };
      const titulos: Record<FinalidadeTxtLINK, string> = {
        abertura: 'TXT - Abertura de O.S - LINK',
        envio: 'TXT - Envio de O.S - LINK',
        fechamento: 'TXT - Fechamento de O.S - LINK',
        material: 'TXT - Material Utilizado - LINK',
      };

      setTxtConteudo(geradores[tipo]());
      setTxtTitulo(titulos[tipo]);
      setSeletorTxtAberto(false);
      setTxtModalAberto(true);
    } catch (err) {
      logger.error('Erro ao gerar TXT:', err);
      toast.error('Erro ao gerar arquivo TXT.');
    }
  };

  const limparFormulario = () => {
    setFormData(criarLINKVazia());
    setErrors({});
    setAlteracoesNaoSalvas(false);
  };

  return (
    <div style={{ ...formContainerStyle, maxWidth: '960px' }}>
      <div style={formCardStyle}>
        <form
          onSubmit={handleSubmit}
          className="fv-form"
          style={{ '--fv-accent': '#dc3545', '--fv-accent-soft': 'rgba(220, 53, 69, 0.12)' } as React.CSSProperties}
          noValidate
        >
          <FormHeader
            tipo="LINK"
            editando={!!formularioId}
            dataHoraAbertura={formData.dataHoraAbertura}
            alteracoesNaoSalvas={alteracoesNaoSalvas}
          />

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="id" />
              Identificação
            </h3>
            <div className={`fv-grid ${!modoGerenciamento ? 'fv-grid-3' : 'fv-grid-2'}`}>
              <div>
                <label className="fv-label" htmlFor="fv-link-codigoOS">
                  Código da O.S <span className="fv-required">*</span>
                </label>
                <input
                  id="fv-link-codigoOS"
                  type="text"
                  className="fv-control"
                  value={formData.codigoOS}
                  onChange={(e) => handleChange('codigoOS', e.target.value)}
                  placeholder="Ex: OS-LINK-2024-001"
                  aria-invalid={!!errors.codigoOS}
                  aria-describedby={errors.codigoOS ? 'fv-link-erro-codigoOS' : undefined}
                />
                {errors.codigoOS && (
                  <p className="fv-error" id="fv-link-erro-codigoOS" role="alert">
                    <FormIcon name="alert" size={13} /> {errors.codigoOS}
                  </p>
                )}
              </div>

              {!modoGerenciamento && (
                <div>
                  <label className="fv-label" htmlFor="fv-link-status">Status inicial</label>
                  <select
                    id="fv-link-status"
                    className="fv-control"
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value as StatusFormulario);
                      setAlteracoesNaoSalvas(true);
                    }}
                  >
                    <option value="pendente">Pendente</option>
                    <option value="aguardando">Aguardando</option>
                    <option value="agendamento">Agendamento</option>
                  </select>
                </div>
              )}

              <div>
                <label className="fv-label" htmlFor="fv-link-regiao">Região</label>
                <input
                  id="fv-link-regiao"
                  type="text"
                  className="fv-control"
                  value={formData.regiao}
                  onChange={(e) => handleChange('regiao', e.target.value)}
                  placeholder="Ex: Centro, Norte, Sul"
                />
              </div>
            </div>
          </section>

          <section className="fv-section">
            <div className="fv-section-head">
              <h3 className="fv-section-title">
                <FormIcon name="link" />
                Links configurados <span className="fv-count">({formData.links.length})</span>
              </h3>
              <button type="button" className="fv-btn fv-btn-primary fv-btn-sm" onClick={adicionarLink}>
                <FormIcon name="plus" size={14} />
                Adicionar Link
              </button>
            </div>

            {formData.links.map((link, index) => (
              <div key={link.id} className="fv-item">
                <div className="fv-item-head">
                  <h4 className="fv-item-title">
                    <FormIcon name="link" size={14} />
                    LINK {index + 1}
                  </h4>

                  {formData.links.length > 1 && (
                    <button
                      type="button"
                      className="fv-btn fv-btn-ghost fv-btn-sm"
                      onClick={() => removerLink(link.id)}
                    >
                      <FormIcon name="trash" size={14} />
                      Remover
                    </button>
                  )}
                </div>

                <div className="fv-grid fv-grid-2 fv-grid-tight" style={{ marginBottom: '12px' }}>
                  <div>
                    <label className="fv-label" htmlFor={`fv-link-${link.id}-link`}>Link</label>
                    <input
                      id={`fv-link-${link.id}-link`}
                      type="text"
                      className="fv-control"
                      value={link.link}
                      onChange={(e) => handleLinkChange(link.id, 'link', e.target.value)}
                      placeholder={`Ex: LINK-${String.fromCharCode(65 + index)}-001`}
                    />
                  </div>

                  <div>
                    <label className="fv-label" htmlFor={`fv-link-${link.id}-porta`}>Porta</label>
                    <input
                      id={`fv-link-${link.id}-porta`}
                      type="text"
                      className="fv-control"
                      value={link.porta}
                      onChange={(e) => handleLinkChange(link.id, 'porta', e.target.value)}
                      placeholder={`Ex: Porta ${index + 1}`}
                    />
                  </div>
                </div>

                <div className="fv-grid fv-grid-2 fv-grid-tight">
                  <div>
                    <label className="fv-label" htmlFor={`fv-link-${link.id}-nivel-antes`}>Nível antes</label>
                    <input
                      id={`fv-link-${link.id}-nivel-antes`}
                      type="text"
                      className="fv-control"
                      value={link.nivelAntes}
                      onChange={(e) => handleLinkChange(link.id, 'nivelAntes', e.target.value)}
                      placeholder="Ex: -15 dBm"
                    />
                  </div>

                  <div>
                    <label className="fv-label" htmlFor={`fv-link-${link.id}-nivel-pos`}>Nível POS</label>
                    <input
                      id={`fv-link-${link.id}-nivel-pos`}
                      type="text"
                      className="fv-control"
                      value={link.nivelPos}
                      onChange={(e) => handleLinkChange(link.id, 'nivelPos', e.target.value)}
                      placeholder="Ex: -10 dBm"
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="wrench" />
              Detalhes da O.S
            </h3>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-link-problema">Problema</label>
              <textarea
                id="fv-link-problema"
                className="fv-control"
                value={formData.problema}
                onChange={(e) => handleChange('problema', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva o problema encontrado nos links..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-link-resolucao">Resolução</label>
              <textarea
                id="fv-link-resolucao"
                className="fv-control"
                value={formData.resolucao}
                onChange={(e) => handleChange('resolucao', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva as ações tomadas para resolver o problema..."
              />
            </div>

            <div>
              <label className="fv-label" htmlFor="fv-link-material">Material utilizado</label>
              <textarea
                id="fv-link-material"
                className="fv-control"
                value={formData.materialUtilizado}
                onChange={(e) => handleChange('materialUtilizado', e.target.value)}
                style={{ minHeight: '72px' }}
                placeholder="Liste os materiais utilizados no reparo..."
              />
            </div>
          </section>

          <div className="fv-actions">
            {modoGerenciamento ? (
              <button
                type="button"
                className="fv-btn fv-btn-success"
                onClick={async () => {
                  if (!formularioId) return;

                  try {
                    await firebaseFormularioStorage.atualizar(formularioId, formData);

                    await registrarAcaoAuditoria(user, 'EDITAR_FORMULARIO', {
                      formularioId,
                      codigoOS: formData.codigoOS,
                      tipoFormulario: 'LINK',
                      dadosAlterados: formData
                    });

                    setAlteracoesNaoSalvas(false);
                    onFinalizar && onFinalizar(formularioId);
                  } catch (error) {
                    logger.error('Erro ao salvar antes de finalizar:', error);
                    toast.error('Erro ao salvar alterações. Tente novamente.');
                  }
                }}
                disabled={!formularioId}
              >
                <FormIcon name="check" />
                Finalizar Ordem
              </button>
            ) : (
              <button type="button" className="fv-btn fv-btn-ghost" onClick={limparFormulario}>
                <FormIcon name="trash" />
                Limpar Formulário
              </button>
            )}

            <div className="fv-actions-right">
              <button type="button" className="fv-btn fv-btn-secondary" onClick={handleGerarTxt}>
                <FormIcon name="file" />
                Gerar TXT
              </button>

              <button
                type="submit"
                className={`fv-btn ${modoGerenciamento ? 'fv-btn-secondary' : 'fv-btn-primary'}`}
              >
                <FormIcon name="save" />
                {modoGerenciamento ? 'Salvar Alterações' : 'Salvar'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <SelecaoTipoTextoModal
        isOpen={seletorTxtAberto}
        titulo="Gerar TXT da O.S. LINK"
        opcoes={opcoesTxtLINK}
        onSelecionar={handleSelecionarFinalidadeTxt}
        onClose={() => setSeletorTxtAberto(false)}
      />

      <TxtModal
        isOpen={txtModalAberto}
        conteudo={txtConteudo}
        onClose={() => setTxtModalAberto(false)}
        titulo={txtTitulo}
      />
    </div>
  );
};
