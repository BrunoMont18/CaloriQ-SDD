# Objetivo
Desenvolver um protótipo web do aplicativo CaloriQ para registro alimentar, acompanhamento de metas nutricionais e hidratação, e estimativa nutricional de refeições com apoio de inteligência artificial e revisão manual pelo usuário.

# Requisitos Funcionais
- RF01: Permitir registrar uma refeição informando nome, tipo (Café da manhã, Almoço, Jantar, Lanche), porções, calorias, proteínas, carboidratos e gorduras.
- RF02: Permitir enviar ou importar uma imagem de refeição para solicitar estimativa nutricional (com modo demonstração identificável caso a IA não esteja configurada).
- RF03: Exibir os dados estimados para revisão manual antes de confirmar o registro no diário.
- RF04: Listar, editar e excluir refeições registradas no diário alimentar.
- RF05: Permitir visualizar e atualizar metas diárias de calorias, macronutrientes e água.
- RF06: Permitir editar o perfil local do usuário (nome, peso e avatar).
- RF07: Permitir registrar consumo de água (adicionar ou ajustar ml) e exibir o total diário.
- RF08: Disponibilizar um chat simples para tirar dúvidas textuais sobre alimentos.

# Requisitos Não Funcionais
- RNF01: A interface deve ser responsiva, clara e de fácil navegação em telas desktop e mobile.
- RNF02: Valores de calorias, macronutrientes, porções e metas não podem ser negativos.
- RNF03: O sistema deve deixar claro que as estimativas são aproximações e não substituem orientação clínica.
- RNF04: Chaves de API não devem ser versionadas no código-fonte (usar variáveis de ambiente `.env`).
- RNF05: Código organizado em camadas separadas (frontend, rotas de API e persistência).