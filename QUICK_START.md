# 🚀 Guia Rápido de Início

## ⚡ 5 Minutos para Começar

### Passo 1: Abrir a Aplicação (2 minutos)

**Com Live Server (Recomendado):**
1. Abra VS Code
2. Abra a pasta: `c:\Users\cleiton.assis\Downloads\sistema_de_controle_de_almoxarifado_by_aggressivepotion0512058`
3. Clique direito em `index.html`
4. Selecione **\"Open with Live Server\"**
5. Browser abre automaticamente ✅

**Sem Live Server:**
1. Abra terminal/PowerShell
2. `cd \"c:\Users\cleiton.assis\Downloads\sistema_de_controle_de_almoxarifado_by_aggressivepotion0512058\"`
3. `python -m http.server 8000`
4. Acesse `http://localhost:8000` no navegador ✅

### Passo 2: Fazer Login (1 minuto)

Credenciais padrão:
- **Usuário**: `admin`
- **Senha**: `admin`

Clique em **Entrar** ✅

### Passo 3: Explorar Dashboard (2 minutos)

Você verá:
- 📊 **4 Gráficos** (Estoque, Movimentações, Categorias, Estoque Baixo)
- 📋 **Tabela de Produtos** com filtros
- 🎯 **Filtros Avançados** (Busca, Categoria, Unidade, Mínimo, Top N)
- 💾 **Botões de Ação** (Aplicar, Limpar, Exportar CSV)

---

## 📌 Operações Principais

### Adicionar Produto

1. Clique em **Produtos** no menu lateral
2. Clique em **Novo Produto**
3. Preencha os campos:
   - **Código**: Ex: `P001`
   - **Nome**: Ex: `Parafuso M8`
   - **Categoria**: Ex: `Ferragens`
   - **Unidade**: Ex: `Un` (unidade)
   - **Estoque Atual**: Ex: `100`
   - **Estoque Mínimo**: Ex: `20`
4. Clique em **Salvar** ✅

### Registrar Entrada de Estoque

1. Clique em **Entradas** no menu lateral
2. Clique em **Nova Entrada**
3. Selecione o **Produto**
4. Digite a **Quantidade**
5. (Opcional) Adicione descrição e fornecedor
6. Clique em **Salvar** ✅

### Criar Requisição (Saída)

1. Clique em **Saídas** no menu lateral
2. Clique em **Nova Saída**
3. Selecione o **Requisitante** (pessoa)
4. Clique em **Adicionar Item**
5. Selecione produto e quantidade
6. (Opcional) Faça assinatura eletrônica
7. Clique em **Salvar** ✅
8. Admin pode "Entregar" para descontar estoque

### Gerar Relatório

1. Clique em **Relatórios** no menu lateral
2. Selecione filtros (ano, tipo, categoria)
3. Clique em **Gerar Relatório**
4. Veja tabela com dados
5. Clique em **Exportar CSV** para download ✅

### Ver Auditoria

1. Clique em **Auditoria** no menu lateral (admin/master apenas)
2. Veja log de todas as ações
3. Clique em **Detalhes** para ver antes/depois
4. Use filtros para encontrar ações específicas

---

## 🎨 Navegação

### Menu Principal (Sidebar)

```
📊 Dashboard      → Visão geral com gráficos
📦 Produtos       → Gestão de produtos
📥 Entradas       → Registro de entradas
📤 Saídas         → Requisições e entregas
👥 Pessoas        → Gestão de requisitantes
👨‍💼 Usuários        → Gestão de usuários (admin/master)
📋 Relatórios     → Relatórios e exportação
🔍 Auditoria      → Log de ações (admin/master)
```

### Controles

| Ação | Combinação |
|------|-----------|
| Novo | Clique em botão "Novo..." |
| Editar | Clique no ícone ✏️ |
| Deletar | Clique no ícone 🗑️ |
| Visualizar Detalhes | Clique no ícone 👁️ |
| Pesquisar | Use barra de busca |

---

## 💡 Dicas Úteis

### Dashboard
- **Filtrar por Categoria**: Selecione no dropdown "Categoria"
- **Ver Produtos de Baixo Estoque**: Ajuste "Min (extra)" e clique "Aplicar"
- **Limpar Filtros**: Clique no botão "Limpar"
- **Exportar Dados**: Clique em "Exportar CSV"
- **Top N Produtos**: Ajuste o valor de "Top N (estoque baixo)" para ver mais/menos produtos

