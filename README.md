# FormLab

Extensão do Chrome que gera dados de teste brasileiros para preencher formulários. Feita em HTML, CSS e JavaScript puros, sem dependências e sem permissões especiais.

| Campo | O que gera |
| --- | --- |
| Nome | Completo ou só o primeiro nome |
| CPF | Com dígitos verificadores válidos |
| Nascimento | Pessoa entre 18 e 80 anos |
| E-mail | Baseado no nome, sempre em `example.com` (domínio reservado para testes) |
| Telefone | Celular ou fixo, com DDD existente |
| CNPJ | Numérico ou alfanumérico, com dígitos verificadores válidos |

## Como usar

- **Clique no valor** para copiar.
- **Clique em ↻** para gerar outro e já copiar.
- **Gerar tudo** troca todos os dados. Até lá, eles são mantidos mesmo ao fechar o popup.
- **Copiar com pontuação** desligado copia `12345678909` em vez de `123.456.789-09`.

## Instalação

1. Baixe ou clone este repositório.
2. Abra `chrome://extensions` e ative o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e selecione a pasta do projeto.

## Desenvolvimento

- `geradores.js`: geração dos dados, sem dependência do navegador
- `app.js`, `index.html`, `styles.css`: interface do popup
- `nomes.json`: nomes e sobrenomes; os `comuns` saem em 80% dos sorteios

Os testes rodam com Node.js 20 ou mais recente:

```bash
npm test
```

## Aviso

Os dados são aleatórios e servem apenas para testes. Por serem válidos, um CPF, CNPJ ou telefone gerado pode coincidir com um real.
