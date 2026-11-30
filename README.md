# Blue Jeans Neural

Complemento independente para o tema Blue Jeans. Abre uma aba de gráfico com as notas Markdown do cofre e seus links internos resolvidos.

![Modo neural ligado em um cofre fictício do Obsidian](screenshots/graph.png)

## Instalação manual

1. No cofre de teste, copie a pasta `blue-jeans-neural` contendo `main.js`, `manifest.json` e `styles.css` para `.obsidian/plugins/`.
2. Reinicie o Obsidian e ative **Blue Jeans Neural** em **Plugins da comunidade**.
3. Use o ícone de rede na barra lateral ou o comando **Abrir gráfico neural**.
4. Clique em **Modo neural** para alternar entre o gráfico estático e pulsos contínuos, movimento orbital sutil e nomes em sequência. Passe o cursor sobre um nó para ver seu nome. Arraste para navegar e role para aplicar zoom. Clique em um nó para focar suas conexões ou use **Abrir nota**.
5. Busque uma nota pelo nome e clique em **Centralizar**. Em **Pasta**, informe o caminho a partir da raiz do cofre. Em **Tag**, informe uma tag como `#ideias`. As duas condições podem ser combinadas.
6. Escolha **1 nível** ou **2 níveis** para expandir o foco. Use **Suave**, **Normal** ou **Intenso** para ajustar os pulsos. Redes densas exibem menos pulsos simultâneos.

Testado no Obsidian 1.15.1 para desktop. A animação pausa quando a aba fica oculta e a preferência do sistema por movimento reduzido mantém o gráfico estático. Em cofres grandes, a visualização prioriza as 750 notas mais conectadas e desenha até 3.000 conexões. Os dados ficam no cofre.

Rander Carrijo
