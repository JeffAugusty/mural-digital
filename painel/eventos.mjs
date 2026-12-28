import {
    ID_CONFIGURACAO_IMAGENS, ID_CONFIGURACAO_MIDIAS_YOUTUBE, ID_CONFIGURACAO_PROGRAMACAO,
} from "./documentos.mjs";
import { estado } from "./estado.mjs";
import {
    addDoc, collection, db, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc,
} from "./firebase.mjs";
import { escaparHTML, formatarData } from "./formatacao.mjs";
import { $, esconderMensagem, form, mostrarMensagem } from "./interface.mjs";
import { renderizarProgramacao } from "./programacao.mjs";

const TEMAS = {
    Laranja: ['#FFB000', '#EE2B0B', '#FFD400', '#FFFFFF'],
    'Verde-água': ['#20B2AA', '#48D1CC', '#7FFFD4', '#FFFFFF'],
    Azul: ['#0066CC', '#00A8FF', '#7FDBFF', '#FFFFFF'],
    Uniube: ['#004A8F', '#0077C8', '#FFD200', '#FFFFFF'],
    Roxo: ['#6A1B9A', '#9C27B0', '#E1BEE7', '#FFFFFF'],
    Vermelho: ['#B71C1C', '#E53935', '#FFC107', '#FFFFFF'],
    Rosa: ['#AD1457', '#EC407A', '#FFD1E1', '#FFFFFF'],
    Verde: ['#176B45', '#2E8B57', '#A7F3D0', '#FFFFFF']
};

function contraste(cor) {
    const hex = cor.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    return ((r * 299 + g * 587 + b * 114) / 1000) >= 150 ? '#171717' : '#FFFFFF';
}

function aplicarTema(cores) {
    $('#cor-principal').value = cores[0].toLowerCase();
    $('#cor-secundaria').value = cores[1].toLowerCase();
    $('#cor-destaque').value = cores[2].toLowerCase();
    $('#cor-texto').value = cores[3].toLowerCase();
    atualizarPreview();
}

function montarTemas() {
    const area = $('#temas');
    Object.entries(TEMAS).forEach(([nome, cores]) => {
        const botao = document.createElement('button');
        botao.type = 'button';
        botao.className = 'tema';
        botao.innerHTML = `<span class="tema-bolinha" style="background:linear-gradient(135deg,${cores[0]},${cores[1]})"></span>${nome}`;
        botao.addEventListener('click', () => aplicarTema(cores));
        area.appendChild(botao);
    });
}

function atualizarPreview() {
    const principal = $('#cor-principal').value;
    const secundaria = $('#cor-secundaria').value;
    const destaque = $('#cor-destaque').value;
    const texto = $('#cor-texto').value;
    $('#preview').style.background = `linear-gradient(135deg, ${principal}, ${secundaria})`;
    $('#preview').style.color = texto;
    $('#preview-etiqueta').style.color = principal;
    $('#preview-etiqueta').style.background = texto;
    $('#preview-chamada').style.background = destaque;
    $('#preview-chamada').style.color = contraste(destaque);
    $('#preview-titulo').textContent = $('#titulo').value.trim() || 'Título do evento';
    $('#preview-info').textContent = [
        formatarData($('#data').value),
        $('#hora').value || 'HORÁRIO',
        $('#local').value.trim() || 'LOCAL'
    ].join(' • ');
    $('#preview-chamada').textContent = $('#chamada').value.trim() || 'CHAMADA';
}

function dadosDoFormulario() {
    return {
        ativo: $('#ativo').checked,
        titulo: $('#titulo').value.trim(),
        data: $('#data').value,
        hora: $('#hora').value,
        local: $('#local').value.trim(),
        chamada: $('#chamada').value.trim(),
        link: $('#link').value.trim(),
        exibirDesde: $('#exibir-desde').value,
        exibirAte: $('#exibir-ate').value,
        duracao: Number($('#duracao').value) || 25,
        ordem: Number($('#ordem').value) || 0,
        corPrincipal: $('#cor-principal').value.toUpperCase(),
        corSecundaria: $('#cor-secundaria').value.toUpperCase(),
        corDestaque: $('#cor-destaque').value.toUpperCase(),
        corTexto: $('#cor-texto').value.toUpperCase(),
        atualizadoEm: serverTimestamp()
    };
}

