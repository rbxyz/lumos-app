# Lumos App

Aplicação para gestão de investimentos com funcionalidades de análise de ativos e carteiras.

## Funcionalidades

### AssetQuickActions
- **Registrar ativo**: Cadastra um novo ativo no sistema
- **Sync histórico**: Sincroniza dados históricos de preços e dividendos
- **Salvar fundo**: Salva um fundo com preço atual de mercado (dados de teste)
- **DY 12m**: Calcula e exibe o dividend yield dos últimos 12 meses
- **Sugestões**: Sistema de autocompletar para tickers de ativos

### Endpoints de API

#### Assets
- `POST /api/trpc/assets.register` - Registra um novo ativo
- `POST /api/trpc/assets.sync` - Sincroniza dados históricos
- `GET /api/trpc/assets.currentPrice` - Obtém preço atual de mercado
- `GET /api/trpc/assets.testPrice` - Endpoint de teste com dados mockados
- `GET /api/trpc/assets.dy12m` - Calcula dividend yield 12 meses
- `GET /api/trpc/assets.suggest` - Sugestões de tickers
- `GET /api/trpc/assets.list` - Lista todos os ativos

#### Teste de Preços
- `GET /api/test-price/[ticker]` - Endpoint de teste que retorna dados JSON mockados

## Como usar

1. **Digite um ticker** (ex: HGLG11, PETR4)
2. **Visualize o preço atual** (dados de teste com atualização a cada 30s)
3. **Clique em "Salvar Fundo"** para registrar o ativo com preço atual
4. **Use "Sync histórico"** para baixar dados históricos completos

## Tecnologias

- Next.js 14
- tRPC
- Drizzle ORM
- PostgreSQL
- Tailwind CSS
- TypeScript

## Desenvolvimento

```bash
npm install
npm run dev
```

## Banco de Dados

```bash
./start-database.sh
```
