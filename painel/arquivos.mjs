const TAMANHO_MAXIMO_IMAGEM = 8 * 1024 * 1024;

const TIPOS_IMAGEM_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];

const TAMANHO_MAXIMO_AUDIO = 30 * 1024 * 1024;

const TIPOS_AUDIO_PERMITIDOS = [
    'audio/mpeg',
    'audio/mp4',
    'audio/x-m4a',
    'audio/wav',
    'audio/x-wav'
];

const TAMANHO_MAXIMO_VIDEO = 500 * 1024 * 1024;

const TIPOS_VIDEO_PERMITIDOS = ['video/mp4', 'video/webm'];

function criarIdImagem() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }

    return `imagem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function nomeSeguroArquivo(nome) {
    const partes = String(nome || 'imagem').split('.');
    const extensao = partes.length > 1 ? `.${partes.pop().toLowerCase()}` : '';
    const base = partes.join('.')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 70) || 'imagem';

    return `${base}${extensao}`;
}

function validarArquivoImagem(arquivo) {
    if (!arquivo) return '';
    if (!TIPOS_IMAGEM_PERMITIDOS.includes(arquivo.type)) {
        return 'Utilize uma imagem JPG, PNG ou WebP.';
    }
    if (arquivo.size > TAMANHO_MAXIMO_IMAGEM) {
        return 'A imagem deve ter no máximo 8 MB.';
    }
    return '';
}

function validarArquivoAudio(arquivo) {
    if (!arquivo) return '';
    if (!TIPOS_AUDIO_PERMITIDOS.includes(arquivo.type)) {
        return 'Utilize um arquivo de áudio MP3, M4A ou WAV.';
    }
    if (arquivo.size > TAMANHO_MAXIMO_AUDIO) {
        return 'O arquivo de áudio deve ter no máximo 30 MB.';
    }
    return '';
}

function validarArquivoVideo(arquivo) {
    if (!arquivo) return '';
    if (!TIPOS_VIDEO_PERMITIDOS.includes(arquivo.type)) {
        return 'Utilize um vídeo MP4 ou WebM.';
    }
    if (arquivo.size > TAMANHO_MAXIMO_VIDEO) {
        return 'O vídeo deve ter no máximo 500 MB.';
    }
    return '';
}

export { criarIdImagem, nomeSeguroArquivo, validarArquivoImagem, validarArquivoVideo };
