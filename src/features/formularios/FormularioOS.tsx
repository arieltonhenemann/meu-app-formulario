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
import { CtoIcon } from './CtoIcon';
import './ctoForm.css';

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
      <mark className="cto-highlight">{texto.slice(indice, indice + busca.length)}</mark>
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
      document.getElementById(`cto-${primeiroCampo}`)?.focus();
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
        <form onSubmit={handleSubmit} className="cto-form" noValidate>
          <header className="cto-header">
            <div>
              <div className="cto-eyebrow">Ordem de Serviço</div>
              <div className="cto-title-row">
                <h2 className="cto-title">{formularioId ? 'Editar O.S' : 'Nova O.S'}</h2>
                <span className="cto-badge">CTO</span>
              </div>
              <div className="cto-meta">
                <span>Abertura: <strong>{formData.dataHoraAbertura || '—'}</strong></span>
              </div>
            </div>

            {alteracoesNaoSalvas && (
              <span className="cto-dirty">
                <span className="cto-dirty-dot" />
                Alterações não salvas
              </span>
            )}
          </header>

          <section className="cto-section">
            <h3 className="cto-section-title">
              <CtoIcon name="id" />
              Identificação
            </h3>
            <div className={`cto-grid ${!modoGerenciamento ? 'cto-grid-3' : 'cto-grid-2'}`}>
              <div>
                <label className="cto-label" htmlFor="cto-codigoOS">
                  Código da O.S <span className="cto-required">*</span>
                </label>
                <input
                  id="cto-codigoOS"
                  type="text"
                  className="cto-control"
                  value={formData.codigoOS}
                  onChange={(e) => handleChange('codigoOS', e.target.value)}
                  placeholder="Ex: OS-2024-001"
                  aria-invalid={!!errors.codigoOS}
                  aria-describedby={errors.codigoOS ? 'cto-erro-codigoOS' : undefined}
                />
                {errors.codigoOS && (
                  <p className="cto-error" id="cto-erro-codigoOS" role="alert">
                    <CtoIcon name="alert" size={13} /> {errors.codigoOS}
                  </p>
                )}
              </div>

              {!modoGerenciamento && (
                <div>
                  <label className="cto-label" htmlFor="cto-status">Status inicial</label>
                  <select
                    id="cto-status"
                    className="cto-control"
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
                <label className="cto-label" htmlFor="cto-cto">
                  CTO <span className="cto-required">*</span>
                </label>
                <input
                  id="cto-cto"
                  type="text"
                  className="cto-control"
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
                  aria-controls="cto-sugestoes"
                  aria-activedescendant={mostrarSugestoes && indiceAtivo >= 0 ? `cto-sugestao-${indiceAtivo}` : undefined}
                  aria-invalid={!!errors.cto}
                  aria-describedby={errors.cto ? 'cto-erro-cto' : undefined}
                />
                {errors.cto && (
                  <p className="cto-error" id="cto-erro-cto" role="alert">
                    <CtoIcon name="alert" size={13} /> {errors.cto}
                  </p>
                )}

                {mostrarSugestoes && (
                  <ul className="cto-suggestions" id="cto-sugestoes" role="listbox">
                    {carregandoCtos ? (
                      <li className="cto-suggestion-empty">Carregando base de CTOs...</li>
                    ) : ctoSuggestions.length === 0 ? (
                      <li className="cto-suggestion-empty">Nenhuma CTO encontrada.</li>
                    ) : (
                      ctoSuggestions.map((suggestion, idx) => (
                        <li
                          key={`${suggestion.c}-${idx}`}
                          id={`cto-sugestao-${idx}`}
                          role="option"
                          aria-selected={indiceAtivo === idx}
                          className="cto-suggestion"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selecionarCto(suggestion)}
                          onMouseEnter={() => setIndiceAtivo(idx)}
                        >
                          <div className="cto-suggestion-codigo">
                            {destacarTermo(suggestion.c, formData.cto)}
                          </div>
                          <div className="cto-suggestion-endereco">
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

          <section className="cto-section">
            <h3 className="cto-section-title">
              <CtoIcon name="pin" />
              Local e Região
            </h3>
            <div className="cto-grid cto-grid-regiao">
              <div>
                <label className="cto-label" htmlFor="cto-regiao">Região</label>
                <input
                  id="cto-regiao"
                  type="text"
                  className="cto-control"
                  value={formData.regiao}
                  onChange={(e) => handleChange('regiao', e.target.value)}
                  placeholder="Ex: Centro, Norte, Sul"
                />
              </div>

              <div>
                <label className="cto-label" htmlFor="cto-endereco">Endereço</label>
                <input
                  id="cto-endereco"
                  type="text"
                  className="cto-control"
                  value={formData.endereco}
                  onChange={(e) => handleChange('endereco', e.target.value)}
                  placeholder="Endereço completo do local da O.S"
                />
              </div>

              <div className="cto-span-2">
                <label className="cto-label" htmlFor="cto-localizacao">Localização</label>
                <input
                  id="cto-localizacao"
                  type="text"
                  className="cto-control"
                  value={formData.localizacao}
                  onChange={(e) => handleChange('localizacao', e.target.value)}
                  placeholder="Pontos de referência, coordenadas, etc."
                />
              </div>
            </div>
          </section>

          <section className="cto-section">
            <h3 className="cto-section-title">
              <CtoIcon name="network" />
              CTO
            </h3>
            <div className="cto-grid cto-grid-3">
              <div>
                <label className="cto-label" htmlFor="cto-splitter">Splitter</label>
                <input
                  id="cto-splitter"
                  type="text"
                  className="cto-control"
                  value={formData.splitter}
                  onChange={(e) => handleChange('splitter', e.target.value)}
                  placeholder="Ex: SP-001"
                />
              </div>

              <div>
                <label className="cto-label" htmlFor="cto-upc">UPC ou APC</label>
                <input
                  id="cto-upc"
                  type="text"
                  className="cto-control"
                  value={formData.upcOuApc}
                  onChange={(e) => handleChange('upcOuApc', e.target.value)}
                  placeholder="Ex: UPC-001 ou APC-002"
                />
              </div>

              <div>
                <label className="cto-label" htmlFor="cto-identificada">Identificada [S/N]</label>
                <select
                  id="cto-identificada"
                  className="cto-control"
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

          <section className="cto-section">
            <h3 className="cto-section-title">
              <CtoIcon name="signal" />
              Níveis de Sinal
            </h3>
            <div className="cto-grid cto-grid-2">
              <div>
                <label className="cto-label" htmlFor="cto-nivel-antes">Nível antes</label>
                <div className="cto-input-group">
                  <input
                    id="cto-nivel-antes"
                    type="text"
                    className="cto-control"
                    value={formData.nivelAntes}
                    onChange={(e) => handleChange('nivelAntes', e.target.value)}
                    placeholder="Ex: -15"
                  />
                  <span className="cto-input-suffix">dBm</span>
                </div>
              </div>

              <div>
                <label className="cto-label" htmlFor="cto-nivel-depois">Nível depois</label>
                <div className="cto-input-group">
                  <input
                    id="cto-nivel-depois"
                    type="text"
                    className="cto-control"
                    value={formData.nivelPos}
                    onChange={(e) => handleChange('nivelPos', e.target.value)}
                    placeholder="Ex: -10"
                  />
                  <span className="cto-input-suffix">dBm</span>
                </div>
              </div>
            </div>
          </section>

          <section className="cto-section">
            <h3 className="cto-section-title">
              <CtoIcon name="wrench" />
              Detalhes da O.S
            </h3>

            <div style={{ marginBottom: '16px' }}>
              <label className="cto-label" htmlFor="cto-problema">Problema</label>
              <textarea
                id="cto-problema"
                className="cto-control"
                value={formData.problema}
                onChange={(e) => handleChange('problema', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva detalhadamente o problema encontrado..."
              />
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label className="cto-label" htmlFor="cto-resolucao">Resolução</label>
              <textarea
                id="cto-resolucao"
                className="cto-control"
                value={formData.resolucao}
                onChange={(e) => handleChange('resolucao', e.target.value)}
                style={{ minHeight: '88px' }}
                placeholder="Descreva as ações tomadas para resolver o problema..."
              />
            </div>

            <div>
              <label className="cto-label" htmlFor="cto-material">Material utilizado</label>
              <textarea
                id="cto-material"
                className="cto-control"
                value={formData.materialUtilizado}
                onChange={(e) => handleChange('materialUtilizado', e.target.value)}
                style={{ minHeight: '72px' }}
                placeholder="Liste os materiais utilizados no reparo..."
              />
            </div>
          </section>

          <div className="cto-actions">
            {modoGerenciamento ? (
              <button
                type="button"
                className="cto-btn cto-btn-success"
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
                <CtoIcon name="check" />
                Finalizar Ordem
              </button>
            ) : (
              <button type="button" className="cto-btn cto-btn-ghost" onClick={limparFormulario}>
                <CtoIcon name="trash" />
                Limpar Formulário
              </button>
            )}

            <div className="cto-actions-right">
              <button type="button" className="cto-btn cto-btn-secondary" onClick={handleGerarTxt}>
                <CtoIcon name="file" />
                Gerar TXT
              </button>

              <button
                type="submit"
                className={`cto-btn ${modoGerenciamento ? 'cto-btn-secondary' : 'cto-btn-primary'}`}
              >
                <CtoIcon name="save" />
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
