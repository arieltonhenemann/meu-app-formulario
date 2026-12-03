import { logger } from '../../shared/utils/logger';
import React, { useState, useEffect } from 'react';
import {
  OrdemServicoPON,
  PontoPON,
  criarPONVazia,
  criarPontoPONVazio,
  normalizarPON
} from '../../shared/types/pon';
import {
  gerarArquivoPONAbertura,
  gerarArquivoPONEnvio,
  gerarArquivoPONFechamento,
  gerarArquivoPONMaterial,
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

type FinalidadeTxtPON = 'abertura' | 'envio' | 'fechamento' | 'material';

const opcoesTxtPON: OpcaoTipoTexto[] = [
  {
    id: 'abertura',
    titulo: 'Abertura de O.S',
    descricao: 'Problema, região, clientes afetados e pontos PON',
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
    descricao: 'Problema e resolução',
    icone: '✅',
  },
  {
    id: 'material',
    titulo: 'Material utilizado',
    descricao: 'Somente o material aplicado na O.S',
    icone: '🧰',
  },
];

interface FormularioPONProps {
  onSubmit?: (dados: OrdemServicoPON) => void;
  dadosIniciais?: Partial<OrdemServicoPON>;
  formularioId?: string;
  modoGerenciamento?: boolean;
  onFinalizar?: (formularioId: string) => void;
}

export const FormularioPON: React.FC<FormularioPONProps> = ({ onSubmit, dadosIniciais, formularioId, modoGerenciamento, onFinalizar }) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFormulario>('pendente');
  const [formData, setFormData] = useState<OrdemServicoPON>(() => normalizarPON(dadosIniciais));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alteracoesNaoSalvas, setAlteracoesNaoSalvas] = useState(false);

  const [seletorTxtAberto, setSeletorTxtAberto] = useState(false);
  const [txtModalAberto, setTxtModalAberto] = useState(false);
  const [txtConteudo, setTxtConteudo] = useState('');
  const [txtTitulo, setTxtTitulo] = useState('Visualização de Arquivo TXT - PON');

  useEffect(() => {
    if (dadosIniciais) {
      setFormData(normalizarPON(dadosIniciais));
      setAlteracoesNaoSalvas(false);
    }
  }, [dadosIniciais]);

  const limparErro = (field: string) => {
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const handleChange = (
    field: keyof Omit<OrdemServicoPON, 'pontos' | 'pon' | 'placa' | 'porta'>,
    value: string
  ) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
    setAlteracoesNaoSalvas(true);
    limparErro(field);
  };

  const handlePontoChange = (pontoId: string, field: keyof Omit<PontoPON, 'id'>, value: string) => {
    setFormData(prev => ({
      ...prev,
      pontos: prev.pontos.map(ponto =>
        ponto.id === pontoId
          ? { ...ponto, [field]: value }
          : ponto
      )
    }));
    setAlteracoesNaoSalvas(true);
  };

  const adicionarPonto = () => {
    setFormData(prev => ({
      ...prev,
      pontos: [...prev.pontos, criarPontoPONVazio()]
    }));
    setAlteracoesNaoSalvas(true);
  };

  const removerPonto = (pontoId: string) => {
    setFormData(prev => ({
      ...prev,
      pontos: prev.pontos.filter(ponto => ponto.id !== pontoId)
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
      document.getElementById('fv-pon-codigoOS')?.focus();
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validarFormulario()) return;

    try {
      logger.log('Dados da O.S PON:', formData);

      if (formularioId) {
        await firebaseFormularioStorage.atualizar(formularioId, formData);

        await registrarAcaoAuditoria(user, 'EDITAR_FORMULARIO', {
          formularioId,
          codigoOS: formData.codigoOS,
          tipoFormulario: 'PON',
          dadosAlterados: formData
        });

        toast.success('Ordem de Serviço PON atualizada com sucesso!');
        setAlteracoesNaoSalvas(false);
      } else {
        const criadoPor = user ? {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName
        } : undefined;
        const formularioSalvo = await firebaseFormularioStorage.salvar('PON', formData, criadoPor, status);

        await registrarAcaoAuditoria(user, 'CRIAR_FORMULARIO', {
          formularioId: formularioSalvo.id,
          codigoOS: formData.codigoOS,
          tipoFormulario: 'PON'
        });

        toast.success('Ordem de Serviço PON salva com sucesso!');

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
      const tipo = finalidade as FinalidadeTxtPON;
      const geradores: Record<FinalidadeTxtPON, () => string> = {
        abertura: () => gerarArquivoPONAbertura(formData),
        envio: () => gerarArquivoPONEnvio(formData),
        fechamento: () => gerarArquivoPONFechamento(formData),
        material: () => gerarArquivoPONMaterial(formData),
      };
      const titulos: Record<FinalidadeTxtPON, string> = {
        abertura: 'TXT - Abertura de O.S - PON',
        envio: 'TXT - Envio de O.S - PON',
        fechamento: 'TXT - Fechamento de O.S - PON',
        material: 'TXT - Material Utilizado - PON',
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
    setFormData(criarPONVazia());
    setErrors({});
    setAlteracoesNaoSalvas(false);
  };

  return (
    <div style={{ ...formContainerStyle, maxWidth: '960px' }}>
      <div style={formCardStyle}>
        <form
          onSubmit={handleSubmit}
          className="fv-form"
          style={{ '--fv-accent': '#28a745', '--fv-accent-soft': 'rgba(40, 167, 69, 0.12)' } as React.CSSProperties}
          noValidate
        >
          <FormHeader
            tipo="PON"
            editando={!!formularioId}
            dataHoraAbertura={formData.dataHoraAbertura}
            alteracoesNaoSalvas={alteracoesNaoSalvas}
          />

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="id" />
              Identificação
            </h3>
            <div className="fv-grid fv-grid-2">
              <div>
                <label className="fv-label" htmlFor="fv-pon-codigoOS">
                  Código da O.S <span className="fv-required">*</span>
                </label>
                <input
                  id="fv-pon-codigoOS"
                  type="text"
                  className="fv-control"
                  value={formData.codigoOS}
                  onChange={(e) => handleChange('codigoOS', e.target.value)}
                  placeholder="Ex: 123456"
                  aria-invalid={!!errors.codigoOS}
                  aria-describedby={errors.codigoOS ? 'fv-pon-erro-codigoOS' : undefined}
                />
                {errors.codigoOS && (
                  <p className="fv-error" id="fv-pon-erro-codigoOS" role="alert">
                    <FormIcon name="alert" size={13} /> {errors.codigoOS}
                  </p>
                )}
              </div>

              {!modoGerenciamento && (
                <div>
                  <label className="fv-label" htmlFor="fv-pon-status">Status inicial</label>
                  <select
                    id="fv-pon-status"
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
            </div>
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="pin" />
              Local e Região
            </h3>
            <div className="fv-grid fv-grid-regiao">
              <div>
                <label className="fv-label" htmlFor="fv-pon-regiao">Região</label>
                <input
                  id="fv-pon-regiao"
                  type="text"
                  className="fv-control"
                  value={formData.regiao}
                  onChange={(e) => handleChange('regiao', e.target.value)}
                  placeholder="Ex: Atuba, Palmares, etc."
                />
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-pon-endereco">Endereço</label>
                <input
                  id="fv-pon-endereco"
                  type="text"
                  className="fv-control"
                  value={formData.endereco}
                  onChange={(e) => handleChange('endereco', e.target.value)}
                  placeholder="Endereço completo do local da O.S"
                />
              </div>

              <div className="fv-span-2">
                <label className="fv-label" htmlFor="fv-pon-localizacao">Localização</label>
                <input
                  id="fv-pon-localizacao"
                  type="text"
                  className="fv-control"
                  value={formData.localizacao}
                  onChange={(e) => handleChange('localizacao', e.target.value)}
                  placeholder="Pontos de referência, coordenadas, etc."
                />
              </div>
            </div>
          </section>

          <section className="fv-section">
            <div className="fv-section-head">
              <h3 className="fv-section-title">
                <FormIcon name="network" />
                Pontos PON <span className="fv-count">({formData.pontos.length})</span>
              </h3>
              <button type="button" className="fv-btn fv-btn-primary fv-btn-sm" onClick={adicionarPonto}>
                <FormIcon name="plus" size={14} />
                Adicionar PON
              </button>
            </div>

            {formData.pontos.map((ponto, index) => (
              <div key={ponto.id} className="fv-item">
                <div className="fv-item-head">
                  <h4 className="fv-item-title">
                    <FormIcon name="network" size={14} />
                    PON {index + 1}
                  </h4>

                  {formData.pontos.length > 1 && (
                    <button
                      type="button"
                      className="fv-btn fv-btn-ghost fv-btn-sm"
                      onClick={() => removerPonto(ponto.id)}
                    >
                      <FormIcon name="trash" size={14} />
                      Remover
                    </button>
                  )}
                </div>

                <div className="fv-grid fv-grid-3 fv-grid-tight">
                  <div>
                    <label className="fv-label" htmlFor={`fv-pon-${ponto.id}-pon`}>PON</label>
                    <input
                      id={`fv-pon-${ponto.id}-pon`}
                      type="text"
                      className="fv-control"
                      value={ponto.pon}
                      onChange={(e) => handlePontoChange(ponto.id, 'pon', e.target.value)}
                      placeholder="Ex: AT 505"
                    />
                  </div>

                  <div>
                    <label className="fv-label" htmlFor={`fv-pon-${ponto.id}-placa`}>Placa</label>
                    <input
                      id={`fv-pon-${ponto.id}-placa`}
                      type="text"
                      className="fv-control"
                      value={ponto.placa}
                      onChange={(e) => handlePontoChange(ponto.id, 'placa', e.target.value)}
                      placeholder="Ex: Placa 1"
                    />
                  </div>

                  <div>
                    <label className="fv-label" htmlFor={`fv-pon-${ponto.id}-porta`}>Porta</label>
                    <input
                      id={`fv-pon-${ponto.id}-porta`}
                      type="text"
                      className="fv-control"
                      value={ponto.porta}
                      onChange={(e) => handlePontoChange(ponto.id, 'porta', e.target.value)}
                      placeholder="Ex: Porta 1"
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="signal" />
              Indicadores
            </h3>
            <div className="fv-grid fv-grid-2">
              <div>
                <label className="fv-label" htmlFor="fv-pon-clientes">Clientes afetados</label>
                <input
                  id="fv-pon-clientes"
                  type="text"
                  className="fv-control"
                  value={formData.clientesAfetados}
                  onChange={(e) => handleChange('clientesAfetados', e.target.value)}
                  placeholder="Ex: 15 clientes"
                />
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-pon-media-nivel">Média de nível POS</label>
                <input
                  id="fv-pon-media-nivel"
                  type="text"
                  className="fv-control"
                  value={formData.mediaNivelPos}
                  onChange={(e) => handleChange('mediaNivelPos', e.target.value)}
                  placeholder="Ex: -12 dBm"
                />
              </div>
            </div>
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="wrench" />
              Detalhes da O.S
            </h3>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-pon-problema">Problema</label>
              <textarea
                id="fv-pon-problema"
                className="fv-control"
                value={formData.problema}
                onChange={(e) => handleChange('problema', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva o problema encontrado na PON..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-pon-resolucao">Resolução</label>
              <textarea
                id="fv-pon-resolucao"
                className="fv-control"
                value={formData.resolucao}
                onChange={(e) => handleChange('resolucao', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva as ações tomadas para resolver o problema..."
              />
            </div>

            <div>
              <label className="fv-label" htmlFor="fv-pon-material">Material utilizado</label>
              <textarea
                id="fv-pon-material"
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
                      tipoFormulario: 'PON',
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
        titulo="Gerar TXT da O.S. PON"
        opcoes={opcoesTxtPON}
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
