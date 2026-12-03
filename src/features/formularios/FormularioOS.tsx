import { logger } from '../../shared/utils/logger';
import React, { useState, useEffect } from 'react';
import { OrdemServico, criarOSVazia } from '../../shared/types/os';
import {
  gerarArquivoCTOAbertura,
  gerarArquivoCTOEnvio,
  gerarArquivoCTOFechamento,
  gerarArquivoCTOMaterial,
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

interface CtoData {
  c: string; // codigo
  e: string; // endereco_completo
  lat: string; // latitude
  lon: string; // longitude
}

type FinalidadeTxtCTO = 'abertura' | 'envio' | 'fechamento' | 'material';

const opcoesTxtCTO: OpcaoTipoTexto[] = [
  {
    id: 'abertura',
    titulo: 'Abertura de O.S',
    descricao: 'Problema, CTO, região, UPC/APC, splitter e nível antes',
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
    descricao: 'Problema, resolução e níveis antes/pos',
    icone: '✅',
  },
  {
    id: 'material',
    titulo: 'Material utilizado',
    descricao: 'Somente o material aplicado na O.S',
    icone: '🧰',
  },
];

const destacarTermo = (texto: string, termo: string): React.ReactNode => {
  const busca = termo.trim();
  if (!busca) return texto;

  const indice = texto.toLowerCase().indexOf(busca.toLowerCase());
  if (indice < 0) return texto;

  return (
    <>
      {texto.slice(0, indice)}
      <mark className="fv-highlight">{texto.slice(indice, indice + busca.length)}</mark>
      {texto.slice(indice + busca.length)}
    </>
  );
};

interface FormularioOSProps {
  onSubmit?: (dados: OrdemServico) => void;
  dadosIniciais?: Partial<OrdemServico>;
  formularioId?: string;
  modoGerenciamento?: boolean;
  onFinalizar?: (formularioId: string) => void;
}

export const FormularioOS: React.FC<FormularioOSProps> = ({ onSubmit, dadosIniciais, formularioId, modoGerenciamento, onFinalizar }) => {
  const { user } = useAuth();
  const [status, setStatus] = useState<StatusFormulario>('pendente');
  const [formData, setFormData] = useState<OrdemServico>(() => {
    if (dadosIniciais) {
      return { ...criarOSVazia(), ...dadosIniciais };
    }
    return criarOSVazia();
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [alteracoesNaoSalvas, setAlteracoesNaoSalvas] = useState(false);

  const [seletorTxtAberto, setSeletorTxtAberto] = useState(false);
  const [txtModalAberto, setTxtModalAberto] = useState(false);
  const [txtConteudo, setTxtConteudo] = useState('');
  const [txtTitulo, setTxtTitulo] = useState('Visualização de Arquivo TXT - CTO');

  // Estados para autocompletar CTO
  const [allCtos, setAllCtos] = useState<CtoData[]>([]);
  const [ctoSuggestions, setCtoSuggestions] = useState<CtoData[]>([]);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const [indiceAtivo, setIndiceAtivo] = useState(-1);
  const [carregandoCtos, setCarregandoCtos] = useState(true);

  useEffect(() => {
    if (dadosIniciais) {
      setFormData({ ...criarOSVazia(), ...dadosIniciais });
      setAlteracoesNaoSalvas(false);
    }
  }, [dadosIniciais]);

  useEffect(() => {
    const carregarBancoCtos = async () => {
      try {
        const response = await fetch('/ctos.json');
        if (response.ok) {
          const data = await response.json();
          setAllCtos(data);
        }
      } catch (err) {
        logger.error('Erro ao carregar banco de dados de CTOs:', err);
      } finally {
        setCarregandoCtos(false);
      }
    };
    carregarBancoCtos();
  }, []);

  const handleChange = (field: keyof OrdemServico, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));

    setAlteracoesNaoSalvas(true);

    if (errors[field]) {
      setErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const filtrarCtos = (val: string) => {
    const termo = val.trim().toLowerCase();

    if (termo.length >= 2) {
      const filtered = allCtos
        .filter(c => c.c.toLowerCase().includes(termo))
        .slice(0, 8);

      setCtoSuggestions(filtered);
      setMostrarSugestoes(true);
      setIndiceAtivo(filtered.length > 0 ? 0 : -1);
    } else {
      setCtoSuggestions([]);
      setMostrarSugestoes(false);
      setIndiceAtivo(-1);
    }
  };

  const handleCtoChange = (val: string) => {
    handleChange('cto', val);
    filtrarCtos(val);
  };

  const selecionarCto = (ctoSel: CtoData) => {
    setFormData(prev => ({
      ...prev,
      cto: ctoSel.c,
      endereco: ctoSel.e || prev.endereco,
      localizacao: ctoSel.lat && ctoSel.lon
        ? `https://www.google.com/maps/search/?api=1&query=${ctoSel.lat},${ctoSel.lon}`
        : prev.localizacao
    }));

    setAlteracoesNaoSalvas(true);
    setMostrarSugestoes(false);
    setIndiceAtivo(-1);

    if (errors.cto) {
      setErrors(prev => ({ ...prev, cto: '' }));
    }
  };

  const handleCtoKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (mostrarSugestoes) {
        e.preventDefault();
        setMostrarSugestoes(false);
      }
      return;
    }

    if (!mostrarSugestoes || ctoSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndiceAtivo(prev => (prev + 1) % ctoSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndiceAtivo(prev => (prev - 1 + ctoSuggestions.length) % ctoSuggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const alvo = ctoSuggestions[indiceAtivo] || ctoSuggestions[0];
      if (alvo) selecionarCto(alvo);
    }
  };

  const validarFormulario = (): boolean => {
    const novosErros: Record<string, string> = {};

    if (!formData.codigoOS.trim()) {
      novosErros.codigoOS = 'Informe o código da O.S.';
    }

    if (!formData.cto.trim()) {
      novosErros.cto = 'Informe a CTO.';
    }

    setErrors(novosErros);

    if (Object.keys(novosErros).length > 0) {
      const primeiroCampo = Object.keys(novosErros)[0];
      document.getElementById(`fv-${primeiroCampo}`)?.focus();
      return false;
    }

    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (validarFormulario()) {
      try {
        logger.log('Dados da O.S:', formData);

        if (formularioId) {
          await firebaseFormularioStorage.atualizar(formularioId, formData);

          await registrarAcaoAuditoria(user, 'EDITAR_FORMULARIO', {
            formularioId,
            codigoOS: formData.codigoOS,
            tipoFormulario: 'CTO',
            dadosAlterados: formData
          });

          toast.success('Ordem de Serviço CTO atualizada com sucesso!');
          setAlteracoesNaoSalvas(false);
        } else {
          const criadoPor = user ? {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName
          } : undefined;
          const formularioSalvo = await firebaseFormularioStorage.salvar('CTO', formData, criadoPor, status);

          await registrarAcaoAuditoria(user, 'CRIAR_FORMULARIO', {
            formularioId: formularioSalvo.id,
            codigoOS: formData.codigoOS,
            tipoFormulario: 'CTO'
          });

          toast.success('Ordem de Serviço CTO salva com sucesso!');

          limparFormulario();
        }

        onSubmit?.(formData);
      } catch (error) {
        logger.error('Erro ao salvar formulário:', error);
        toast.error('Erro ao salvar. Os dados foram salvos localmente e serão sincronizados quando possível.');
      }
    }
  };

  const limparFormulario = () => {
    setFormData(criarOSVazia());
    setErrors({});
    setAlteracoesNaoSalvas(false);
    setMostrarSugestoes(false);
    setIndiceAtivo(-1);
  };

  const handleGerarTxt = () => {
    setSeletorTxtAberto(true);
  };

  const handleSelecionarFinalidadeTxt = (finalidade: string) => {
    try {
      const tipo = finalidade as FinalidadeTxtCTO;
      const geradores: Record<FinalidadeTxtCTO, () => string> = {
        abertura: () => gerarArquivoCTOAbertura(formData),
        envio: () => gerarArquivoCTOEnvio(formData),
        fechamento: () => gerarArquivoCTOFechamento(formData),
        material: () => gerarArquivoCTOMaterial(formData),
      };
      const titulos: Record<FinalidadeTxtCTO, string> = {
        abertura: 'TXT - Abertura de O.S - CTO',
        envio: 'TXT - Envio de O.S - CTO',
        fechamento: 'TXT - Fechamento de O.S - CTO',
        material: 'TXT - Material Utilizado - CTO',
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

  return (
    <div style={{ ...formContainerStyle, maxWidth: '960px' }}>
      <div style={formCardStyle}>
        <form onSubmit={handleSubmit} className="fv-form" noValidate>
          <FormHeader
            tipo="CTO"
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
                <label className="fv-label" htmlFor="fv-codigoOS">
                  Código da O.S <span className="fv-required">*</span>
                </label>
                <input
                  id="fv-codigoOS"
                  type="text"
                  className="fv-control"
                  value={formData.codigoOS}
                  onChange={(e) => handleChange('codigoOS', e.target.value)}
                  placeholder="Ex: OS-2024-001"
                  aria-invalid={!!errors.codigoOS}
                  aria-describedby={errors.codigoOS ? 'fv-erro-codigoOS' : undefined}
                />
                {errors.codigoOS && (
                  <p className="fv-error" id="fv-erro-codigoOS" role="alert">
                    <FormIcon name="alert" size={13} /> {errors.codigoOS}
                  </p>
                )}
              </div>

              {!modoGerenciamento && (
                <div>
                  <label className="fv-label" htmlFor="fv-status">Status inicial</label>
                  <select
                    id="fv-status"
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

              <div style={{ position: 'relative' }}>
                <label className="fv-label" htmlFor="fv-cto">
                  CTO <span className="fv-required">*</span>
                </label>
                <input
                  id="fv-cto"
                  type="text"
                  className="fv-control"
                  value={formData.cto}
                  onChange={(e) => handleCtoChange(e.target.value)}
                  onBlur={() => setTimeout(() => setMostrarSugestoes(false), 200)}
                  onFocus={() => {
                    if (formData.cto.trim().length >= 2) {
                      filtrarCtos(formData.cto);
                    }
                  }}
                  onKeyDown={handleCtoKeyDown}
                  placeholder="Ex: CTO-ABC-001"
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={mostrarSugestoes}
                  aria-controls="fv-sugestoes"
                  aria-activedescendant={mostrarSugestoes && indiceAtivo >= 0 ? `fv-sugestao-${indiceAtivo}` : undefined}
                  aria-invalid={!!errors.cto}
                  aria-describedby={errors.cto ? 'fv-erro-cto' : undefined}
                />
                {errors.cto && (
                  <p className="fv-error" id="fv-erro-cto" role="alert">
                    <FormIcon name="alert" size={13} /> {errors.cto}
                  </p>
                )}

                {mostrarSugestoes && (
                  <ul className="fv-suggestions" id="fv-sugestoes" role="listbox">
                    {carregandoCtos ? (
                      <li className="fv-suggestion-empty">Carregando base de CTOs...</li>
                    ) : ctoSuggestions.length === 0 ? (
                      <li className="fv-suggestion-empty">Nenhuma CTO encontrada.</li>
                    ) : (
                      ctoSuggestions.map((suggestion, idx) => (
                        <li
                          key={`${suggestion.c}-${idx}`}
                          id={`fv-sugestao-${idx}`}
                          role="option"
                          aria-selected={indiceAtivo === idx}
                          className="fv-suggestion"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selecionarCto(suggestion)}
                          onMouseEnter={() => setIndiceAtivo(idx)}
                        >
                          <div className="fv-suggestion-codigo">
                            {destacarTermo(suggestion.c, formData.cto)}
                          </div>
                          <div className="fv-suggestion-endereco">
                            {suggestion.e}
                          </div>
                        </li>
                      ))
                    )}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="pin" />
              Local e Região
            </h3>
            <div className="fv-grid fv-grid-regiao">
              <div>
                <label className="fv-label" htmlFor="fv-regiao">Região</label>
                <input
                  id="fv-regiao"
                  type="text"
                  className="fv-control"
                  value={formData.regiao}
                  onChange={(e) => handleChange('regiao', e.target.value)}
                  placeholder="Ex: Centro, Norte, Sul"
                />
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-endereco">Endereço</label>
                <input
                  id="fv-endereco"
                  type="text"
                  className="fv-control"
                  value={formData.endereco}
                  onChange={(e) => handleChange('endereco', e.target.value)}
                  placeholder="Endereço completo do local da O.S"
                />
              </div>

              <div className="fv-span-2">
                <label className="fv-label" htmlFor="fv-localizacao">Localização</label>
                <input
                  id="fv-localizacao"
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
            <h3 className="fv-section-title">
              <FormIcon name="network" />
              CTO
            </h3>
            <div className="fv-grid fv-grid-3">
              <div>
                <label className="fv-label" htmlFor="fv-splitter">Splitter</label>
                <input
                  id="fv-splitter"
                  type="text"
                  className="fv-control"
                  value={formData.splitter}
                  onChange={(e) => handleChange('splitter', e.target.value)}
                  placeholder="Ex: SP-001"
                />
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-upc">UPC ou APC</label>
                <input
                  id="fv-upc"
                  type="text"
                  className="fv-control"
                  value={formData.upcOuApc}
                  onChange={(e) => handleChange('upcOuApc', e.target.value)}
                  placeholder="Ex: UPC-001 ou APC-002"
                />
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-identificada">Identificada [S/N]</label>
                <select
                  id="fv-identificada"
                  className="fv-control"
                  value={formData.identificada}
                  onChange={(e) => handleChange('identificada', e.target.value)}
                >
                  <option value="">Selecione...</option>
                  <option value="S">Sim</option>
                  <option value="N">Não</option>
                </select>
              </div>
            </div>
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="signal" />
              Níveis de Sinal
            </h3>
            <div className="fv-grid fv-grid-2">
              <div>
                <label className="fv-label" htmlFor="fv-nivel-antes">Nível antes</label>
                <div className="fv-input-group">
                  <input
                    id="fv-nivel-antes"
                    type="text"
                    className="fv-control"
                    value={formData.nivelAntes}
                    onChange={(e) => handleChange('nivelAntes', e.target.value)}
                    placeholder="Ex: -15"
                  />
                  <span className="fv-input-suffix">dBm</span>
                </div>
              </div>

              <div>
                <label className="fv-label" htmlFor="fv-nivel-depois">Nível depois</label>
                <div className="fv-input-group">
                  <input
                    id="fv-nivel-depois"
                    type="text"
                    className="fv-control"
                    value={formData.nivelPos}
                    onChange={(e) => handleChange('nivelPos', e.target.value)}
                    placeholder="Ex: -10"
                  />
                  <span className="fv-input-suffix">dBm</span>
                </div>
              </div>
            </div>
          </section>

          <section className="fv-section">
            <h3 className="fv-section-title">
              <FormIcon name="wrench" />
              Detalhes da O.S
            </h3>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-problema">Problema</label>
              <textarea
                id="fv-problema"
                className="fv-control"
                value={formData.problema}
                onChange={(e) => handleChange('problema', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva detalhadamente o problema encontrado..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label className="fv-label" htmlFor="fv-resolucao">Resolução</label>
              <textarea
                id="fv-resolucao"
                className="fv-control"
                value={formData.resolucao}
                onChange={(e) => handleChange('resolucao', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva as ações tomadas para resolver o problema..."
              />
            </div>

            <div>
              <label className="fv-label" htmlFor="fv-material">Material utilizado</label>
              <textarea
                id="fv-material"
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
                      tipoFormulario: 'CTO',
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
        titulo="Gerar TXT da O.S. CTO"
        opcoes={opcoesTxtCTO}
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
