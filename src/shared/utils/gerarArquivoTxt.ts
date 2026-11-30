// Utilitário para gerar arquivos TXT dos formulários
import { OrdemServicoAdequacao, ServicoAdequacao, obterLabelTipoServico } from "../types/adequacao";
import { OrdemServico } from "../types/os";
import { OrdemServicoPON, PontoPON, normalizarPON } from "../types/pon";
import { OrdemServicoLINK, LinkInfo } from "../types/link";
import { formatarData } from "./index";

const valorOuNaoInformado = (valor: string): string => valor || "Não informado";

export const gerarArquivoCTO = (dados: OrdemServico): string => {
  const conteudo = `
===========================================
    ORDEM DE SERVIÇO - CTO
===========================================

Data/Hora: ${formatarData(new Date())} - ${new Date().toLocaleTimeString(
    "pt-BR"
  )}

INFORMAÇÕES GERAIS:
-------------------
Código da O.S: ${dados.codigoOS || "Não informado"}
CTO: ${dados.cto || "Não informado"}
Região: ${dados.regiao || "Não informado"}
UPC ou APC: ${dados.upcOuApc || "Não informado"}
Splitter: ${dados.splitter || "Não informado"}
Identificada [S/N]: ${dados.identificada || "Não informado"}

MEDIÇÕES:
---------
Nível Antes: ${dados.nivelAntes || "Não informado"}
Nível Pos: ${dados.nivelPos || "Não informado"}

DESCRIÇÕES:
-----------
PROBLEMA: ${dados.problema || "Não informado"}

RESOLUÇÃO: ${dados.resolucao || "Não informado"}

MATERIAL UTILIZADO:
${dados.materialUtilizado || "Não informado"}

LOCALIZAÇÃO:
------------
Endereço: ${dados.endereco || "Não informado"}
Localização: ${dados.localizacao || "Não informado"}
===========================================
  `.trim();

  return conteudo;
};

/** Texto usado para abrir a O.S. em outro sistema. */
export const gerarArquivoCTOAbertura = (dados: OrdemServico): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    "",
    `CTO: ${valorOuNaoInformado(dados.cto)}`,
    `Região: ${valorOuNaoInformado(dados.regiao)}`,
    `UPC ou APC: ${valorOuNaoInformado(dados.upcOuApc)}`,
    `Splitter: ${valorOuNaoInformado(dados.splitter)}`,
    "",
    `Nível Antes: ${valorOuNaoInformado(dados.nivelAntes)}`,
  ].join("\n");

/** Texto completo — envio da O.S. ao técnico (formato original). */
export const gerarArquivoCTOEnvio = gerarArquivoCTO;

/** Texto usado no fechamento da O.S. */
export const gerarArquivoCTOFechamento = (dados: OrdemServico): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    `RESOLUÇÃO: ${valorOuNaoInformado(dados.resolucao)}`,
    "",
    `Nível Antes: ${valorOuNaoInformado(dados.nivelAntes)}`,
    `Nível Pos: ${valorOuNaoInformado(dados.nivelPos)}`,
  ].join("\n");

/** Texto apenas com o material utilizado. */
export const gerarArquivoCTOMaterial = (dados: OrdemServico): string =>
  [
    "MATERIAL UTILIZADO:",
    valorOuNaoInformado(dados.materialUtilizado),
  ].join("\n");

export const gerarArquivoPON = (dadosBrutos: OrdemServicoPON): string => {
  const dados = normalizarPON(dadosBrutos);

  const pontosTexto = dados.pontos
    .map(
      (ponto, index) => `
PON ${index + 1}:
  PON: ${ponto.pon || "Não informado"}
  Placa: ${ponto.placa || "Não informado"}
  Porta: ${ponto.porta || "Não informado"}
  `
    )
    .join("\n");

  const conteudo = `
===========================================
    ORDEM DE SERVIÇO - PON
===========================================

Data/Hora: ${formatarData(new Date())} - ${new Date().toLocaleTimeString(
    "pt-BR"
  )}

INFORMAÇÕES GERAIS:
-------------------
Código da O.S: ${dados.codigoOS || "Não informado"}
Região: ${dados.regiao || "Não informado"}
Clientes Afetados: ${dados.clientesAfetados || "Não informado"}
Média de Nível Pos: ${dados.mediaNivelPos || "Não informado"}

PONTOS PON (${dados.pontos.length}):
${pontosTexto}

DESCRIÇÕES:
-----------
PROBLEMA: ${dados.problema || "Não informado"}

RESOLUÇÃO: ${dados.resolucao || "Não informado"}

MATERIAL UTILIZADO:
${dados.materialUtilizado || "Não informado"}

LOCALIZAÇÃO:
------------
Endereço: ${dados.endereco || "Não informado"}
Localização: ${dados.localizacao || "Não informado"}
===========================================
  `.trim();

  return conteudo;
};

