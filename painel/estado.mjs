// Dados que mais de uma seção lê ou atualiza durante a sessão.
const estado = {
    eventos: [],
    imagens: [],
    albuns: [],
    midiasYoutube: [],
    musicasHabilitadas: true,
    configuracaoInteracaoMusica: {
        ativo: false,
        linkFormulario: '',
        duracao: 15,
        corPrincipal: '#004A8F',
        corSecundaria: '#0077C8'
    },
    pararEscuta: null,
    pararEscutaImagens: null,
    pararEscutaMidias: null,
    pararEscutaProgramacao: null,
    perfilUsuario: null,
    usuariosCadastrados: [],
    usuariosCarregados: false
};

export { estado };
