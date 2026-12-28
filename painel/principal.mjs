import { vincularAbasDeImagens } from "./albuns.mjs";
import { limparFormulario, montarTemas, vincularEventos } from "./eventos.mjs";
import { limparFormularioImagem, vincularImagens } from "./imagens.mjs";
import {
    limparFormularioMusica, preencherConfiguracaoInteracaoMusica, vincularMusicas,
} from "./musicas.mjs";
import { vincularNavegacao } from "./navegacao.mjs";
import { vincularPrevia } from "./previa.mjs";
import { vincularProgramacao } from "./programacao.mjs";
import { iniciarSessao } from "./sessao.mjs";
import { limparFormularioUsuario, vincularUsuarios } from "./usuarios.mjs";
import { limparFormularioMidia, vincularVideos } from "./videos.mjs";

vincularNavegacao();
vincularEventos();
vincularImagens();
vincularVideos();
vincularMusicas();
vincularUsuarios();
vincularProgramacao();
vincularPrevia();
vincularAbasDeImagens();
iniciarSessao();

montarTemas();
limparFormulario();
limparFormularioImagem();
limparFormularioMidia();
limparFormularioMusica();
preencherConfiguracaoInteracaoMusica();
limparFormularioUsuario();