const formatarPontosPON = (pontos: PontoPON[]): string =>
  pontos
    .map(
      (ponto, index) =>
        `PON ${index + 1}:\n` +
        `  PON: ${valorOuNaoInformado(ponto.pon)}\n` +
        `  Placa: ${valorOuNaoInformado(ponto.placa)}\n` +
        `  Porta: ${valorOuNaoInformado(ponto.porta)}`
    )
    .join("\n\n");

/** Texto usado para abrir a O.S. em outro sistema. */
export const gerarArquivoPONAbertura = (dadosBrutos: OrdemServicoPON): string => {
  const dados = normalizarPON(dadosBrutos);

  return [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    `Região: ${valorOuNaoInformado(dados.regiao)}`,
    `Clientes Afetados: ${valorOuNaoInformado(dados.clientesAfetados)}`,
    "",
    formatarPontosPON(dados.pontos),
  ].join("\n");
};

/** Texto completo — envio da O.S. ao técnico (formato original). */
export const gerarArquivoPONEnvio = gerarArquivoPON;

/** Texto usado no fechamento da O.S. */
export const gerarArquivoPONFechamento = (dados: OrdemServicoPON): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    "",
    `RESOLUÇÃO: ${valorOuNaoInformado(dados.resolucao)}`,
  ].join("\n");

/** Texto apenas com o material utilizado. */
export const gerarArquivoPONMaterial = (dados: OrdemServicoPON): string =>
  ["MATERIAL UTILIZADO:", valorOuNaoInformado(dados.materialUtilizado)].join("\n");

export const gerarArquivoLINK = (dados: OrdemServicoLINK): string => {
  const linksTexto = dados.links
    .map(
      (link, index) => `
LINK ${index + 1}:
  Link: ${link.link || "Não informado"}
  Porta: ${link.porta || "Não informado"}
  Nível Antes: ${link.nivelAntes || "Não informado"}
  Nível Pos: ${link.nivelPos || "Não informado"}
  `
    )
    .join("\n");

  const conteudo = `
===========================================
    ORDEM DE SERVIÇO - LINK
===========================================

Data/Hora: ${formatarData(new Date())} - ${new Date().toLocaleTimeString(
    "pt-BR"
  )}

INFORMAÇÕES GERAIS:
-------------------
Código da O.S: ${dados.codigoOS || "Não informado"}
Região: ${dados.regiao || "Não informado"}

LINKS CONFIGURADOS (${dados.links.length}):
${linksTexto}

DESCRIÇÕES:
-----------
PROBLEMA: ${dados.problema || "Não informado"}

RESOLUÇÃO: ${dados.resolucao || "Não informado"}

MATERIAL UTILIZADO:
${dados.materialUtilizado || "Não informado"}
===========================================
  `.trim();

  return conteudo;
};

const formatarLinks = (links: LinkInfo[]): string =>
  links
    .map(
      (link, index) =>
        `LINK ${index + 1}:\n` +
        `  Link: ${valorOuNaoInformado(link.link)}\n` +
        `  Porta: ${valorOuNaoInformado(link.porta)}\n` +
        `  Nível Antes: ${valorOuNaoInformado(link.nivelAntes)}\n` +
        `  Nível Pos: ${valorOuNaoInformado(link.nivelPos)}`
    )
    .join("\n\n");

/** Texto usado para abrir a O.S. em outro sistema. */
export const gerarArquivoLINKAbertura = (dados: OrdemServicoLINK): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    `Região: ${valorOuNaoInformado(dados.regiao)}`,
    "",
    formatarLinks(dados.links),
  ].join("\n");

/** Texto completo — envio da O.S. ao técnico (formato original). */
export const gerarArquivoLINKEnvio = gerarArquivoLINK;

/** Texto usado no fechamento da O.S. */
export const gerarArquivoLINKFechamento = (dados: OrdemServicoLINK): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    "",
    `RESOLUÇÃO: ${valorOuNaoInformado(dados.resolucao)}`,
    "",
    formatarLinks(dados.links),
  ].join("\n");

/** Texto apenas com o material utilizado. */
export const gerarArquivoLINKMaterial = (dados: OrdemServicoLINK): string =>
  ["MATERIAL UTILIZADO:", valorOuNaoInformado(dados.materialUtilizado)].join("\n");

// Função para gerar arquivo TXT de Ordem de Serviço de Adequação

