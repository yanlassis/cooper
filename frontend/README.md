# Cooper — front-end

React + Vite + Cytoscape. Identidade: Geist, cobalto #2A45E0, tinta #0C1424.

## Rodar
```
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## API real × dados falsos
- Padrão: chama `http://localhost:8000` (mude com `VITE_API_URL`). Se a API não responder em 6 s ou der erro, cai nos dados falsos de `src/mock.js` e a barra lateral avisa.
- `VITE_USE_MOCK=1 npm run dev` força só dados falsos.
- Contrato esperado: ver `src/mock.js` (mesmos formatos do guia). Extras que o mock usa e o back pode ignorar:
  - `GET /grupos`: `numeros {relatos, grupos, prejuizo_agrupado, pct_ligados, isolados}`, `grupos[]`, `nos[]` (com `x`,`y`), `arestas[]`. No modo `chave`, cada grupo pode ter `abre` (id do grupo que abre ao clicar).
  - `GET /grupos/{id}`: `grupo`, `entidades {chaves[], tracos[]}`, `ligacoes[]`, `relatos[] {id,data,municipio,valor,texto,evidencias[{trecho,tipo}]}`. O `trecho` precisa ser substring exata do `texto`.
  - `POST /grupos/{id}/dossie`: `{secoes:[{titulo, frases:[{texto, citacoes:["R-023"]}]}]}`.
  - `POST /relatos` (body `{texto}`): `{grupo, confianca, motivos[], extracao{}}`, opcional `x`,`y` para posicionar o relato no grafo.
  - `GET /metricas`: `{chave:{precisao,revocacao,f1,ari,quadrilhas:[x,4],isolados:[x,y]}, completo:{...}, kit:{relatos,regex,llm,ligacoes_certas,ligacoes_total}}`.

## Estrutura
- `src/screens/` Painel, Grupo, RelatoNovo, Metricas
- `src/components/Graph.jsx` grafo (posições vêm do back; `stop(true)` antes de cada animação)
- `src/api.js` chamadas + fallback; `src/mock.js` dados falsos
