# Painel administrativo do Mural Digital

O endereço continua sendo /admin. O arquivo admin.html contém a estrutura das telas.
A pasta painel reúne os módulos JavaScript e os estilos do administrador. Não é preciso
instalar um framework nem gerar arquivos antes de editar o painel.

| Para alterar | Comece aqui |
| --- | --- |
| Inicialização e ligação dos formulários | principal.mjs |
| Login, primeiro acesso e saída por inatividade | sessao.mjs |
| Perfis, cadastro de usuários e permissões | usuarios.mjs, permissoes.mjs e api-usuarios.mjs |
| Menu, abas e áudio da prévia | navegacao.mjs e previa.mjs |
| Cadastro e prévia de eventos | eventos.mjs |
| Imagens, envio de capa e integração com o editor de álbuns | imagens.mjs, imagens-cadastro.mjs e albuns.mjs |
| Cadastro de músicas, busca, interação e botão de exibição na TV | musicas.mjs |
| Vídeos enviados, links do YouTube e lives | videos.mjs |
| Ordem de exibição e arrastar itens | programacao.mjs |
| Comunicação com o armazenamento de arquivos | armazenamento.mjs e armazenamento-r2.mjs |
| Estilos e comportamento em telas menores | estilos/ |

Os arquivos no plural (musicas.mjs, videos.mjs etc.) controlam o **cadastro no painel**.
O player da TV continua nos seus arquivos anteriores, fora desta pasta.

Os módulos importam suas dependências explicitamente. Os dados usados por várias abas
ficam em estado.mjs; mantenha variáveis de uso exclusivo dentro da própria aba.
dados-midias.mjs grava a lista de mídias, e sincronizacao.mjs distribui as atualizações
do Firestore para as abas. Os estilos são carregados na ordem declarada no HTML.

Para testar, rode `node --test` na raiz do projeto (Node 22 ou mais recente).
Os testes de upload usam serviços simulados; não precisam de credenciais da faculdade.

Os arquivos desta pasta são enviados ao navegador. Credenciais privadas e regras
que precisem permanecer no servidor devem ficar fora dela.
