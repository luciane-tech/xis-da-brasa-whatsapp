[README.md](https://github.com/user-attachments/files/35744944/README.md)
# Xis da Brasa · Cardápio com pedidos pelo WhatsApp

Versão estática do cardápio para Cloudflare Pages. O cliente monta o carrinho, informa os dados de entrega ou retirada e revisa a mensagem. Ao tocar em **Abrir pedido no WhatsApp**, a loja abre uma conversa com a mensagem preenchida. O cliente toca em enviar no WhatsApp e a equipe confirma por lá.

O catálogo é editado no GitHub. A loja funciona sem Vercel, Supabase ou servidor próprio. O dispositivo guarda apenas os itens do carrinho. Nome, telefone e endereço seguem na mensagem do WhatsApp quando o cliente decide enviar. A versão anterior com administração de pedidos continua em um projeto separado.

## Entregar para a lancheria

1. Peça ao dono para criar ou usar as próprias contas do GitHub e da Cloudflare. Durante a implantação, use o acesso concedido a você. O cliente mantém a conta, o repositório e a integração.
2. Crie um repositório privado no GitHub da lancheria. Coloque o conteúdo deste projeto na raiz e use a branch `main`.
3. Abra `catalog/cardapio.json` no GitHub e clique no lápis **Edit this file**. Preencha nome, horário, WhatsApp e os dados reais que a lancheria fornecer. Clique em **Commit changes**.
4. Na Cloudflare, vá a **Workers & Pages → Create application → Pages → Connect to Git**. Autorize o GitHub e selecione o repositório e a branch `main`.
5. Use as configurações abaixo e selecione **Save and Deploy**. A Cloudflare publica um endereço `nome-da-loja.pages.dev` e instala as dependências durante o build.

| Campo | Valor |
| --- | --- |
| Framework preset | Next.js (Static HTML Export), caso apareça |
| Production branch | `main` |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | Raiz do repositório |
| Build environment variable | `NODE_VERSION` = `24` |

O plano gratuito e o subdomínio podem ser usados dentro dos limites do serviço. Domínio próprio é opcional e tem custo de renovação com o registrador. A configuração da loja funciona com o endereço gratuito.

[Integração Git da Cloudflare](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Limites do Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/)

## Controle do cardápio no GitHub

O editor do GitHub é onde o dono faz as alterações. Cada commit na branch `main` inicia uma publicação na Cloudflare. Acompanhe o resultado em **Workers & Pages → projeto → Deployments**. Se o arquivo estiver inválido, o build falha e a publicação anterior segue no ar. As alterações têm histórico no GitHub.

| Quero mudar | Onde editar |
| --- | --- |
| Nome, WhatsApp, endereço e rede social | Campos `name`, `whatsapp`, `address` e `social` |
| Horários | `hours`. Use dias de 0 (domingo) a 6 (sábado) e a hora no formato `18:00` |
| Delivery, retirada e formas de pagamento | `delivery`, `pickup`, `payments` e `fees` |
| Nome e descrição de um produto | `name` e `description` no produto |
| Preço | `cents` em centavos. Exemplo de R$ 29,90 → `2990` |
| Promoção | Coloque o preço promocional em `cents` e o anterior em `regularCents`. Para encerrar, restaure `cents` e remova `regularCents` |
| Foto | Envie a imagem para `public/` usando **Add file → Upload files**. Em `image`, use o nome com barra inicial, como `/xis-artesanal.webp` |
| Novo produto | Copie um objeto em `products`, atribua um `id` único e escolha uma categoria que exista em `categories` |
| Exibir, ocultar ou marcar esgotado | Use `active` e `soldOut` |
| Adicionais | Edite `extras` no produto, com nome, ID único e valor em centavos |

O WhatsApp oficial deve ter **55 + DDD + número**, só com dígitos. O campo começa vazio para a demonstração. Antes de entregar a loja, cadastre o número real e confira uma mensagem de teste em horário de funcionamento. Os preços e fotos incluídos são demonstrativos.

O status aberto ou fechado é calculado no navegador, no fuso definido em `timezone`. A finalização fora do horário depende de `scheduled`. Confirmações e pagamentos são combinados no WhatsApp.

## Testar localmente

Com Node.js 24 instalado:

```sh
npm ci
npm test
npm run build
npm run preview
```

Abra `http://127.0.0.1:3000`. Use `npm run dev` durante alterações. A pasta `out` é gerada no build e contém o site estático pronto para hospedagem. Para instalar o PWA, acesse a versão online por HTTPS ou teste no localhost.