const descreverServicoAdequacao = (servico: ServicoAdequacao, index: number): string => {
  const linhas: string[] = [
    `SERVIÇO ${index + 1}: ${obterLabelTipoServico(servico.tipo) || "Não informado"}`
  ];

  switch (servico.tipo) {
    case "LANCAMENTO":
      linhas.push(
        `  Tipo de Fibra: ${valorOuNaoInformado(servico.tipoFibra)}`,
        `  Metragem Inicial: ${valorOuNaoInformado(servico.metragemInicial)}`,
        `  Metragem Final: ${valorOuNaoInformado(servico.metragemFinal)}`,
        `  Metragem Cordoalha: ${valorOuNaoInformado(servico.metragemCordoalha)}`,
        `  Metragem Total: ${valorOuNaoInformado(servico.metragemTotal)}`,
        `  Ponto A: ${valorOuNaoInformado(servico.pontoA)}`,
        `  Ponto B: ${valorOuNaoInformado(servico.pontoB)}`
      );
      break;
    case "ADEQUACAO_CONDOMINIO":
      linhas.push(
        `  Condomínio: ${valorOuNaoInformado(servico.condominio)}`,
        `  Quantidade de Blocos: ${valorOuNaoInformado(servico.quantidadeBlocos)}`,
        `  Metragem Inicial: ${valorOuNaoInformado(servico.metragemInicial)}`,
        `  Metragem Final: ${valorOuNaoInformado(servico.metragemFinal)}`,
        `  Metragem Aérea: ${valorOuNaoInformado(servico.metragemAerea)}`,
        `  Metragem Subterrânea: ${valorOuNaoInformado(servico.metragemSubterranea)}`
      );
      break;
    case "ADEQUACAO_POSTE":
      linhas.push(
        `  Localização: ${valorOuNaoInformado(servico.localizacao)}`,
        `  Quantidade de Postes: ${valorOuNaoInformado(servico.quantidadePostes)}`
      );
      break;
    case "RETIRADA_CABO":
      linhas.push(
        `  Localização: ${valorOuNaoInformado(servico.localizacao)}`,
        `  Ponto A: ${valorOuNaoInformado(servico.pontoA)}`,
        `  Ponto B: ${valorOuNaoInformado(servico.pontoB)}`,
        `  Metragem Retirada: ${valorOuNaoInformado(servico.metragemRetirada)}`
      );
      break;
    case "ACAO_COPEL":
      linhas.push(
        `  Localização: ${valorOuNaoInformado(servico.localizacao)}`,
        `  Ponto A: ${valorOuNaoInformado(servico.pontoA)}`,
        `  Ponto B: ${valorOuNaoInformado(servico.pontoB)}`
      );
      break;
    case "TROCA_PLAQUETAS":
      linhas.push(
        `  Quantidade de Postes: ${valorOuNaoInformado(servico.quantidadePostes)}`,
        `  Região: ${valorOuNaoInformado(servico.regiao)}`
      );
      break;
    default:
      linhas.push("  Tipo de serviço não selecionado");
  }

  return linhas.join("\n");
};

export const gerarArquivoADEQUACAO = (dados: OrdemServicoAdequacao): string => {
  const servicosTexto = (dados.servicos || [])
    .map((servico, index) => descreverServicoAdequacao(servico, index))
    .join("\n\n");

  const conteudo = `
===========================================
    ORDEM DE SERVIÇO - ADEQUAÇÃO
===========================================

Data/Hora: ${formatarData(new Date())} - ${new Date().toLocaleTimeString(
    "pt-BR"
  )}

INFORMAÇÕES GERAIS:
-------------------
Código da O.S: ${valorOuNaoInformado(dados.codigoOS)}
Região: ${valorOuNaoInformado(dados.regiao)}
Funcionário: ${valorOuNaoInformado(dados.funcionario)}
Data/Hora de Abertura: ${valorOuNaoInformado(dados.dataHoraAbertura)}

SERVIÇOS CONFIGURADOS (${(dados.servicos || []).length}):
${servicosTexto}

DESCRIÇÕES:
-----------
PROBLEMA: ${valorOuNaoInformado(dados.problema)}

RESOLUÇÃO: ${valorOuNaoInformado(dados.resolucao)}

MATERIAL UTILIZADO:
${valorOuNaoInformado(dados.materialutilizado)}

===========================================
  `.trim();

  return conteudo;
};

/** Texto usado para abrir a O.S. em outro sistema. */
export const gerarArquivoADEQUACAOAbertura = (dados: OrdemServicoAdequacao): string =>
  [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    `Região: ${valorOuNaoInformado(dados.regiao)}`,
  ].join("\n");

/** Texto completo — envio da O.S. ao técnico (formato original). */
export const gerarArquivoADEQUACAOEnvio = gerarArquivoADEQUACAO;

/** Texto usado no fechamento da O.S. */
export const gerarArquivoADEQUACAOFechamento = (dados: OrdemServicoAdequacao): string => {
  const servicosTexto = (dados.servicos || [])
    .map((servico, index) => descreverServicoAdequacao(servico, index))
    .join("\n\n");

  const linhas = [
    `PROBLEMA: ${valorOuNaoInformado(dados.problema)}`,
    `RESOLUÇÃO: ${valorOuNaoInformado(dados.resolucao)}`,
  ];

  if (servicosTexto) {
    linhas.push("", servicosTexto);
  }

  return linhas.join("\n");
};

/** Texto apenas com o material utilizado. */
export const gerarArquivoADEQUACAOMaterial = (dados: OrdemServicoAdequacao): string =>
  ["MATERIAL UTILIZADO:", valorOuNaoInformado(dados.materialutilizado)].join("\n");
