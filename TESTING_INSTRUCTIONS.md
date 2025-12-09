# 🧪 Instruções de Testes para o Dashboard Refatorado

## 📌 Pré-Requisitos

- Windows 10 ou superior
- Um navegador moderno (Chrome, Firefox, Edge)
- Um servidor HTTP local (Python, Node.js, PHP, ou Live Server do VS Code)

---

## 🚀 Opção 1: Live Server do VS Code (Recomendado)

### Instalação da Extensão
1. Abra VS Code
2. Vá para **Extensions** (Ctrl+Shift+X)
3. Busque por "Live Server" (por ritwickdey)
4. Clique em **Install**

### Iniciar o Servidor
1. Abra a pasta do projeto em VS Code
2. Clique com botão direito em `index.html`
3. Selecione **"Open with Live Server"**
4. O navegador abrirá automaticamente em `http://127.0.0.1:5500`

**Vantagens:**
- ✅ Auto-reload quando arquivos são salvos
- ✅ Fácil de usar
- ✅ Não requer instalação adicional

---

## 🚀 Opção 2: Python (Se Instalado)

### Via Linha de Comando
```powershell
cd "c:\Users\cleiton.assis\Downloads\sistema_de_controle_de_almoxarifado_by_aggressivepotion0512058"
python -m http.server 8000
```

### Acessar
- Abra o navegador e vá para: `http://localhost:8000`

---

## 🚀 Opção 3: Node.js / npm (Se Instalado)

### Instalar http-server globalmente (uma vez)
```powershell
npm install -g http-server
```

### Iniciar o Servidor
```powershell
cd "c:\Users\cleiton.assis\Downloads\sistema_de_controle_de_almoxarifado_by_aggressivepotion0512058"
http-server -p 8000
```

### Acessar
- Abra o navegador e vá para: `http://localhost:8000`

---

## 🚀 Opção 4: PHP (Se Instalado)

```powershell
cd "c:\Users\cleiton.assis\Downloads\sistema_de_controle_de_almoxarifado_by_aggressivepotion0512058"
php -S localhost:8000
```

### Acessar
- Abra o navegador e vá para: `http://localhost:8000`

---

## 🔐 Login de Teste

Após iniciar o servidor, você verá a tela de login. Use:

| Campo | Valor |
|-------|-------|
| **Usuário** | `admin` |
| **Senha** | `admin` |

---

## 📋 Checklist de Testes - Painel de Produtos

### 1. ✅ Estrutura e Layout

- [ ] Painel aparece com título "Produtos (Visão Rápida)"
- [ ] Ícone de caixa/box (fa-boxes) aparece ao lado do título
- [ ] Filtros aparecem em uma única linha horizontal
- [ ] Botões de ação (Aplicar, Limpar, Exportar CSV) aparecem alinhados à direita
- [ ] Tabela de produtos aparece abaixo dos filtros

### 2. ✅ Filtros

#### Buscar
- [ ] Digitar código de produto filtra corretamente
- [ ] Digitar nome de produto filtra corretamente
- [ ] Filtro limpa ao clicar em "Limpar"

#### Categoria
- [ ] Dropdown lista todas as categorias disponíveis
- [ ] Seleção de categoria filtra apenas produtos dessa categoria
- [ ] Opção "Todas" remove filtro de categoria

#### Unidade
- [ ] Dropdown lista unidades: Un, Pc, Kg, m, L, m², m³, etc.
- [ ] Seleção filtra apenas produtos dessa unidade
- [ ] Opção "Todas" remove filtro

#### Mínimo (Min/extra)
- [ ] Campo numérico aceita valores
- [ ] Mostra apenas produtos com estoque ≤ valor digitado
- [ ] Campo vazio = sem filtro de mínimo

#### Top N (estoque baixo)
- [ ] Campo numérico entre 1 e 50
- [ ] Afeta apenas o gráfico de "Produtos com Estoque Baixo"
- [ ] Valor padrão é 10

### 3. ✅ Tabela de Produtos

#### Dados Corretos
- [ ] Coluna "Código": mostra código do produto em fonte monospace
- [ ] Coluna "Nome": mostra nome do produto (truncado se muito longo)
- [ ] Coluna "Unidade": mostra unidade corretamente
- [ ] Coluna "Estoque": mostra número formatado em locale português (ex: "1.234")
- [ ] Coluna "Mínimo": mostra número mínimo formatado
- [ ] Coluna "Categoria": mostra como badge azul (badge-info)
- [ ] Coluna "Status": mostra uma das opções abaixo

#### Badges de Status
- [ ] 🟢 **OK** (verde/badge-success): estoque > mínimo
- [ ] 🟡 **Crítico** (amarelo/badge-warning): 0 < estoque ≤ mínimo
- [ ] 🔴 **Sem estoque** (vermelho/badge-danger): estoque = 0

#### Linhas com Estoque Baixo
- [ ] Linhas com estoque ≤ mínimo têm fundo amarelo/ouro
- [ ] Fundo fica mais amarelo ao passar mouse
- [ ] Transição suave entre cores

#### Truncamento de Texto
- [ ] Nomes muito longos aparecem truncados com "..."
- [ ] Ao passar mouse sobre nome truncado, aparece nome completo (title tooltip)
- [ ] Código aparece em fonte monospace (aparência correta)

### 4. ✅ Formatação de Números

