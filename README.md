# Fluxo 3D

[Simulador de túnel de vento](https://nathanzd.github.io/air-tunnel/)

O cálculo roda no navegador com WebGL 2 e Web Workers. Os modelos STL e OBJ são processados localmente. Abra a página 3D, escolha o Fastback GT ou importe uma malha fechada, informe a maior dimensão e clique em **Simular**.

## Esteira

Clique em **Esteira** para aproximar a câmera, ver as regiões de rotação dominante pelo critério Q e inspecionar células com fluxo reverso. O painel mostra o histórico de cortes longitudinais e transversais. A cena 3D permanece no campo mais recente. O limiar de Q usa a normalização Q* = Q(L/U)².

## Limites físicos

O solver D3Q19 com colisão BGK usa baixo Reynolds e malha cartesiana. A geometria original recebe mapas interpolados. A aproximação de linhas à superfície é visual. O modelo não inclui solo, rodas em rotação ou modelo de turbulência de alto Reynolds. As visualizações são exploratórias e não foram validadas para projeto de veículos.

## Desenvolvimento

A partir da raiz, execute os comandos abaixo com Node.js e npm instalados.

```
npm ci --prefix Tunel/qa
node build.cjs
```

O build gera Tunel/bundle.js e index.html. O GitHub Pages publica a raiz da branch main. Abra Tunel/3d.html para usar localmente. A versão 2D está em Tunel/index.html.

As licenças das dependências de visualização e da fonte estão no diretório Tunel.
