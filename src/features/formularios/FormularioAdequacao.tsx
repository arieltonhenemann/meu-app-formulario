import { logger } from '../../shared/utils/logger';
import React, { useState, useEffect } from 'react';
import {
    OrdemServicoAdequacao,
    ServicoAdequacao,
    criarAdequacaoVazia,
    criarServicoAdequacao,
    normalizarAdequacao,
    TIPOS_SERVICO_ADEQUACAO
} from '../../shared/types/adequacao';
import {
    gerarArquivoADEQUACAOAbertura,
    gerarArquivoADEQUACAOEnvio,
    gerarArquivoADEQUACAOFechamento,
    gerarArquivoADEQUACAOMaterial,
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

type FinalidadeTxtAdequacao = 'abertura' | 'envio' | 'fechamento' | 'material';

const opcoesTxtAdequacao: OpcaoTipoTexto[] = [
    {
        id: 'abertura',
        titulo: 'Abertura de O.S',
        descricao: 'Problema e região',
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
        descricao: 'Problema, resolução e serviços configurados',
        icone: '✅',
    },
    {
        id: 'material',
        titulo: 'Material utilizado',
        descricao: 'Somente o material aplicado na O.S',
        icone: '🧰',
    },
];

interface FormularioAdequacaoProps {
    onSubmit?: (dados: OrdemServicoAdequacao) => void;
    dadosIniciais?: Partial<OrdemServicoAdequacao>;
    formularioId?: string;
    modoGerenciamento?: boolean;
    onFinalizar?: (formularioId: string) => void;
}

export const FormularioAdequacao: React.FC<FormularioAdequacaoProps> = ({ onSubmit, dadosIniciais, formularioId, modoGerenciamento, onFinalizar }) => {
    const { user } = useAuth();
    const [status, setStatus] = useState<StatusFormulario>('pendente');
    const [formData, setFormData] = useState<OrdemServicoAdequacao>(() => normalizarAdequacao(dadosIniciais));
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [alteracoesNaoSalvas, setAlteracoesNaoSalvas] = useState(false);
    const [seletorTxtAberto, setSeletorTxtAberto] = useState(false);
    const [txtModalAberto, setTxtModalAberto] = useState(false);
    const [txtConteudo, setTxtConteudo] = useState('');
    const [txtTitulo, setTxtTitulo] = useState('Visualização de Arquivo TXT - ADEQUAÇÃO');

    useEffect(() => {
        if (dadosIniciais) {
            setFormData(normalizarAdequacao(dadosIniciais));
            setAlteracoesNaoSalvas(false);
        }
    }, [dadosIniciais]);

    const limparErro = (field: string) => {
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: '' }));
        }
    };

    const handleChange = (field: keyof OrdemServicoAdequacao, value: string) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
        setAlteracoesNaoSalvas(true);
        limparErro(field);
    };

    const handleServicoChange = (
        servicoId: string,
        field: keyof Omit<ServicoAdequacao, 'id' | 'tipo'>,
        value: string
    ) => {
        setFormData(prev => ({
            ...prev,
            servicos: prev.servicos.map(servico =>
                servico.id === servicoId
                    ? { ...servico, [field]: value }
                    : servico
            )
        }));
        setAlteracoesNaoSalvas(true);
    };

    const alterarTipoServico = (servicoId: string, tipo: ServicoAdequacao['tipo']) => {
        setFormData(prev => ({
            ...prev,
            servicos: prev.servicos.map(servico =>
                servico.id === servicoId
                    ? { ...servico, tipo }
                    : servico
            )
        }));
        setAlteracoesNaoSalvas(true);
    };

    const adicionarServico = () => {
        setFormData(prev => ({
            ...prev,
            servicos: [...prev.servicos, criarServicoAdequacao()]
        }));
        setAlteracoesNaoSalvas(true);
    };

    const removerServico = (servicoId: string) => {
        setFormData(prev => ({
            ...prev,
            servicos: prev.servicos.filter(servico => servico.id !== servicoId)
        }));
        setAlteracoesNaoSalvas(true);
    };

    const campoServico = (
        label: string,
        servicoId: string,
        field: keyof Omit<ServicoAdequacao, 'id' | 'tipo'>,
        placeholder: string
    ) => (
        <div>
            <label className="fv-label" htmlFor={`fv-adeq-${servicoId}-${field}`}>{label}</label>
            <input
                id={`fv-adeq-${servicoId}-${field}`}
                type="text"
                value={formData.servicos.find(servico => servico.id === servicoId)?.[field] || ''}
                onChange={(e) => handleServicoChange(servicoId, field, e.target.value)}
                className="fv-control"
                placeholder={placeholder}
            />
        </div>
    );

    const renderCamposServico = (servico: ServicoAdequacao) => {
        switch (servico.tipo) {
            case 'LANCAMENTO':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Tipo de fibra', servico.id, 'tipoFibra', 'Ex: FIBRA DE 6fo')}
                        {campoServico('Metragem inicial', servico.id, 'metragemInicial', 'Ex: 3KM')}
                        {campoServico('Metragem final', servico.id, 'metragemFinal', 'Ex: 3KM')}
                        {campoServico('Metragem cordoalha', servico.id, 'metragemCordoalha', 'Ex: 2KM')}
                        {campoServico('Metragem total', servico.id, 'metragemTotal', 'Ex: 10KM')}
                        {campoServico('Ponto A', servico.id, 'pontoA', 'Ex: CTO-001')}
                        {campoServico('Ponto B', servico.id, 'pontoB', 'Ex: CTO-002')}
                    </div>
                );
            case 'ADEQUACAO_CONDOMINIO':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Condomínio', servico.id, 'condominio', 'Ex: Residencial Central')}
                        {campoServico('Quantidade de blocos', servico.id, 'quantidadeBlocos', 'Ex: 4')}
                        {campoServico('Metragem inicial', servico.id, 'metragemInicial', 'Ex: 3KM')}
                        {campoServico('Metragem final', servico.id, 'metragemFinal', 'Ex: 3KM')}
                        {campoServico('Metragem aérea', servico.id, 'metragemAerea', 'Ex: 2KM')}
                        {campoServico('Metragem subterrânea', servico.id, 'metragemSubterranea', 'Ex: 1KM')}
                    </div>
                );
            case 'ADEQUACAO_POSTE':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Localização', servico.id, 'localizacao', 'Ex: Rua das Flores, 120')}
                        {campoServico('Quantidade de postes', servico.id, 'quantidadePostes', 'Ex: 3')}
                    </div>
                );
            case 'RETIRADA_CABO':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Localização', servico.id, 'localizacao', 'Ex: Rua das Flores, 120')}
                        {campoServico('Ponto A', servico.id, 'pontoA', 'Ex: CTO-001')}
                        {campoServico('Ponto B', servico.id, 'pontoB', 'Ex: CTO-002')}
                        {campoServico('Metragem retirada', servico.id, 'metragemRetirada', 'Ex: 500M')}
                    </div>
                );
            case 'ACAO_COPEL':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Localização', servico.id, 'localizacao', 'Ex: Rua das Flores, 120')}
                        {campoServico('Ponto A', servico.id, 'pontoA', 'Ex: CTO-001')}
                        {campoServico('Ponto B', servico.id, 'pontoB', 'Ex: CTO-002')}
                    </div>
                );
            case 'TROCA_PLAQUETAS':
                return (
                    <div className="fv-grid fv-grid-2 fv-grid-tight">
                        {campoServico('Quantidade de postes', servico.id, 'quantidadePostes', 'Ex: 5')}
                        {campoServico('Região', servico.id, 'regiao', 'Ex: ATUBA')}
                    </div>
                );
            default:
                return (
                    <p className="fv-note">
                        Selecione o tipo de serviço para exibir os campos correspondentes.
                    </p>
                );
        }
    };

    const validarFormulario = (): boolean => {
        const novosErros: Record<string, string> = {};

        if (!formData.codigoOS.trim()) {
            novosErros.codigoOS = 'Informe o código da O.S.';
        }

        setErrors(novosErros);

        if (Object.keys(novosErros).length > 0) {
            document.getElementById('fv-adeq-codigoOS')?.focus();
            return false;
        }

        return true;
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validarFormulario()) return;

        try {
            logger.log('Dados da O.S:', formData);

                if (formularioId) {
                    await firebaseFormularioStorage.atualizar(formularioId, formData);

                    await registrarAcaoAuditoria(user, 'EDITAR_FORMULARIO', {
                        formularioId,
                        codigoOS: formData.codigoOS,
                        tipoFormulario: 'ADEQUACAO',
                        dadosAlterados: formData
                    });

                    toast.success('Ordem de Serviço ADEQUAÇÃO atualizada com sucesso!');
                    setAlteracoesNaoSalvas(false);
                } else {
                    const criadoPor = user ? {
                        uid: user.uid,
                        email: user.email || '',
                        displayName: user.displayName
                    } : undefined;
                    const formularioSalvo = await firebaseFormularioStorage.salvar('ADEQUACAO', formData, criadoPor, status);

                    await registrarAcaoAuditoria(user, 'CRIAR_FORMULARIO', {
                        formularioId: formularioSalvo.id,
                        codigoOS: formData.codigoOS,
                        tipoFormulario: 'ADEQUACAO'
                    });

                    toast.success('Ordem de Serviço ADEQUAÇÃO salva com sucesso!');

                    limparFormulario();
                }

                onSubmit?.(formData);
        } catch (error) {
            logger.error('Erro ao salvar formulário:', error);
            toast.error('Erro ao salvar. Os dados foram salvos localmente e serão sincronizados quando possível.');
        }
    };

    const limparFormulario = () => {
        setFormData(criarAdequacaoVazia());
        setErrors({});
        setAlteracoesNaoSalvas(false);
    };

    const handleGerarTxt = () => {
        setSeletorTxtAberto(true);
    };

    const handleSelecionarFinalidadeTxt = (finalidade: string) => {
        try {
            const tipo = finalidade as FinalidadeTxtAdequacao;
            const geradores: Record<FinalidadeTxtAdequacao, () => string> = {
                abertura: () => gerarArquivoADEQUACAOAbertura(formData),
                envio: () => gerarArquivoADEQUACAOEnvio(formData),
                fechamento: () => gerarArquivoADEQUACAOFechamento(formData),
                material: () => gerarArquivoADEQUACAOMaterial(formData),
            };
            const titulos: Record<FinalidadeTxtAdequacao, string> = {
                abertura: 'TXT - Abertura de O.S - ADEQUAÇÃO',
                envio: 'TXT - Envio de O.S - ADEQUAÇÃO',
                fechamento: 'TXT - Fechamento de O.S - ADEQUAÇÃO',
                material: 'TXT - Material Utilizado - ADEQUAÇÃO',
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
                <form
                    onSubmit={handleSubmit}
                    className="fv-form"
                    style={{ '--fv-accent': '#007bff', '--fv-accent-soft': 'rgba(0, 123, 255, 0.12)' } as React.CSSProperties}
                    noValidate
                >
                    <FormHeader
                        tipo="ADEQUAÇÃO"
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
                                <label className="fv-label" htmlFor="fv-adeq-codigoOS">
                                    Código da O.S <span className="fv-required">*</span>
                                </label>
                                <input
                                    id="fv-adeq-codigoOS"
                                    type="text"
                                    className="fv-control"
                                    value={formData.codigoOS}
                                    onChange={(e) => handleChange('codigoOS', e.target.value)}
                                    placeholder="Ex: 12345678"
                                    aria-invalid={!!errors.codigoOS}
                                    aria-describedby={errors.codigoOS ? 'fv-adeq-erro-codigoOS' : undefined}
                                />
                                {errors.codigoOS && (
                                    <p className="fv-error" id="fv-adeq-erro-codigoOS" role="alert">
                                        <FormIcon name="alert" size={13} /> {errors.codigoOS}
                                    </p>
                                )}
                            </div>

                            {!modoGerenciamento && (
                                <div>
                                    <label className="fv-label" htmlFor="fv-adeq-status">Status inicial</label>
                                    <select
                                        id="fv-adeq-status"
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
                                <label className="fv-label" htmlFor="fv-adeq-regiao">Região</label>
                                <input
                                    id="fv-adeq-regiao"
                                    type="text"
                                    className="fv-control"
                                    value={formData.regiao}
                                    onChange={(e) => handleChange('regiao', e.target.value)}
                                    placeholder="Ex: ATUBA"
                                />
                            </div>
                        </div>
                    </section>

                    <section className="fv-section">
                        <div className="fv-section-head">
                            <h3 className="fv-section-title">
                                <FormIcon name="list" />
                                Serviços configurados <span className="fv-count">({formData.servicos.length})</span>
                            </h3>
                            <button type="button" className="fv-btn fv-btn-primary fv-btn-sm" onClick={adicionarServico}>
                                <FormIcon name="plus" size={14} />
                                Adicionar Serviço
                            </button>
                        </div>

                        {formData.servicos.map((servico, index) => (
                            <div key={servico.id} className="fv-item">
                                <div className="fv-item-head">
                                    <h4 className="fv-item-title">
                                        <FormIcon name="wrench" size={14} />
                                        Serviço {index + 1}
                                    </h4>

                                    {formData.servicos.length > 1 && (
                                        <button
                                            type="button"
                                            className="fv-btn fv-btn-ghost fv-btn-sm"
                                            onClick={() => removerServico(servico.id)}
                                        >
                                            <FormIcon name="trash" size={14} />
                                            Remover
                                        </button>
                                    )}
                                </div>

                                <div style={{ marginBottom: '14px' }}>
                                    <label className="fv-label" htmlFor={`fv-adeq-${servico.id}-tipo`}>Tipo de serviço</label>
                                    <select
                                        id={`fv-adeq-${servico.id}-tipo`}
                                        className="fv-control"
                                        value={servico.tipo}
                                        onChange={(e) => alterarTipoServico(servico.id, e.target.value as ServicoAdequacao['tipo'])}
                                    >
                                        <option value="">Selecione o tipo de serviço...</option>
                                        {TIPOS_SERVICO_ADEQUACAO.map(tipo => (
                                            <option key={tipo.valor} value={tipo.valor}>
                                                {tipo.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {renderCamposServico(servico)}
                            </div>
                        ))}
                    </section>

                    <section className="fv-section">
                        <h3 className="fv-section-title">
                            <FormIcon name="wrench" />
                            Detalhes da O.S
                        </h3>

                        <div style={{ marginBottom: '16px' }}>
                            <label className="fv-label" htmlFor="fv-adeq-problema">Problema</label>
                            <textarea
                                id="fv-adeq-problema"
                                className="fv-control"
                                value={formData.problema}
                                onChange={(e) => handleChange('problema', e.target.value)}
                                style={{ minHeight: '88px' }}
                                placeholder="Descreva o problema..."
                            />
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                            <label className="fv-label" htmlFor="fv-adeq-resolucao">Resolução</label>
                            <textarea
                                id="fv-adeq-resolucao"
                                className="fv-control"
                                value={formData.resolucao}
                                onChange={(e) => handleChange('resolucao', e.target.value)}
                                style={{ minHeight: '88px' }}
                                placeholder="Descreva a resolução..."
                            />
                        </div>

                        <div className="fv-grid fv-grid-2">
                            <div>
                                <label className="fv-label" htmlFor="fv-adeq-material">Material utilizado</label>
                                <textarea
                                    id="fv-adeq-material"
                                    className="fv-control"
                                    value={formData.materialutilizado}
                                    onChange={(e) => handleChange('materialutilizado', e.target.value)}
                                    style={{ minHeight: '72px' }}
                                    placeholder="Ex: 01 CORDOALHA"
                                />
                            </div>

                            <div>
                                <label className="fv-label" htmlFor="fv-adeq-funcionario">Funcionário</label>
                                <input
                                    id="fv-adeq-funcionario"
                                    type="text"
                                    className="fv-control"
                                    value={formData.funcionario}
                                    onChange={(e) => handleChange('funcionario', e.target.value)}
                                    placeholder="Ex: NILTON"
                                />
                            </div>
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
                                            tipoFormulario: 'ADEQUACAO',
                                            dadosAlterados: formData
                                        });

                                        setAlteracoesNaoSalvas(false);
                                        onFinalizar && onFinalizar(formularioId);
                                        toast.success('Ordem finalizada com sucesso!');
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
                titulo="Gerar TXT da O.S. ADEQUAÇÃO"
                opcoes={opcoesTxtAdequacao}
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
