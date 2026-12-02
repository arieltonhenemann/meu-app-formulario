const fs = require('fs');
const path = require('path');

// Raiz do projeto (scripts/..), independente de onde o comando é executado.
const raizProjeto = path.resolve(__dirname, '..');

// Entrada: caminho passado por argumento ou, por padrão, ctos.csv na raiz do projeto.
const entrada = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(raizProjeto, 'ctos.csv');

// Saída: sempre public/ctos.json do projeto.
const saida = path.join(raizProjeto, 'public', 'ctos.json');

// Lê o arquivo detectando BOM e, se necessário, convertendo de Latin-1/Windows-1252.
const lerTexto = (caminho) => {
  const buffer = fs.readFileSync(caminho);

  if (buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString('utf8');
  }
  if (buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString('utf16le');
  }

  const utf8 = buffer.toString('utf8');
  return utf8.includes('\uFFFD') ? buffer.toString('latin1') : utf8;
};

// Detecta se o CSV usa ';' ou ',' como separador (pelo cabeçalho).
const detectarDelimitador = (linhaCabecalho) => {
  const pontoEVirgula = (linhaCabecalho.match(/;/g) || []).length;
  const virgula = (linhaCabecalho.match(/,/g) || []).length;
  return pontoEVirgula >= virgula ? ';' : ',';
};

// Parser CSV com suporte a campos entre aspas e aspas escapadas ("").
const parseCsv = (texto, delimitador) => {
  const linhas = [];
  let linha = [];
  let campo = '';
  let dentroDeAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const caractere = texto[i];

    if (dentroDeAspas) {
      if (caractere === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          dentroDeAspas = false;
        }
      } else {
        campo += caractere;
      }
    } else if (caractere === '"') {
      dentroDeAspas = true;
    } else if (caractere === delimitador) {
      linha.push(campo);
      campo = '';
    } else if (caractere === '\n') {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = '';
    } else if (caractere === '\r') {
      // Ignora o \r do CRLF.
    } else {
      campo += caractere;
    }
  }

  if (campo.length > 0 || linha.length > 0) {
    linha.push(campo);
    linhas.push(linha);
  }

  return linhas;
};

const limpar = (valor) => (valor || '').replace(/^\uFEFF/, '').trim();

try {
  console.log(`Lendo: ${entrada}`);

  const texto = lerTexto(entrada);
  const primeiraLinha = texto.split(/\r?\n/, 1)[0];
  const delimitador = detectarDelimitador(primeiraLinha);
  const linhas = parseCsv(texto, delimitador).filter((linha) => linha.some((c) => c.trim() !== ''));

  if (linhas.length === 0) {
    console.error('Arquivo vazio!');
    process.exit(1);
  }

  const cabecalho = linhas[0].map(limpar);
  const indiceDe = (nome) => cabecalho.indexOf(nome);
  const iCodigo = indiceDe('codigo');
  const iEndereco = indiceDe('endereco_completo');
  const iLongitude = indiceDe('longitude');
  const iLatitude = indiceDe('latitude');

  console.log(`Delimitador: "${delimitador}"`);
  console.log(`Colunas: ${cabecalho.join(' | ')}`);

  if (iCodigo < 0 || iLongitude < 0 || iLatitude < 0) {
    console.error('Colunas obrigatórias não encontradas: codigo, longitude, latitude.');
    process.exit(1);
  }

  const ctos = [];
  let semCodigo = 0;

  for (let i = 1; i < linhas.length; i++) {
    const celulas = linhas[i];
    const codigo = limpar(celulas[iCodigo]);

    if (!codigo) {
      semCodigo++;
      continue;
    }

    ctos.push({
      c: codigo,
      e: iEndereco >= 0 ? limpar(celulas[iEndereco]) : '',
      lat: limpar(celulas[iLatitude]),
      lon: limpar(celulas[iLongitude]),
    });
  }

  if (ctos.length === 0) {
    console.error('Nenhum registro válido encontrado.');
    process.exit(1);
  }

  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, JSON.stringify(ctos), 'utf8');

  console.log(`Registros gerados: ${ctos.length}`);
  if (semCodigo > 0) console.log(`Linhas ignoradas sem código: ${semCodigo}`);
  console.log(`Arquivo salvo: ${saida} (${(fs.statSync(saida).size / 1024).toFixed(1)} KB)`);
} catch (err) {
  console.error('Erro na conversão:', err.message);
  process.exit(1);
}