function validarFormulario(dados) {
    if (!dados.titulo || !dados.data || !dados.hora || !dados.local) {
        return 'Preencha título, data, horário e local.';
    }
    if (!dados.exibirDesde || !dados.exibirAte) {
        return 'Preencha o período de exibição.';
    }
    if (dados.exibirDesde > dados.exibirAte) {
        return 'A data “Exibir desde” não pode ser posterior a “Exibir até”.';
    }
    return '';
}

function limparFormulario() {
    form.reset();
    $('#evento-id').value = '';
    $('#ativo').checked = true;
    $('#duracao').value = 25;
    $('#ordem').value = 0;
    $('#form-titulo').textContent = 'Novo evento';
    $('#salvar-botao').textContent = 'Salvar evento';
    $('#cancelar-botao').classList.add('oculto');
    aplicarTema(TEMAS.Laranja);
    esconderMensagem($('#form-mensagem'));
}

function editarEvento(id) {
    const evento = estado.eventos.find(item => item.id === id);
    if (!evento) return;
    $('#evento-id').value = evento.id;
    $('#ativo').checked = evento.ativo !== false;
    $('#titulo').value = evento.titulo || '';
    $('#data').value = evento.data || '';
    $('#hora').value = evento.hora || '';
    $('#local').value = evento.local || '';
    $('#chamada').value = evento.chamada || '';
    $('#link').value = evento.link || '';
    $('#exibir-desde').value = evento.exibirDesde || '';
    $('#exibir-ate').value = evento.exibirAte || '';
    $('#duracao').value = evento.duracao || 25;
    $('#ordem').value = evento.ordem || 0;
    $('#cor-principal').value = (evento.corPrincipal || '#FFB000').toLowerCase();
    $('#cor-secundaria').value = (evento.corSecundaria || '#EE2B0B').toLowerCase();
    $('#cor-destaque').value = (evento.corDestaque || '#FFD400').toLowerCase();
    $('#cor-texto').value = (evento.corTexto || '#FFFFFF').toLowerCase();
    $('#form-titulo').textContent = 'Editar evento';
    $('#salvar-botao').textContent = 'Salvar alterações';
    $('#cancelar-botao').classList.remove('oculto');
    atualizarPreview();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function duplicarEvento(id) {
    const evento = estado.eventos.find(item => item.id === id);
    if (!evento) return;
    const { id: ignorarId, ...copia } = evento;
    await addDoc(collection(db, 'eventos'), {
        ...copia,
        titulo: `${copia.titulo} - Cópia`,
        ativo: false,
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
    });
}

async function excluirEvento(id, titulo) {
    if (!window.confirm(`Excluir definitivamente o evento “${titulo}”?`)) return;
    try {
        await deleteDoc(doc(db, 'eventos', id));
        if ($('#evento-id').value === id) limparFormulario();
    } catch (erro) {
        mostrarMensagem($('#form-mensagem'), `Não foi possível excluir: ${erro.message}`);
    }
}

function renderizarEventos() {
    const lista = $('#lista-eventos');
    const ordenados = [...estado.eventos].sort((a, b) =>
        (Number(a.ordem) - Number(b.ordem)) ||
        String(a.data || '').localeCompare(String(b.data || ''))
    );
    $('#total-eventos').textContent = `${ordenados.length} evento${ordenados.length === 1 ? '' : 's'}`;
    $('#resumo-eventos').textContent = ordenados.length;

    if (!ordenados.length) {
        lista.innerHTML = '<div class="vazio">Nenhum evento cadastrado. Use o formulário para criar o primeiro.</div>';
        return;
    }

    lista.innerHTML = ordenados.map(evento => `
        <article class="evento-item">
            <div class="evento-cor" style="background:linear-gradient(${escaparHTML(evento.corPrincipal || '#FFB000')},${escaparHTML(evento.corSecundaria || '#EE2B0B')})"></div>
            <div>
                <h3>${escaparHTML(evento.titulo)}
                    <span class="status ${evento.ativo !== false ? 'status-ativo' : 'status-inativo'}">
                        ${evento.ativo !== false ? 'Ativo' : 'Inativo'}
                    </span>
                </h3>
                <p>${formatarData(evento.data)} às ${escaparHTML(evento.hora)} • ${escaparHTML(evento.local)}</p>
            </div>
            <div class="evento-acoes">
                <button type="button" data-acao="editar" data-id="${evento.id}">Editar</button>
                <button type="button" data-acao="duplicar" data-id="${evento.id}">Duplicar</button>
                <button type="button" class="excluir" data-acao="excluir" data-id="${evento.id}" data-titulo="${escaparHTML(evento.titulo)}">Excluir</button>
            </div>
        </article>
    `).join('');
}

function iniciarEscuta() {
    if (estado.pararEscuta) estado.pararEscuta();
    estado.pararEscuta = onSnapshot(collection(db, 'eventos'), snapshot => {
        estado.eventos = snapshot.docs
            .map(documento => ({ id: documento.id, ...documento.data() }))
            .filter(evento =>
                evento.id !== ID_CONFIGURACAO_IMAGENS &&
                evento.id !== ID_CONFIGURACAO_MIDIAS_YOUTUBE &&
                evento.id !== ID_CONFIGURACAO_PROGRAMACAO &&
                evento.tipo !== 'configuracao-imagens' &&
                evento.tipo !== 'configuracao-videos' &&
                evento.tipo !== 'configuracao-programacao'
            );
        renderizarEventos();
        renderizarProgramacao();
    }, erro => {
        $('#lista-eventos').innerHTML = `<div class="mensagem mensagem-erro">Erro ao carregar eventos: ${escaparHTML(erro.message)}</div>`;
    });
}

function vincularEventos() {
    form.addEventListener('submit', async evento => {
        evento.preventDefault();
        esconderMensagem($('#form-mensagem'));
        const dados = dadosDoFormulario();
        const erroValidacao = validarFormulario(dados);
        if (erroValidacao) {
            mostrarMensagem($('#form-mensagem'), erroValidacao);
            return;
        }

        const botao = $('#salvar-botao');
        const id = $('#evento-id').value;
        botao.disabled = true;
        botao.textContent = 'Salvando...';
        try {
            if (id) {
                await updateDoc(doc(db, 'eventos', id), dados);
            } else {
                await addDoc(collection(db, 'eventos'), {
                    ...dados,
                    criadoEm: serverTimestamp()
                });
            }
            limparFormulario();
            mostrarMensagem($('#form-mensagem'), 'Evento salvo com sucesso.', 'sucesso');
        } catch (erro) {
            mostrarMensagem($('#form-mensagem'), `Não foi possível salvar: ${erro.message}`);
        } finally {
            botao.disabled = false;
            botao.textContent = $('#evento-id').value ? 'Salvar alterações' : 'Salvar evento';
        }
    });

    $('#lista-eventos').addEventListener('click', evento => {
        const botao = evento.target.closest('button[data-acao]');
        if (!botao) return;
        if (botao.dataset.acao === 'editar') editarEvento(botao.dataset.id);
        if (botao.dataset.acao === 'duplicar') duplicarEvento(botao.dataset.id);
        if (botao.dataset.acao === 'excluir') excluirEvento(botao.dataset.id, botao.dataset.titulo);
    });

    $('#cancelar-botao').addEventListener('click', limparFormulario);

    form.addEventListener('input', atualizarPreview);
}

export { iniciarEscuta, limparFormulario, montarTemas, vincularEventos };