- [ ] Números têm separador de milhares: "10.000" (não "10000")
- [ ] Números usam locale português: vírgula para decimais se aplicável
- [ ] Exemplo: "1.234,56" (não "1234.56")
- [ ] Valores zero aparecem como "0"

### 5. ✅ Botões de Ação

#### Aplicar
- [ ] Clique aplica todos os filtros
- [ ] Gráficos são atualizados com novos dados
- [ ] Tabela é reordenada de acordo com filtros

#### Limpar
- [ ] Clique reseta TODOS os filtros
- [ ] Todos os campos voltam ao estado padrão
- [ ] Tabela mostra todos os produtos novamente
- [ ] Gráficos voltam aos dados originais

#### Exportar CSV
- [ ] Clique baixa arquivo CSV
- [ ] Arquivo tem nome com data/hora (ex: dashboard_2024-01-15.csv)
- [ ] Conteúdo do CSV contém:
  - Header: `Código;Nome;Unidade;Estoque;Mínimo;Categoria;Ativo`
  - Linhas com dados dos produtos filtrados
- [ ] Valores estão separados por ponto-e-vírgula
- [ ] Números mantêm formato português

### 6. ✅ Estado Vazio

- [ ] Quando nenhum produto corresponde aos filtros, mensagem aparece:
  - Ícone de inbox (fa-inbox)
  - Texto: "Nenhum produto encontrado com os filtros aplicados"
- [ ] Tabela desaparece quando lista vazia

### 7. ✅ Responsividade

#### Desktop (>1200px)
- [ ] Todos os elementos aparecem em uma linha
- [ ] Espaçamento adequado entre filtros

#### Tablet (768px - 1200px)
- [ ] Filtros podem quebrar para segunda linha se necessário
- [ ] Tabela permanece legível com scroll horizontal se necessário

#### Mobile (<768px)
- [ ] Filtros reflow verticalmente (flex-wrap)
- [ ] Botões de ação aparecem abaixo dos filtros
- [ ] Tabela scrollable horizontalmente
- [ ] Nenhum overflow de conteúdo

### 8. ✅ Integração com Gráficos

- [ ] Quando filtros são aplicados, os 4 gráficos são atualizados:
  1. **Estoque de Produtos** (barra/horizontal)
  2. **Movimentações** (linha)
  3. **Distribuição por Categoria** (pizza)
  4. **Produtos com Estoque Baixo** (barra) - respeita Top N

- [ ] Labels longos nos gráficos aparecem truncados
- [ ] Tooltip mostra nome completo ao passar mouse

### 9. ✅ Validação de Dados

- [ ] Produtos com categoria vazia mostram "—" (travessão)
- [ ] Produtos sem unidade mostram valor correto
- [ ] Produtos com estoque 0 aparecem com badge vermelho "Sem estoque"
- [ ] Valores muito grandes formatam corretamente (ex: "100.000.000")

---

## 🐛 Relatório de Bugs

Se encontrar algum problema, crie um relatório com:

1. **Descrição do Bug**
2. **Passos para Reproduzir**
3. **Resultado Esperado**
4. **Resultado Obtido**
5. **Screenshot** (se possível)

### Exemplo:
```
## Bug: Labels longos nos gráficos não truncam

### Passos para Reproduzir:
1. Adicionar um produto com nome de 50+ caracteres
2. Ir ao Dashboard
3. Verificar gráfico "Estoque de Produtos"

### Esperado:
Label truncado a 25 caracteres com "..." 
Nome completo aparece no tooltip

### Obtido:
Label extrapola o gráfico, quebra o layout
```

---

## 📊 Dados de Teste

### Criar Produtos de Teste

Se precisar de dados para testar:

1. Vá para a aba **Produtos**
2. Clique em **Novo Produto**
3. Adicione produtos com:
   - **Nomes longos** (50+ caracteres) para testar truncamento
   - **Quantidades variadas** (0, 10, 100, 1000+) para testar formatação
   - **Categorias diferentes** para testar filtros
   - **Unidades diferentes** para testar seletor de unidade

Exemplo de produtos úteis:
```
1. Código: P001 | Nome: Parafuso Galvanizado M8x50mm | Unidade: Un | Estoque: 5 | Mínimo: 20 | Categoria: Ferragens
2. Código: P002 | Nome: Tinta Acrílica Premium Branco | Unidade: L | Estoque: 0 | Mínimo: 5 | Categoria: Tintas
3. Código: P003 | Nome: Cimento Portland CPV 32 | Unidade: Kg | Estoque: 500 | Mínimo: 200 | Categoria: Materiais
```

---

## 💡 Dicas para Testes

1. **Use DevTools (F12)**:
   - Console: verifique se há erros
   - Network: confira se arquivos carregam corretamente
   - Storage → LocalStorage: veja dados persistidos

2. **Teste com dados extremos**:
   - Nomes muito longos (100+ caracteres)
   - Números muito grandes (999.999.999)
   - Muitos produtos (1000+) para testar performance

3. **Teste navegadores diferentes**:
   - Chrome/Edge (Chromium)
   - Firefox
   - Safari (se disponível)

4. **Teste em modo offline**:
   - Dados devem permanecer no localStorage
   - Todos os gráficos devem continuar funcionando

---

## ✅ Assinale Após Completar

Quando todos os testes passarem, marque esta caixa:
- [ ] **Todos os testes do Dashboard passaram com sucesso** ✅

---

**Data de Criação**: 2024  
**Versão**: 1.0  
**Responsável**: Development Team