### Produtos
- **Buscar Rápido**: Use Ctrl+F
- **Ver Histórico**: Clique no ícone de relógio
- **Ativar/Desativar**: Toggle o checkbox "Ativo"

### Saídas
- **Adicionar Múltiplos Itens**: Clique em "Adicionar Item" várias vezes
- **Assinatura**: Desenhe no quadro de assinatura
- **Anexos**: Clique em "Adicionar Arquivo"

### Relatórios
- **Por Período**: Selecione o ano desejado
- **Por Tipo**: Escolha entre \"Entrada\" e \"Saída\"
- **Exportar**: Clique em \"Exportar CSV\" para download

---

## 🔐 Perfis de Usuário

### 🔑 Master
- Acesso total a tudo
- Pode gerenciar usuários
- Pode ver auditoria

### 🔧 Admin
- Gerenciar produtos, entradas, saídas
- Ver relatórios
- Ver auditoria

### 👤 User
- Fazer requisições
- Ver produtos
- Ver seus próprios registros

---

## ⚙️ Configurações

### Mudar Tema
Atualmente apenas tema claro. Temas personalizados em desenvolvimento.

### Gerenciar Usuários (Master/Admin)
1. Vá para **Usuários**
2. Novo usuário, editar ou deletar
3. Defina role: Master, Admin, User

### Gerenciar Requisitantes (Admin/Master)
1. Vá para **Pessoas**
2. Novo requisitante, editar ou deletar
3. Preencha: Nome, Setor, Telefone

---

## 🐛 Solução de Problemas

### Problema: Dados não aparecem
**Solução**: 
- Limpe cache (Ctrl+Shift+Delete)
- Recarregue página (Ctrl+R)
- Verifique localStorage (F12 → Storage → LocalStorage)

### Problema: Gráficos não carregam
**Solução**:
- Aguarde alguns segundos
- Clique no botão \"Aplicar\" nos filtros
- Verifique console (F12) por erros

### Problema: Não consegue fazer login
**Solução**:
- Usuário padrão: `admin` / `admin`
- Limpe dados (Console: `localStorage.clear()`)
- Recarregue página

### Problema: CSV não baixa
**Solução**:
- Desative bloqueador de pop-ups
- Tente em navegador diferente
- Verifique permissões de download

---

## 📊 Dados de Exemplo

Produtos iniciais (após login):

| Código | Nome | Unidade | Estoque | Mínimo | Categoria |
|--------|------|---------|---------|--------|-----------|
| P001 | Parafuso M8 | Un | 100 | 20 | Ferragens |
| P002 | Tinta Branca | L | 5 | 10 | Tintas |
| P003 | Cimento | Kg | 500 | 200 | Materiais |
| P004 | Areia | m³ | 2 | 5 | Materiais |

---

## 📞 Contato / Suporte

Para problemas ou dúvidas:
1. Abra **DevTools** (F12)
2. Verifique **Console** por erros
3. Verifique **Network** por falhas de carregamento
4. Veja pasta de **Testing** para testes completos

---

## ✅ Checklist - Primeira Execução

- [ ] Live Server aberto
- [ ] Login com admin/admin
- [ ] Dashboard carrega
- [ ] Pelo menos 1 produto existe
- [ ] Gráficos aparecem
- [ ] Filtros funcionam
- [ ] Tabela mostra produtos

---

## 🎯 Próximas Ações

**Se tudo funcionou:**
1. ✅ Explore cada aba (Produtos, Entradas, Saídas, etc)
2. ✅ Adicione alguns dados de teste
3. ✅ Teste filtros e exportação
4. ✅ Veja auditoria de mudanças
5. ✅ Gere um relatório

**Se encontrou problemas:**
1. 📋 Veja arquivo `TESTING_INSTRUCTIONS.md`
2. 📋 Veja arquivo `APPLICATION_STATUS.md`
3. 📋 Abra DevTools e procure por erros

---

**Bem-vindo ao Sistema de Almoxarifado! 🎉**

Qualquer dúvida, consulte a documentação na pasta do projeto.
