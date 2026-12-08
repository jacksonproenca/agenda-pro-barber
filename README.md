# ✂️ AgendaPro Barber

**Sistema de gerenciamento de agendamentos para barbearias.**

O AgendaPro Barber é uma aplicação web desenvolvida para facilitar a organização dos horários e o gerenciamento dos atendimentos de uma barbearia.

O sistema possui uma interface moderna, responsiva e intuitiva, permitindo que o profissional organize sua rotina diretamente pelo celular ou computador.

## 🌐 Acesse o projeto

**[Abrir AgendaPro Barber](https://agenda-pro-barber-eta.vercel.app/)**

## 📸 Sobre o projeto

O objetivo do AgendaPro Barber é oferecer uma ferramenta simples e prática para ajudar barbeiros a organizar seus atendimentos e administrar seus horários.

## 🚀 Funcionalidades

- 🔐 Cadastro, login e recuperação de senha.
- 📅 Visualização dos próximos atendimentos.
- 🗓️ Agenda por dia, com navegação entre os dias.
- ✂️ Registro de atendimentos com nome do cliente, serviço, dia e horário.
- ✏️ Edição de agendamentos.
- ❌ Cancelamento de atendimentos.
- ⏰ Bloqueio de horários que se sobrepõem, inclusive na virada da meia-noite.
- ⚙️ Configurações da conta: alteração de nome e senha.
- 📱 Interface adaptada para dispositivos móveis.
- ☁️ Armazenamento de dados na nuvem.

## 🛠️ Tecnologias utilizadas

| Tecnologia | Utilização |
|---|---|
| React | Construção da interface |
| Vite | Ambiente de desenvolvimento |
| JavaScript | Lógica da aplicação |
| CSS | Estilização e responsividade |
| Firebase Authentication | Autenticação de usuários |
| Cloud Firestore | Banco de dados |
| Git e GitHub | Versionamento |
| Vercel | Hospedagem |

## 🔒 Segurança

O sistema utiliza autenticação do Firebase e regras de segurança do Cloud Firestore para restringir o acesso aos dados de cada usuário autenticado. As regras estão no arquivo [`firestore.rules`](firestore.rules).

## 💻 Executar o projeto localmente

Clone o repositório:

```bash
git clone https://github.com/jacksonproenca/agenda-pro-barber.git
```

Entre na pasta:

```bash
cd agenda-pro-barber
```

Instale as dependências:

```bash
npm install
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

## 📦 Gerar versão de produção

```bash
npm run build
```

## 👨‍💻 Desenvolvedor

Projeto desenvolvido por **Jackson Almeida**.

Desenvolvido com React, JavaScript e Firebase, como projeto prático de aprendizado e desenvolvimento de soluções web.

## 📄 Licença

Projeto desenvolvido para fins de aprendizado e demonstração de portfólio.

## 📱 Demonstração do sistema

### Tela de login

![Login mobile](docs/images/agenda-pro-mobile-login.jpg)

### Agenda — versão mobile

![Agenda mobile](docs/images/agenda-pro-mobile-agenda.jpg)

### Agendamento — versão mobile

![Agendamento mobile](docs/images/agenda-pro-mobile-agendamento.jpg)
