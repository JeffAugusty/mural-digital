import { criarClienteR2 } from './armazenamento-r2.mjs';
import { nomeSeguroArquivo } from "./arquivos.mjs";
import { auth } from "./firebase.mjs";

const LARGURA_MAXIMA_IMAGEM = 1920;

const ALTURA_MAXIMA_IMAGEM = 1080;

async function chamarApiDato(dados, tempoLimite = 20000) {
    if (!auth.currentUser) {
        throw new Error('Sua sessão expirou. Entre novamente no painel.');
    }

    const controlador = new AbortController();
    const timer = window.setTimeout(() => controlador.abort(), tempoLimite);

    try {
        const token = await auth.currentUser.getIdToken();
        const resposta = await fetch('/api/dato-imagens', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(dados),
            signal: controlador.signal
        });

        const retorno = await resposta.json().catch(() => ({}));
        if (!resposta.ok) {
            throw new Error(retorno.erro || `Falha no servidor (${resposta.status}).`);
        }

        return retorno;
    } catch (erro) {
        if (erro.name === 'AbortError') {
            throw new Error('A operação demorou demais. Tente novamente.');
        }
        throw erro;
    } finally {
        window.clearTimeout(timer);
    }
}

function esperar(milissegundos) {
    return new Promise(resolve => window.setTimeout(resolve, milissegundos));
}

async function carregarImagemNoNavegador(arquivo) {
    if (typeof createImageBitmap === 'function') {
        return createImageBitmap(arquivo);
    }

    const url = URL.createObjectURL(arquivo);
    try {
        const imagem = new Image();
        imagem.src = url;
        await imagem.decode();
        return imagem;
    } finally {
        URL.revokeObjectURL(url);
    }
}

function canvasParaBlob(canvas) {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            blob => blob ? resolve(blob) : reject(new Error('Não foi possível otimizar a imagem.')),
            'image/webp',
            0.84
        );
    });
}

async function otimizarImagemParaTv(arquivo) {
    const imagem = await carregarImagemNoNavegador(arquivo);
    const larguraOriginal = imagem.naturalWidth || imagem.width;
    const alturaOriginal = imagem.naturalHeight || imagem.height;

    if (!larguraOriginal || !alturaOriginal) {
        throw new Error('Não foi possível identificar as dimensões da imagem.');
    }
    const escala = Math.min(
        1,
        LARGURA_MAXIMA_IMAGEM / larguraOriginal,
        ALTURA_MAXIMA_IMAGEM / alturaOriginal
    );
    const largura = Math.max(1, Math.round(larguraOriginal * escala));
    const altura = Math.max(1, Math.round(alturaOriginal * escala));
    const canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;

    const contexto = canvas.getContext('2d', { alpha: true });
    if (!contexto) {
        throw new Error('O navegador não conseguiu preparar a imagem para envio.');
    }
    contexto.imageSmoothingEnabled = true;
    contexto.imageSmoothingQuality = 'high';
    contexto.drawImage(imagem, 0, 0, largura, altura);

    if (typeof imagem.close === 'function') {
        imagem.close();
    }

    const blob = await canvasParaBlob(canvas);
    const base = nomeSeguroArquivo(arquivo.name).replace(/\.[^.]+$/, '') || 'imagem';

    return new File([blob], `${base}.webp`, {
        type: 'image/webp',
        lastModified: Date.now()
    });
}

async function enviarBinarioParaDato(url, headers, arquivo) {
    const controlador = new AbortController();
    const timer = window.setTimeout(() => controlador.abort(), 300000);

    try {
        const cabecalhos = new Headers(headers || {});
        cabecalhos.set('Content-Type', arquivo.type);

        const resposta = await fetch(url, {
            method: 'PUT',
            headers: cabecalhos,
            body: arquivo,
            signal: controlador.signal
        });

        if (!resposta.ok) {
            throw new Error(`O armazenamento recusou o arquivo (${resposta.status}).`);
        }
    } catch (erro) {
        if (erro.name === 'AbortError') {
            throw new Error('O envio do arquivo demorou demais. Verifique a conexão e tente novamente.');
        }
        throw erro;
    } finally {
        window.clearTimeout(timer);
    }
}

async function enviarArquivoParaDato(arquivo, nome, categoria = 'imagem') {
    const permissao = await chamarApiDato({
        acao: 'solicitar-upload',
        nomeArquivo: arquivo.name,
        tipo: arquivo.type
    });

    await enviarBinarioParaDato(
        permissao.urlUpload,
        permissao.headers,
        arquivo
    );

    const finalizacao = await chamarApiDato({
        acao: 'finalizar-upload',
        caminho: permissao.caminho,
        nome,
        categoria
    });

    const totalTentativas = categoria === 'video' ? 150 : 75;

    for (let tentativa = 0; tentativa < totalTentativas; tentativa += 1) {
        await esperar(1200);
        const consulta = await chamarApiDato({
            acao: 'consultar-upload',
            jobId: finalizacao.jobId
        });

        if (!consulta.processando && consulta.arquivo) {
            return consulta.arquivo;
        }
    }

    throw new Error('O DatoCMS demorou demais para processar o arquivo. Tente novamente.');
}

async function excluirArquivoDato(uploadId) {
    if (!uploadId) return;
    await chamarApiDato({
        acao: 'excluir-upload',
        uploadId
    });
}

const { enviarVideoParaR2, excluirVideoR2, enviarImagemParaR2, excluirImagemR2, excluirArquivoDaImagem } =
    criarClienteR2({ auth, excluirArquivoDato });

export {
    enviarImagemParaR2, enviarVideoParaR2, excluirArquivoDaImagem, excluirArquivoDato,
    excluirImagemR2, excluirVideoR2, otimizarImagemParaTv,
};
