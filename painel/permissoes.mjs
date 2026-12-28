import { estado } from "./estado.mjs";

function temPermissao(nome) {
    if (!estado.perfilUsuario || estado.perfilUsuario.ativo === false) return false;
    if (estado.perfilUsuario.papel === 'superadmin') return true;
    return Array.isArray(estado.perfilUsuario.permissoes) &&
        estado.perfilUsuario.permissoes.includes(nome);
}

export { temPermissao };
