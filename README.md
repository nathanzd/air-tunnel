# Fluxo 3D

[Simulador de túnel de vento](https://nathanzd.github.io/air-tunnel/)

O cálculo roda no navegador com WebGL 2 e Web Workers. Os modelos STL e OBJ são processados localmente. Abra a página 3D, escolha o Fastback GT ou importe uma malha fechada, informe a maior dimensão e clique em **Simular**.

## Importar um modelo

Selecione **Importar STL ou OBJ** ou arraste um arquivo para a página. O leitor aceita STL binário e ASCII. Na versão 3D, a prévia mostra o modelo original antes da validação dos parâmetros de cálculo. Se o modelo aparecer mas **Simular** estiver desativado, confira o aviso abaixo dos resultados. Erros de leitura aparecem junto ao seletor de arquivos.

## Piso e rodas

O Fastback GT inicia com piso móvel e pneus girando. O vento e o piso seguem +X. A velocidade angular em torno de Y é −U/R, dando +U na parte inferior do pneu. Para comparar, use o mesmo modelo com piso fixo ou móvel e pneus travados ou girando. A combinação de piso fixo com rotação, ou piso móvel com travamento, representa escorregamento. A distância ao chão é medida da base do modelo.

No 3D, use uma malha fechada de até 120 MB. O limite é de 2,4 milhões de triângulos para STL e 1 milhão para OBJ. Os dois limites se aplicam ao mesmo tempo. Um STL binário de 120 MB comporta até 2.399.998 triângulos. A importação preserva todas as faces, e a resolução da simulação continua definida pela malha CFD.

Para rodas giratórias, use o veículo alinhado com a frente em −X e Z para cima. Confira raio, largura, bitola e a distância dos eixos à frente do veículo. As quatro rodas são aproximadas por envelopes cilíndricos idênticos. A geometria CFD é fixa. Os raios do Fastback giram visualmente e os arcos são indicadores. O movimento é mostrado em tempo ilustrativo.

## Refinamento automático

Com piso fixo ou móvel, comece pela base 24 e abra **Ver corte da malha**. Alterne entre **Rodas** e **Centro** para conferir a passagem de ar até o piso. Se o navegador ficar lento, experimente a base 16.

O bloco local envolve o modelo e os pneus e chega ao chão. As células têm metade do lado e o solver avança dois subpassos locais por passo da base. Os dois níveis trocam dados a cada passo. O bloco é ajustado à geometria e permanece fixo durante o cálculo. Acima da base 32 ou se o bloco exceder 220 mil células, o simulador mantém a malha uniforme. A economia indicada compara as células alocadas pelo solver com uma malha uniforme de mesmo espaçamento local. O tempo de execução e a memória total do navegador também dependem da geometria e da visualização.

As forças, os mapas da superfície e o CSV usam a malha fina. As trajetórias e o plano de velocidade usam os dados locais dentro do bloco. Use **VTK local** para examinar a região refinada no ParaView. O VTK do túnel e a visualização da esteira usam médias locais na grade base.

## Visualização e exportação

A vista de velocidade usa um plano XZ móvel em Y. Ative Vetores para ver a projeção local de U ou escolha linhas 3D por pressão ou velocidade. O botão Exportar VTK salva o campo instantâneo em uma grade estruturada binária para o ParaView. Os pontos são os centros das células. U é a velocidade em m/s, p_relative é a pressão relativa em Pa e solid diferencia ar (0) de sólido (1). O arquivo não é um caso do OpenFOAM.

## Esteira

Clique em **Esteira** para aproximar a câmera, ver as regiões de rotação dominante pelo critério Q e inspecionar células com fluxo reverso. O painel mostra o histórico de cortes longitudinais e transversais. A cena 3D permanece no campo mais recente. O limiar de Q usa a normalização Q* = Q(L/U)².

## Limites físicos

O solver D3Q19 usa baixo Reynolds e malha cartesiana. Sem chão, usa BGK. No modo com piso, usa TRT com produto de relaxação 3/16 e reflexão a meia célula nas paredes móveis. O teto é deslizante. As forças são calculadas nos links do modelo e excluem a reação do chão. O modo com chão preenche o centro das células por interseção, enquanto o modo livre usa uma casca conservadora. A geometria original recebe mapas interpolados. A aproximação de linhas à superfície é visual. Não há modelo de turbulência de alto Reynolds. A resolução 48 exige bastante memória e ainda deixa apenas duas células na folga central do Fastback GT de fábrica. Uma malha insuficiente pode fechar o vão e distorcer as forças. Avalie a sensibilidade à malha e aos passos. As visualizações são exploratórias e não foram validadas para projeto de veículos.

## Desenvolvimento

A partir da raiz, execute os comandos abaixo com Node.js e npm instalados.

```
npm ci --prefix Tunel/qa
node build.cjs
node Tunel/qa/roadtest.mjs 10 100 empty
node Tunel/qa/roadtest.mjs 16 600 moving
node Tunel/qa/refinetest.mjs 10 100 empty
node Tunel/qa/refinetest.mjs 16 600 auto
node Tunel/qa/refinetest.mjs 32 1200 uniform
node Tunel/qa/importlimits.mjs
node Tunel/qa/stlcheck.cjs
```

O build gera Tunel/bundle.js, Tunel/importer.js e index.html. O teste stlcheck.cjs usa o Microsoft Edge. O GitHub Pages publica a raiz da branch main. Abra Tunel/3d.html para usar localmente. A versão 2D está em Tunel/index.html.

As licenças das dependências de visualização e da fonte estão no diretório Tunel.
