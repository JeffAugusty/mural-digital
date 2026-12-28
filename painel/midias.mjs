import { formatarData } from "./formatacao.mjs";

function extrairIdYoutube(valor) {
    const texto = String(valor || '').trim();

    if (/^[a-zA-Z0-9_-]{11}$/.test(texto)) {
        return texto;
    }

    try {
        const url = new URL(texto);
        const dominio = url.hostname.replace(/^www\./, '').toLowerCase();
        let id = '';

        if (dominio === 'youtu.be') {
            id = url.pathname.split('/').filter(Boolean)[0] || '';
        } else if (
            dominio === 'youtube.com' ||
            dominio === 'm.youtube.com' ||
            dominio === 'music.youtube.com'
        ) {
            id = url.searchParams.get('v') || '';

            if (!id) {
                const partes = url.pathname.split('/').filter(Boolean);
                if (['embed', 'live', 'shorts'].includes(partes[0])) {
                    id = partes[1] || '';
                }
            }
        }

        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    } catch {
        return '';
    }
}

function urlCapaYoutube(videoId, qualidade = 'maxresdefault') {
    return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${qualidade}.jpg`;
}

function testarCapaYoutube(url, larguraMinima = 1) {
    return new Promise(resolve => {
        const imagem = new Image();
        imagem.onload = () => resolve(imagem.naturalWidth >= larguraMinima ? url : '');
        imagem.onerror = () => resolve('');
        imagem.src = url;
    });
}

async function obterCapaYoutube(videoId) {
    const capaAlta = await testarCapaYoutube(
        urlCapaYoutube(videoId, 'maxresdefault'),
        1000
    );
    return capaAlta || urlCapaYoutube(videoId, 'hqdefault');
}

function miniaturaYoutube(valor) {
    const id = extrairIdYoutube(valor);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

function criarIdMidia() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
    }

    return `youtube-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatarDataHoraMidia(valor) {
    if (!valor || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(valor)) {
        return '';
    }

    const [data, hora] = valor.split('T');
    return `${formatarData(data)} às ${hora.slice(0, 5)}`;
}

function periodoMidia(item) {
    const inicio = formatarDataHoraMidia(item.inicio) || 'sem início definido';
    const fim = formatarDataHoraMidia(item.fim) || 'sem encerramento definido';
    return `${inicio} até ${fim}`;
}

function midiaUsaArquivo(item) {
    return item?.origem === 'arquivo' || Boolean(item?.videoUrl);
}

export {
    criarIdMidia, extrairIdYoutube, midiaUsaArquivo, miniaturaYoutube, obterCapaYoutube,
    periodoMidia, urlCapaYoutube,
};
