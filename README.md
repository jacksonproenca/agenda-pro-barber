<div align="center">

# ✂️ AgendaPro Barber

**Agenda, caixa e lembretes por WhatsApp para barbeiros, direto no celular.**

[![Acessar o sistema](https://img.shields.io/badge/Acessar-agenda--pro--barber-d6a84f?style=for-the-badge)](https://agenda-pro-barber-eta.vercel.app/)

![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-ffca28?logo=firebase&logoColor=black)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-5a0fc8)

</div>

---

## 📖 Sobre o projeto

O **AgendaPro Barber** é uma aplicação web para barbeiros organizarem a rotina da barbearia: marcar atendimentos, fechar cada atendimento com o valor recebido, acompanhar o faturamento e lembrar o cliente pelo WhatsApp.

Foi pensado para o **celular**: funciona como um aplicativo instalável (PWA), com barra de navegação inferior e botões grandes. Cada barbeiro entra com a própria conta e vê **apenas os próprios dados**.

O sistema já é usado por barbeiros reais, e as funcionalidades nasceram das sugestões deles.

## 📸 Demonstração

<p align="center">
  <img src="docs/images/agenda-pro-mobile-login.jpg" alt="Tela de login" width="240">
  <img src="docs/images/agenda-pro-mobile-agenda.jpg" alt="Agenda do dia" width="240">
  <img src="docs/images/agenda-pro-mobile-agendamento.jpg" alt="Novo atendimento" width="240">
</p>

## 🚀 Funcionalidades

### 📅 Agenda
- Agenda por dia, com navegação entre os dias e atalho para "hoje".
- Registro de atendimentos com cliente, serviço, dia e horário.
- Edição e cancelamento de atendimentos.
- Bloqueio automático de horários que se sobrepõem, levando em conta a duração de cada serviço, inclusive na virada da meia-noite.
- Lista dos próximos atendimentos na tela inicial.

### ✅ Fechamento do atendimento
- Botões **Concluir**, **Faltou** e **Reabrir**.
- Ao concluir, é possível ajustar o valor do serviço e somar produtos vendidos.
- O nome e o preço ficam copiados no atendimento, então mudar um preço depois não altera o histórico.

### 💰 Caixa
- Resumo por dia, semana ou mês: faturamento, atendimentos concluídos, ticket médio, faltas e valor previsto.
- Separação entre faturamento de serviços e de produtos.

### 🧾 Serviços e produtos
- Cadastro de serviços (nome, duração e preço) e de produtos.
- Itens podem ser desativados, em vez de apagados, para não quebrar o histórico.
- Serviços padrão prontos para começar rápido.

### 💬 Lembrete por WhatsApp
- Campo opcional de telefone do cliente ao agendar.
- Botão **Lembrar**, que abre o WhatsApp com a mensagem pronta (dia, horário e serviço).
- O sistema anota quando o lembrete foi aberto. Funciona pelo link `wa.me`, sem API paga.

### 🔗 Agendamento online pelo cliente
- O barbeiro liga a opção em **Ajustes**, define dias, expediente e pausa, e envia o link.
- O cliente escolhe serviço, dia e horário livre, sem criar conta.
- O atendimento entra na agenda na hora, com a etiqueta **pelo link**.
- Dois clientes não conseguem reservar o mesmo horário: a reserva é uma transação conferida pelas regras do banco.

### 📣 Página da barbearia e indicação de amigos
- Nome, logo, endereço com mapa e WhatsApp na página de agendamento.
- Link curto para divulgar, como `/rg-barber`.
- Promoção opcional: o cliente informa quem o indicou e o sistema conta os amigos atendidos até o corte grátis.

### 📱 Aplicativo instalável (PWA)
- Pode ser instalado na tela inicial do Android e do iPhone, sem loja de aplicativos.
- Navegação inferior no celular e layout adaptado ao computador.

### 🔐 Conta
- Cadastro, login com e-mail e senha ou com Google, e recuperação de senha.
- Alteração de nome e senha nas configurações.

## 🛠️ Tecnologias

| Tecnologia | Uso |
|---|---|
| [React 19](https://react.dev/) | Interface |
| [Vite](https://vite.dev/) | Ambiente de desenvolvimento e build |
| JavaScript e CSS | Lógica e estilização responsiva |
| [Firebase Authentication](https://firebase.google.com/docs/auth) | Login de usuários |
| [Cloud Firestore](https://firebase.google.com/docs/firestore) | Banco de dados em tempo real |
| [Vercel](https://vercel.com/) | Hospedagem e deploy automático |
| ESLint | Padronização do código |

## 🗂️ Estrutura do projeto

```text
src/
├── pages/         # Telas: Agenda, Caixa, Catalogo, Configuracoes, Login
├── components/    # Componentes: fechamento, botão de lembrete, ícones, login Google
├── services/      # Regras de negócio puras (caixa, atendimento, catálogo, whatsapp) e Firebase
├── hooks/         # useColecaoUsuario (leitura em tempo real do Firestore)
├── App.jsx        # Navegação, menu e carregamento dos dados
└── *.css          # Estilos globais e do formato de aplicativo
public/            # Ícones e manifest do PWA
docs/images/       # Capturas de tela
firestore.rules    # Regras de segurança do banco
```

As regras de negócio (cálculos do caixa, telefone, mensagem do lembrete) ficam em funções puras na pasta `services/`, separadas da interface, o que facilita testar e manter.

## 🗃️ Modelo de dados

```text
usuarios/{uid}/agendamentos/{id}   # clienteNome, clienteTelefone, servico, data, horario,
                                   # duracao, valor, status, valorTotal, produtos, lembreteEm
usuarios/{uid}/servicos/{id}       # nome, duracao, preco, ativo
usuarios/{uid}/produtos/{id}       # nome, preco, ativo

usuarios/{uid}/indicacoes/{nome}   # nome, usados (cortes grátis já usados)

paginas/{uid}                      # público: nome, logo, local, whatsapp, endereco, servicos, expediente, ativo
paginas/{uid}/dias/{data}          # público: só blocos de 15 min ocupados, sem dados de clientes
enderecos/{endereco}               # público: uid da barbearia dona do link curto
```

Status de um atendimento: `Confirmado`, `Concluído`, `Faltou` e `Cancelado`.

## 🔒 Segurança e privacidade

- Cada barbeiro só lê e grava dentro de `usuarios/{seu uid}/`. As regras ficam em [`firestore.rules`](firestore.rules).
- Pelo link de agendamento, o cliente só consegue criar uma reserva válida em horário livre. Ele não lê a agenda nem os dados de outros clientes.
- Os dados dos clientes, como o telefone, ficam apenas na conta do barbeiro. Por serem dados pessoais, devem ser coletados só para o atendimento e o lembrete, conforme a LGPD.
- As chaves do Firebase usadas em aplicações web são públicas por natureza. Quem protege os dados são as regras do Firestore, não o sigilo da chave.

## 💻 Executar localmente

Pré-requisito: [Node.js](https://nodejs.org/) 20.19 ou superior.

```bash
git clone https://github.com/jacksonproenca/agenda-pro-barber.git
cd agenda-pro-barber
npm install
npm run dev
```

Para abrir no celular, na mesma rede Wi-Fi:

```bash
npm run dev -- --host
```

### Usando o seu próprio projeto Firebase

O arquivo `src/services/firebase.js` aponta para o projeto Firebase do autor. Para rodar com o seu:

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com/).
2. Ative **Authentication** (e-mail/senha e Google) e **Firestore Database**.
3. Substitua o objeto `firebaseConfig` em `src/services/firebase.js` pelos dados do seu app web.
4. Publique o conteúdo de `firestore.rules` em *Firestore Database → Regras*.

## 📜 Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Visualiza a versão de produção localmente |
| `npm run lint` | Verifica o código com ESLint |

## 📲 Instalar como aplicativo

- **Android (Chrome):** abra o site, toque nos três pontinhos (⋮) e escolha **Instalar app**.
- **iPhone (Safari):** toque em compartilhar e em **Adicionar à Tela de Início**.

## 🗺️ Próximos passos

- [ ] Mensagem do lembrete configurável por barbeiro
- [ ] Ficha do cliente com histórico de atendimentos
- [ ] Bloqueio de horários (folgas e almoço)
- [x] Agendamento online pelo próprio cliente

## 👨‍💻 Autor

Desenvolvido por **Jackson Almeida** como projeto prático com React, JavaScript e Firebase.

[![GitHub](https://img.shields.io/badge/GitHub-jacksonproenca-181717?logo=github)](https://github.com/jacksonproenca)

## 📄 Licença

Projeto desenvolvido para fins de aprendizado e demonstração de portfólio.
