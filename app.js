import { createApp, ref, computed, reactive, watch, onMounted } from 'vue';

// ===== UTILITIES =====
const generateId = () => Math.random().toString(36).substr(2, 9);

const formatDate = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleDateString('pt-BR');
};

const formatDateTime = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleString('pt-BR');
};

const createDateTime = (date, time) => {
    if (!date) return new Date().toISOString();
    if (!time) time = '00:00';
    return new Date(`${date}T${time}`).toISOString();
};

// ===== STORAGE =====
const storage = {
    get(key, defaultValue = []) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : defaultValue;
        } catch {
            return defaultValue;
        }
    },
    
    set(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    },
    
    remove(key) {
        localStorage.removeItem(key);
    }
};

// ===== AUDIT SYSTEM =====
const createAuditLog = (action, type, description, data = {}) => {
    return {
        id: generateId(),
        timestamp: new Date().toISOString(),
        userId: currentUser.value?.id,
        action,
        type,
        description,
        data: {
            before: data.before ? JSON.parse(JSON.stringify(data.before)) : null,
            after: data.after ? JSON.parse(JSON.stringify(data.after)) : null,
            ...data
        }
    };
};

const addAuditLog = (action, type, description, data) => {
    const log = createAuditLog(action, type, description, data);
    auditLogs.value.unshift(log);
    storage.set('auditLogs', auditLogs.value);
};

// ===== REACTIVE STATE =====
const isAuthenticated = ref(false);
const currentUser = ref(null);
const sidebarCollapsed = ref(false);
const isMobileSidebarOpen = ref(false);
const activeView = ref('dashboard');
const userMenuOpen = ref(false);

// Data
const products = ref([]);
const entries = ref([]);
const exits = ref([]);
const people = ref([]);
const users = ref([]);
const auditLogs = ref([]);

// UI State
const notification = reactive({
    show: false,
    type: 'info',
    message: ''
});

const modal = reactive({
    show: false,
    type: null,
    mode: 'create'
});

const confirmDialog = reactive({
    show: false,
    message: '',
    action: null
});

// Search terms
const searchTerms = reactive({
    products: '',
    entries: '',
    exits: '',
    people: ''
});

// Forms
const loginForm = reactive({
    username: '',
    password: ''
});

const forms = reactive({
    product: {
        id: null,
        code: '',
        name: '',
        description: '',
        unit: 'UN',
        stock: 0,
        minStock: 5,
        location: '',
        category: '',
        active: true
    },
    entry: {
        id: null,
        date: new Date().toISOString().split('T')[0],
        productId: '',
        quantity: 1,
        document: '',
        responsibleId: '',
        notes: '',
        expirationDate: null
    },
    exit: {
        id: null,
        date: new Date().toISOString().split('T')[0],
        number: '',
        requesterId: '',
        responsibleId: '',
        status: 'pending',
        items: [],
        notes: '',
        completedAt: null,
        attachment: null,
        signatureType: 'printed' /* 'printed' or 'electronic' */,
        signed: false
    },
    person: {
        id: null,
        name: '',
        matricula: '',
        email: '',
        phone: '',
        position: '',
        sector: '',
        department: ''
    },
    user: {
        id: null,
        username: '',
        password: '',
        personId: '',
        role: 'user',
        lastLogin: null
    }
});

// Units and categories used across the system
const UNITS = [
    { code: 'UN', label: 'Unidade' },
    { code: 'KG', label: 'Quilograma' },
    { code: 'G', label: 'Grama' },
    { code: 'L', label: 'Litro' },
    { code: 'ML', label: 'Mililitro' },
    { code: 'M', label: 'Metro' },
    { code: 'CM', label: 'Centímetro' },
    { code: 'CX', label: 'Caixa' },
    { code: 'PC', label: 'Peça' },
    { code: 'FD', label: 'Fardo' }
];

// Product history modal state
const productHistoryModal = reactive({
    show: false,
    product: null,
    history: []
});

const proofModal = reactive({
    show: false,
    exit: null
});

// Chart instances holders for Chart.js
let chartStockInstance = null;
let chartMovementsInstance = null;
let chartCategoryInstance = null;
let chartLowStockInstance = null;

// Compute history for a product (entries + exits)
const computeProductHistory = (productId, dateFrom = '', dateTo = '') => {
    const result = [];

    entries.value.forEach(entry => {
        if (entry.productId !== productId) return;
        if (dateFrom && entry.date < dateFrom) return;
        if (dateTo && entry.date > dateTo) return;
        result.push({
            type: 'Entrada',
            date: entry.date,
            quantity: entry.quantity,
            unit: getProductUnit(productId),
            reference: entry.document || '',
            user: getPersonName(entry.responsibleId)
        });
    });

    exits.value.forEach(exit => {
        exit.items.forEach(item => {
            if (item.productId !== productId) return;
            if (dateFrom && exit.date < dateFrom) return;
            if (dateTo && exit.date > dateTo) return;
            result.push({
                type: 'Saída',
                date: exit.completedAt || exit.date,
                quantity: item.quantity,
                unit: getProductUnit(productId),
                reference: `REQ #${exit.number || exit.id.substring(0,8)}`,
                user: getPersonName(exit.requesterId)
            });
        });
    });

    return result.sort((a, b) => new Date(b.date) - new Date(a.date));
};

const viewProductHistory = (product) => {
    productHistoryModal.product = product;
    productHistoryModal.history = computeProductHistory(product.id);
    productHistoryModal.show = true;
};

const closeProductHistory = () => {
    productHistoryModal.show = false;
    productHistoryModal.product = null;
    productHistoryModal.history = [];
};

const viewProof = (exit) => {
    if (exit.attachment) {
        viewAttachment(exit);
    } else if (exit.signed) {
        proofModal.exit = exit;
        proofModal.show = true;
    }
};

const closeProofModal = () => {
    proofModal.show = false;
    proofModal.exit = null;
};

const printProductHistory = (productId) => {
    const product = products.value.find(p => p.id === productId);
    const history = computeProductHistory(productId);
    const rows = history.map(h => `
        <tr>
            <td>${formatDate(h.date)}</td>
            <td>${h.type}</td>
            <td>${h.quantity}</td>
            <td>${h.unit}</td>
            <td>${h.reference}</td>
            <td>${h.user}</td>
        </tr>
    `).join('');

    const html = `
        <html>
            <head>
                <title>Histórico - ${product.name}</title>
                <style>body{font-family:Arial;margin:20px;}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ddd;padding:8px}</style>
            </head>
            <body>
                <h1>Histórico do Produto: ${product.name}</h1>
                <table>
                    <thead>
                        <tr><th>Data</th><th>Tipo</th><th>Quantidade</th><th>Unidade</th><th>Referência</th><th>Usuário</th></tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
                <script>window.print()</script>
            </body>
        </html>
    `;

    const w = window.open('', '_blank');
    w.document.write(html);
    w.document.close();
};

// Exit tabs and item management
const exitTab = ref('open');
const showAddItemForm = ref(false);
const newExitItem = reactive({
    productId: '',
    quantity: 1
});

// Filters specific for exits (advanced filters required)
const exitsFilters = reactive({
    sector: '',
    department: '',
    productId: '',
    dateFrom: '',
    dateTo: '',
    requesterId: '',
    status: ''
});

// Audit filters
const auditFilters = reactive({
    search: '',
    action: '',
    type: '',
    date: '',
    dateFrom: '',
    dateTo: ''
});

// Report filters
const reportFilters = reactive({
    type: 'stock',
    dateFrom: '',
    dateTo: '',
    productId: '',
    personId: '',
    status: ''
});

// Enhanced audit state
const auditDetailModal = reactive({
    show: false,
    log: null
});

const changesModal = reactive({
    show: false,
    changes: []
});

const currentAuditPage = ref(1);
const auditPerPage = 20;

// ===== COMPUTED PROPERTIES =====

// Authentication
const hasPermission = (permission) => {
    if (!currentUser.value) return false;
    
    const permissions = {
        master: ['view_products', 'create_products', 'edit_products', 'delete_products',
                'view_entries', 'create_entries', 'edit_entries', 'delete_entries',
                'view_exits', 'create_exits', 'edit_exits', 'delete_exits', 'complete_exits',
                'view_people', 'create_people', 'edit_people', 'delete_people',
                'view_users', 'create_users', 'edit_users', 'delete_users', 'manage_users',
                'view_audit', 'sign_requests'],
        admin: ['view_products', 'create_products', 'edit_products', 'delete_products',
               'view_entries', 'create_entries', 'edit_entries', 'delete_entries',
               'view_exits', 'create_exits', 'edit_exits', 'delete_exits', 'complete_exits',
               'view_people', 'create_people', 'edit_people', 'delete_people', 'sign_requests'],
        user: ['view_products', 'view_entries', 'view_exits', 'sign_requests']
    };
    
    return permissions[currentUser.value.role]?.includes(permission) || false;
};

const currentUserName = computed(() => {
    if (currentUser.value && currentUser.value.personId) {
        return getPersonName(currentUser.value.personId);
    }
    return '';
});

// Data filtering
const filteredProducts = computed(() => {
    if (!searchTerms.products) return products.value;
    const term = searchTerms.products.toLowerCase();
    return products.value.filter(p =>
        p.name.toLowerCase().includes(term) ||
        p.code.toLowerCase().includes(term) ||
        (p.location && p.location.toLowerCase().includes(term))
    );
});

const filteredEntries = computed(() => {
    if (!searchTerms.entries) return entries.value;
    const term = searchTerms.entries.toLowerCase();
    return entries.value.filter(e => {
        const product = getProductName(e.productId).toLowerCase();
        const person = getPersonName(e.responsibleId).toLowerCase();
        return product.includes(term) ||
               person.includes(term) ||
               (e.document && e.document.toLowerCase().includes(term));
    });
});

const pendingExits = computed(() => 
    exits.value.filter(e => e.status === 'pending')
);

const completedExits = computed(() => 
    exits.value.filter(e => e.status === 'completed')
);

const filteredPendingExits = computed(() => {
    if (!searchTerms.exits) return pendingExits.value;
    const term = searchTerms.exits.toLowerCase();
    return pendingExits.value.filter(e => {
        const requester = getPersonName(e.requesterId).toLowerCase();
        const responsible = getPersonName(e.responsibleId).toLowerCase();
        return requester.includes(term) ||
               responsible.includes(term) ||
               (e.number && e.number.toLowerCase().includes(term));
    });
});

const filteredCompletedExits = computed(() => {
    if (!searchTerms.exits) return completedExits.value;
    const term = searchTerms.exits.toLowerCase();
    return completedExits.value.filter(e => {
        const requester = getPersonName(e.requesterId).toLowerCase();
        const responsible = getPersonName(e.responsibleId).toLowerCase();
        return requester.includes(term) ||
               responsible.includes(term) ||
               (e.number && e.number.toLowerCase().includes(term));
    });
});

// Computeds for the new tabs and advanced filters
const filteredOpenExits = computed(() => {
    let list = exits.value.filter(e => e.status === 'pending');

    // Apply advanced filters
    if (exitsFilters.productId) {
        list = list.filter(e => e.items.some(i => i.productId === exitsFilters.productId));
    }
    if (exitsFilters.sector) {
        list = list.filter(e => {
            const person = people.value.find(p => p.id === e.requesterId);
            return person && person.sector === exitsFilters.sector;
        });
    }
    if (exitsFilters.department) {
        list = list.filter(e => {
            const person = people.value.find(p => p.id === e.requesterId);
            return person && person.department === exitsFilters.department;
        });
    }
    if (exitsFilters.requesterId) {
        list = list.filter(e => e.requesterId === exitsFilters.requesterId);
    }
    if (exitsFilters.dateFrom) {
        list = list.filter(e => e.date >= exitsFilters.dateFrom);
    }
    if (exitsFilters.dateTo) {
        list = list.filter(e => e.date <= exitsFilters.dateTo);
    }

    if (!searchTerms.exits) return list;
    const term = searchTerms.exits.toLowerCase();
    return list.filter(e => {
        const requester = getPersonName(e.requesterId).toLowerCase();
        const responsible = getPersonName(e.responsibleId).toLowerCase();
        return requester.includes(term) || responsible.includes(term) || (e.number && e.number.toLowerCase().includes(term));
    });
});

const filteredPendingSignatureExits = computed(() => {
    let list = exits.value.filter(e => e.status === 'pending' && e.signatureType === 'electronic' && !e.signed);

    if (exitsFilters.productId) list = list.filter(e => e.items.some(i => i.productId === exitsFilters.productId));
    if (exitsFilters.requesterId) list = list.filter(e => e.requesterId === exitsFilters.requesterId);

    if (!searchTerms.exits) return list;
    const term = searchTerms.exits.toLowerCase();
    return list.filter(e => getPersonName(e.requesterId).toLowerCase().includes(term) || (e.number && e.number.toLowerCase().includes(term)));
});

const filteredPendingDeliveryExits = computed(() => {
    let list = exits.value.filter(e => e.status === 'pending_delivery' || (e.status === 'pending' && e.signed));

    if (exitsFilters.productId) list = list.filter(e => e.items.some(i => i.productId === exitsFilters.productId));
    if (exitsFilters.requesterId) list = list.filter(e => e.requesterId === exitsFilters.requesterId);

    if (!searchTerms.exits) return list;
    const term = searchTerms.exits.toLowerCase();
    return list.filter(e => getPersonName(e.requesterId).toLowerCase().includes(term) || (e.number && e.number.toLowerCase().includes(term)));
});

const filteredCanceledExits = computed(() => exits.value.filter(e => e.status === 'canceled'));

const filteredAllExits = computed(() => {
    let list = [...exits.value];
    if (exitsFilters.productId) list = list.filter(e => e.items.some(i => i.productId === exitsFilters.productId));
    if (exitsFilters.requesterId) list = list.filter(e => e.requesterId === exitsFilters.requesterId);
    if (exitsFilters.dateFrom) list = list.filter(e => e.date >= exitsFilters.dateFrom);
    if (exitsFilters.dateTo) list = list.filter(e => e.date <= exitsFilters.dateTo);
    return list;
});


const filteredPeople = computed(() => {
    if (!searchTerms.people) return people.value;
    const term = searchTerms.people.toLowerCase();
    return people.value.filter(p =>
        p.name.toLowerCase().includes(term) ||
        (p.email && p.email.toLowerCase().includes(term)) ||
        (p.position && p.position.toLowerCase().includes(term)) ||
        (p.department && p.department.toLowerCase().includes(term))
    );
});

// Expiration
const expirationFilterDays = ref(30);
const expiringEntries = computed(() => {
    const now = new Date();
    // Reset time to start of the day for accurate date comparison
    now.setHours(0, 0, 0, 0);

    const threshold = new Date(now.getTime());
    threshold.setDate(threshold.getDate() + parseInt(expirationFilterDays.value));

    return entries.value
        .filter(entry => {
            if (!entry.expirationDate) return false;
            const expiration = new Date(entry.expirationDate);
            // also reset time
            expiration.setHours(0, 0, 0, 0);
            return expiration >= now && expiration <= threshold;
        })
        .sort((a, b) => new Date(a.expirationDate) - new Date(b.expirationDate));
});

// Dashboard data
const lowStockProducts = computed(() =>
    products.value.filter(p => p.stock <= p.minStock)
);

const criticalStockProducts = computed(() =>
    products.value.filter(p => p.stock < p.minStock && p.stock > 0)
);

const zeroStockProducts = computed(() =>
    products.value.filter(p => (!p.stock || p.stock <= 0))
);

// Dashboard filters
const dashboardFilters = reactive({
    productId: '',
    dateFrom: '',
    dateTo: '',
    search: '',
    unit: '',
    category: '',
    minStockThreshold: ''
});

// Top N for low-stock chart
const dashboardTopN = ref(10);

// Categories available for dashboard filter
const dashboardCategories = computed(() => {
    const set = new Set();
    products.value.forEach(p => { if (p.category) set.add(p.category); });
    return Array.from(set).sort();
});

// Products filtered for dashboard table
const filteredDashboardProducts = computed(() => {
    let list = products.value.slice();
    if (dashboardFilters.productId) list = list.filter(p => p.id === dashboardFilters.productId);
    if (dashboardFilters.search) {
        const t = dashboardFilters.search.toLowerCase();
        list = list.filter(p => (p.name||'').toLowerCase().includes(t) || (p.code||'').toLowerCase().includes(t));
    }
    if (dashboardFilters.unit) list = list.filter(p => p.unit === dashboardFilters.unit);
    if (dashboardFilters.category) list = list.filter(p => p.category === dashboardFilters.category);
    if (dashboardFilters.minStockThreshold) {
        const thr = Number(dashboardFilters.minStockThreshold) || 0;
        list = list.filter(p => p.stock <= (p.minStock || 0) + thr);
    }
    return list;
});

const recentMovements = computed(() => {
    const movements = [];
    
    // Add recent entries
    entries.value.slice(-10).forEach(entry => {
        movements.push({
            id: `entry-${entry.id}`,
            type: 'entry',
            productName: getProductName(entry.productId),
            quantity: entry.quantity,
            unit: getProductUnit(entry.productId),
            date: entry.date
        });
    });
    
    // Add recent completed exits
    completedExits.value.slice(-10).forEach(exit => {
        exit.items.forEach(item => {
            movements.push({
                id: `exit-${exit.id}-${item.productId}`,
                type: 'exit',
                productName: getProductName(item.productId),
                quantity: item.quantity,
                unit: getProductUnit(item.productId),
                date: exit.completedAt || exit.date
            });
        });
    });
    
    return movements
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 10);
});

// Products with stock for exit items
const productsWithStock = computed(() =>
    products.value.filter(p => p.stock > 0)
);

// Available people (not assigned to users)
const availablePeople = computed(() => {
    const assignedPeople = users.value
        .filter(u => u.id !== forms.user.id)
        .map(u => u.personId);
    return people.value.filter(p => !assignedPeople.includes(p.id));
});

// Audit logs filtering
const filteredAuditLogs = computed(() => {
    let logs = auditLogs.value;
    
    if (auditFilters.search) {
        const term = auditFilters.search.toLowerCase();
        logs = logs.filter(log =>
            log.description.toLowerCase().includes(term) ||
            getUserName(log.userId).toLowerCase().includes(term)
        );
    }
    
    if (auditFilters.action) {
        logs = logs.filter(log => log.action === auditFilters.action);
    }
    
    if (auditFilters.type) {
        logs = logs.filter(log => log.type === auditFilters.type);
    }
    
    if (auditFilters.date) {
        const filterDate = new Date(auditFilters.date).toDateString();
        logs = logs.filter(log => 
            new Date(log.timestamp).toDateString() === filterDate
        );
    }
    
    if (auditFilters.dateFrom) {
        const filterDateFrom = new Date(auditFilters.dateFrom).toDateString();
        logs = logs.filter(log => 
            new Date(log.timestamp).toDateString() >= filterDateFrom
        );
    }
    
    if (auditFilters.dateTo) {
        const filterDateTo = new Date(auditFilters.dateTo).toDateString();
        logs = logs.filter(log => 
            new Date(log.timestamp).toDateString() <= filterDateTo
        );
    }
    
    return logs;
});

const hasActiveFilters = computed(() => {
    return auditFilters.search ||
           auditFilters.action ||
           auditFilters.type ||
           auditFilters.dateFrom ||
           auditFilters.dateTo;
});

const paginatedAuditLogs = computed(() => {
    const start = (currentAuditPage.value - 1) * auditPerPage;
    const end = start + auditPerPage;
    return filteredAuditLogs.value.slice(start, end);
});

const totalAuditPages = computed(() => {
    return Math.ceil(filteredAuditLogs.value.length / auditPerPage);
});

// Modal properties
const modalTitle = computed(() => {
    const titles = {
        product: forms.product.id ? 'Editar Produto' : 'Novo Produto',
        entry: modal.mode === 'view' ? 'Detalhes da Entrada' : 
               forms.entry.id ? 'Editar Entrada' : 'Nova Entrada',
        exit: modal.mode === 'view' ? 'Detalhes da Saída' :
              forms.exit.id ? 'Editar Saída' : 'Nova Saída',
        person: forms.person.id ? 'Editar Pessoa' : 'Nova Pessoa',
        user: forms.user.id ? 'Editar Usuário' : 'Novo Usuário'
    };
    return titles[modal.type] || '';
});

const modalIcon = computed(() => {
    const icons = {
        product: 'fas fa-box',
        entry: 'fas fa-arrow-down',
        exit: 'fas fa-arrow-up',
        person: 'fas fa-user',
        user: 'fas fa-user-cog'
    };
    return icons[modal.type] || 'fas fa-edit';
});

const notificationIcon = computed(() => {
    const icons = {
        success: 'fas fa-check-circle',
        error: 'fas fa-exclamation-triangle',
        warning: 'fas fa-exclamation-circle',
        info: 'fas fa-info-circle'
    };
    return icons[notification.type] || 'fas fa-info-circle';
});

// ===== HELPER FUNCTIONS =====
const getProductName = (id) => {
    const product = products.value.find(p => p.id === id);
    return product ? product.name : 'Produto não encontrado';
};

const getProductUnit = (id) => {
    const product = products.value.find(p => p.id === id);
    return product ? product.unit : '';
};

const getProductStock = (id) => {
    const product = products.value.find(p => p.id === id);
    return product ? product.stock : 0;
};

const getPersonName = (id) => {
    const person = people.value.find(p => p.id === id);
    return person ? person.name : 'Pessoa não encontrada';
};

const getUserName = (id) => {
    const user = users.value.find(u => u.id === id);
    if (!user) return 'Usuário não encontrado';
    return getPersonName(user.personId);
};

const getRoleName = (role) => {
    const roles = {
        master: 'Master',
        admin: 'Administrador',
        user: 'Usuário'
    };
    return roles[role] || role;
};

const getActionName = (action) => {
    const actions = {
        create: 'Criação',
        update: 'Edição',
        delete: 'Exclusão',
        complete: 'Finalização',
        login: 'Login',
        logout: 'Logout'
    };
    return actions[action] || action;
};

const getTypeName = (type) => {
    const types = {
        product: 'Produto',
        entry: 'Entrada',
        exit: 'Saída',
        person: 'Pessoa',
        user: 'Usuário',
        system: 'Sistema'
    };
    return types[type] || type;
};

const getActionIcon = (action) => {
    const icons = {
        create: 'fas fa-plus',
        update: 'fas fa-edit',
        delete: 'fas fa-trash',
        complete: 'fas fa-check',
        login: 'fas fa-sign-in-alt',
        logout: 'fas fa-sign-out-alt'
    };
    return icons[action] || 'fas fa-info';
};

const getTypeIcon = (type) => {
    const icons = {
        product: 'fas fa-box',
        entry: 'fas fa-arrow-down',
        exit: 'fas fa-arrow-up',
        person: 'fas fa-user',
        user: 'fas fa-user-cog',
        system: 'fas fa-cog'
    };
    return icons[type] || 'fas fa-file';
};

const formatAuditTime = (timestamp) => {
    const now = new Date();
    const date = new Date(timestamp);
    const diffMs = now - date;
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffHours < 1) {
        const minutes = Math.floor(diffMs / (1000 * 60));
        return `há ${minutes} minuto${minutes !== 1 ? 's' : ''}`;
    } else if (diffHours < 24) {
        const hours = Math.floor(diffHours);
        return `há ${hours} hora${hours !== 1 ? 's' : ''}`;
    } else if (diffDays < 7) {
        const days = Math.floor(diffDays);
        return `há ${days} dia${days !== 1 ? 's' : ''}`;
    } else {
        return formatDateTime(timestamp);
    }
};

// ===== NOTIFICATION SYSTEM =====
const notificationDuration = 3500;

const showNotification = (message, type = 'info', duration = notificationDuration) => {
    notification.show = true;
    notification.message = message;
    notification.type = type;
    
    setTimeout(() => {
        notification.show = false;
    }, duration);
};

const hideNotification = () => {
    notification.show = false;
};

// ===== AUTHENTICATION =====
const login = () => {
    const user = users.value.find(u => 
        u.username === loginForm.username && 
        u.password === loginForm.password
    );
    
    if (user) {
        currentUser.value = user;
        isAuthenticated.value = true;
        
        // Update last login
        user.lastLogin = new Date().toISOString();
        storage.set('users', users.value);
        storage.set('currentUser', user);
        
        addAuditLog('login', 'system', `Usuário ${user.username} fez login`);
        showNotification('Login realizado com sucesso!', 'success');
        
        // Reset form
        loginForm.username = '';
        loginForm.password = '';
    } else {
        showNotification('Usuário ou senha incorretos', 'error');
    }
};

const logout = () => {
    if (currentUser.value) {
        addAuditLog('logout', 'system', `Usuário ${currentUser.value.username} fez logout`);
    }
    
    currentUser.value = null;
    isAuthenticated.value = false;
    activeView.value = 'dashboard';
    storage.remove('currentUser');
    
    showNotification('Logout realizado com sucesso!', 'success');
};

// ===== NAVIGATION =====
const setActiveView = (view) => {
    activeView.value = view;
    closeMobileSidebar();
    // Update charts when entering dashboard or reports views
    if (view === 'dashboard' || view === 'reports') {
        setTimeout(() => updateCharts(), 50);
    }
};

const toggleSidebar = () => {
    console.log('toggleSidebar called');
    console.log('window.innerWidth:', window.innerWidth);
    console.log('isMobileSidebarOpen.value (before):', isMobileSidebarOpen.value);
    console.log('sidebarCollapsed.value (before):', sidebarCollapsed.value);

    if (window.innerWidth <= 768) {
        isMobileSidebarOpen.value = !isMobileSidebarOpen.value;
        console.log('isMobileSidebarOpen.value (after mobile):', isMobileSidebarOpen.value);
    } else {
        sidebarCollapsed.value = !sidebarCollapsed.value;
        console.log('sidebarCollapsed.value (after desktop):', sidebarCollapsed.value);
    }
};

const toggleUserMenu = () => {
    userMenuOpen.value = !userMenuOpen.value;
};

const closeMobileSidebar = () => {
    console.log('closeMobileSidebar called');
    console.log('window.innerWidth:', window.innerWidth);
    console.log('isMobileSidebarOpen.value (before):', isMobileSidebarOpen.value);
    if (window.innerWidth <= 768) {
        isMobileSidebarOpen.value = false;
        console.log('isMobileSidebarOpen.value (after):', isMobileSidebarOpen.value);
    }
};

// ===== MODAL MANAGEMENT =====
const openModal = (type, mode = 'create', data = null) => {
    modal.show = true;
    modal.type = type;
    modal.mode = mode;
    
    // Reset form
    resetForm(type);
    
    // Load data if editing/viewing
    if (data && (mode === 'edit' || mode === 'view')) {
        Object.assign(forms[type], { ...data });
    }
    
    // Set default values for new entries/exits
    if (type === 'entry' && mode === 'create') {
        forms.entry.responsibleId = currentUser.value?.personId || '';
        forms.entry.date = new Date().toISOString().split('T')[0];
    }
    
    if (type === 'exit' && mode === 'create') {
        forms.exit.responsibleId = currentUser.value?.personId || '';
        forms.exit.date = new Date().toISOString().split('T')[0];
    }
};

const closeModal = () => {
    modal.show = false;
    modal.type = null;
    modal.mode = 'create';
    showAddItemForm.value = false;
    resetNewExitItem();
};

const resetForm = (type) => {
    const defaults = {
        product: {
            id: null,
            code: '',
            name: '',
            description: '',
            unit: 'UN',
            stock: 0,
            minStock: 5,
            location: '',
            category: '',
            active: true
        },
        entry: {
            id: null,
            date: new Date().toISOString().split('T')[0],
            productId: '',
            quantity: 1,
            document: '',
            responsibleId: '',
            notes: '',
            expirationDate: null
        },
        exit: {
            id: null,
            date: new Date().toISOString().split('T')[0],
            number: '',
            requesterId: '',
            responsibleId: '',
            status: 'pending',
            items: [],
            notes: '',
            completedAt: null,
            attachment: null
        },
        person: {
            id: null,
            name: '',
            matricula: '',
            email: '',
            phone: '',
            position: '',
            sector: '',
            department: ''
        },
        user: {
            id: null,
            username: '',
            password: '',
            personId: '',
            role: 'user',
            lastLogin: null
        }
    };
    
    Object.assign(forms[type], defaults[type]);
};

// ===== CRUD OPERATIONS =====

// Products
const saveProduct = () => {
    const isEdit = !!forms.product.id;
    
    if (isEdit) {
        const index = products.value.findIndex(p => p.id === forms.product.id);
        if (index !== -1) {
            const oldProduct = { ...products.value[index] };
            products.value[index] = { ...forms.product };
            
            addAuditLog('update', 'product', 
                `Produto ${forms.product.name} foi atualizado`, {
                    before: oldProduct,
                    after: forms.product
                });
        }
    } else {
        const newProduct = {
            ...forms.product,
            id: generateId()
        };
        products.value.push(newProduct);
        
        addAuditLog('create', 'product', 
            `Produto ${newProduct.name} foi criado`, {
                after: newProduct
            });
    }
    
    storage.set('products', products.value);
    showNotification(
        `Produto ${isEdit ? 'atualizado' : 'criado'} com sucesso!`, 
        'success'
    );
    closeModal();
    updateCharts();
};

const editProduct = (product) => {
    openModal('product', 'edit', product);
};

const deleteProduct = (product) => {
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja excluir o produto "${product.name}"?`;
    confirmDialog.action = () => {
        const index = products.value.findIndex(p => p.id === product.id);
        if (index !== -1) {
            products.value.splice(index, 1);
            storage.set('products', products.value);
            
            addAuditLog('delete', 'product', 
                `Produto ${product.name} foi excluído`);
            
            showNotification('Produto excluído com sucesso!', 'success');
        }
        confirmDialog.show = false;
    };
};

// Entries
const saveEntry = () => {
    const isEdit = !!forms.entry.id;
    const product = products.value.find(p => p.id === forms.entry.productId);
    
    if (!product) {
        showNotification('Produto não encontrado', 'error');
        return;
    }
    
    forms.entry.responsibleId = currentUser.value.personId;
    
    const datetime = new Date().toISOString();
    
    if (isEdit) {
        const index = entries.value.findIndex(e => e.id === forms.entry.id);
        if (index !== -1) {
            const oldEntry = { ...entries.value[index] };
            const oldProduct = products.value.find(p => p.id === oldEntry.productId);
            
            product.stock -= oldEntry.quantity;
            product.stock += forms.entry.quantity;
            
            const updatedEntry = { 
                ...forms.entry, 
                datetime,
                updatedAt: new Date().toISOString()
            };
            entries.value[index] = updatedEntry;
            
            addAuditLog('update', 'entry', 
                `Entrada de ${forms.entry.quantity} ${product.unit} de ${product.name} foi atualizada`, {
                    before: oldEntry,
                    after: updatedEntry
                });
        }
    } else {
        const newEntry = {
            ...forms.entry,
            id: generateId(),
            datetime,
            createdAt: new Date().toISOString()
        };
        entries.value.push(newEntry);
        
        product.stock += forms.entry.quantity;
        
        addAuditLog('create', 'entry', 
            `Entrada de ${newEntry.quantity} ${product.unit} de ${product.name} foi registrada`, {
                after: newEntry
            });
    }
    
    storage.set('entries', entries.value);
    storage.set('products', products.value);
    
    showNotification(
        `Entrada ${isEdit ? 'atualizada' : 'registrada'} com sucesso!`, 
        'success'
    );
    closeModal();
    updateCharts();
};

const editEntry = (entry) => {
    openModal('entry', 'edit', entry);
};

const viewEntry = (entry) => {
    openModal('entry', 'view', entry);
};

const deleteEntry = (entry) => {
    const product = products.value.find(p => p.id === entry.productId);
    const productName = product ? product.name : 'Produto desconhecido';
    
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja excluir esta entrada de ${productName}?`;
    confirmDialog.action = () => {
        const index = entries.value.findIndex(e => e.id === entry.id);
        if (index !== -1) {
            product.stock -= entry.quantity;
            
            entries.value.splice(index, 1);
            storage.set('entries', entries.value);
            storage.set('products', products.value);
            
            addAuditLog('delete', 'entry', 
                `Entrada de ${entry.quantity} ${product?.unit || ''} de ${productName} foi excluída`, {
                    before: entry
                });
            
            showNotification('Entrada excluída com sucesso!', 'success');
            updateCharts();
        }
        confirmDialog.show = false;
    };
};

// Exits
const saveExit = () => {
    const isEdit = !!forms.exit.id;

    if (forms.exit.items.length === 0) {
        showNotification('Adicione pelo menos um item à saída', 'warning');
        return;
    }

    forms.exit.responsibleId = currentUser.value.personId;

    const datetime = new Date().toISOString();

    // Validate stocks if still pending
    if (forms.exit.status === 'pending') {
        for (const item of forms.exit.items) {
            const product = products.value.find(p => p.id === item.productId);
            if (!product || product.stock < item.quantity) {
                showNotification(
                    `Estoque insuficiente para o produto ${getProductName(item.productId)}`,
                    'error');
                return;
            }
        }
    }

    if (isEdit) {
        const index = exits.value.findIndex(e => e.id === forms.exit.id);
        if (index !== -1) {
            // CAPTURE COMPLETE ORIGINAL STATE BEFORE ANY MODIFICATIONS
            const originalExit = exits.value[index];
            
            // Create deep snapshot of original state with complete product details
            const beforeSnapshot = {
                id: originalExit.id,
                number: originalExit.number,
                date: originalExit.date,
                status: originalExit.status,
                notes: originalExit.notes,
                requesterId: originalExit.requesterId,
                responsibleId: originalExit.responsibleId,
                createdAt: originalExit.createdAt,
                completedAt: originalExit.completedAt,
                attachment: originalExit.attachment ? { ...originalExit.attachment } : null,
                // Capture original items with their product details at time of capture
                items: originalExit.items.map(item => {
                    const productDetails = products.value.find(p => p.id === item.productId);
                    return {
                        productId: item.productId,
                        quantity: item.quantity,
                        productDetails: productDetails ? {
                            id: productDetails.id,
                            name: productDetails.name,
                            code: productDetails.code,
                            unit: productDetails.unit
                        } : null
                    };
                }),
                // Add requester and responsible details
                requesterDetails: people.value.find(p => p.id === originalExit.requesterId) || null,
                responsibleDetails: people.value.find(p => p.id === originalExit.responsibleId) || null
            };

            // Create the updated exit with form data
            const updatedExit = {
                ...originalExit,
                ...forms.exit,
                id: originalExit.id,
                number: originalExit.number,
                createdAt: originalExit.createdAt,
                datetime,
                updatedAt: new Date().toISOString(),
                signatureType: forms.exit.signatureType || originalExit.signatureType,
                signed: (typeof forms.exit.signed !== 'undefined') ? forms.exit.signed : originalExit.signed
            };

            // Create after snapshot with current product details
            const afterSnapshot = {
                id: updatedExit.id,
                number: updatedExit.number,
                date: updatedExit.date,
                status: updatedExit.status,
                notes: updatedExit.notes,
                requesterId: updatedExit.requesterId,
                responsibleId: updatedExit.responsibleId,
                createdAt: updatedExit.createdAt,
                completedAt: updatedExit.completedAt,
                attachment: updatedExit.attachment ? { ...updatedExit.attachment } : null,
                // Capture new items with their product details
                items: updatedExit.items.map(item => {
                    const productDetails = products.value.find(p => p.id === item.productId);
                    return {
                        productId: item.productId,
                        quantity: item.quantity,
                        productDetails: productDetails ? {
                            id: productDetails.id,
                            name: productDetails.name,
                            code: productDetails.code,
                            unit: productDetails.unit
                        } : null
                    };
                }),
                // Add requester and responsible details
                requesterDetails: people.value.find(p => p.id === updatedExit.requesterId) || null,
                responsibleDetails: people.value.find(p => p.id === updatedExit.responsibleId) || null
            };
            
            // Update the database record
            exits.value[index] = updatedExit;

            // Adjust product stocks if status changed or quantities changed
            try {
                const beforeMap = {};
                const afterMap = {};

                // Sum quantities per product in before snapshot only if it was completed
                if (originalExit.status === 'completed') {
                    originalExit.items.forEach(it => {
                        beforeMap[it.productId] = (beforeMap[it.productId] || 0) + Number(it.quantity || 0);
                    });
                }

                // Sum quantities per product in after snapshot only if updatedExit is completed
                if (updatedExit.status === 'completed') {
                    updatedExit.items.forEach(it => {
                        afterMap[it.productId] = (afterMap[it.productId] || 0) + Number(it.quantity || 0);
                    });
                }

                // Apply deltas: stock decreases when afterMap > beforeMap
                const productIds = new Set([...Object.keys(beforeMap), ...Object.keys(afterMap)]);
                productIds.forEach(pid => {
                    const beforeQty = Number(beforeMap[pid] || 0);
                    const afterQty = Number(afterMap[pid] || 0);
                    const delta = afterQty - beforeQty; // positive -> more taken now, negative -> restored
                    const product = products.value.find(p => p.id === pid);
                    if (product && delta !== 0) {
                        // Since exit reduces stock, subtract delta
                        product.stock -= delta;
                    }
                });
            } catch (err) {
                console.error('Erro ao ajustar estoques durante edição de saída', err);
            }

            // Create audit log with proper before/after snapshots
            addAuditLog('update', 'exit',
                `Requisição #${updatedExit.number || updatedExit.id.substring(0, 8)} foi editada`, {
                    before: beforeSnapshot,
                    after: afterSnapshot
                });
        }
    } else {
        // NEW EXIT CREATION
        const newExit = {
            ...forms.exit,
            id: generateId(),
            number: `REQ-${Date.now()}`,
            datetime,
            createdAt: new Date().toISOString(),
            signatureType: forms.exit.signatureType || 'printed',
            signed: forms.exit.signatureType === 'electronic' ? false : false
        };
        exits.value.push(newExit);

        // Create comprehensive snapshot for new exit
        const newExitSnapshot = {
            ...newExit,
            requesterDetails: people.value.find(p => p.id === newExit.requesterId) || null,
            responsibleDetails: people.value.find(p => p.id === newExit.responsibleId) || null,
            items: newExit.items.map(item => {
                const productDetails = products.value.find(p => p.id === item.productId);
                return {
                    ...item,
                    productDetails: productDetails ? {
                        id: productDetails.id,
                        name: productDetails.name,
                        code: productDetails.code,
                        unit: productDetails.unit
                    } : null
                };
            })
        };

        addAuditLog('create', 'exit',
            `Requisição #${newExit.number} foi criada`, {
                after: newExitSnapshot
            });
    }

    storage.set('exits', exits.value);

    showNotification(
        `Saída ${isEdit ? 'atualizada' : 'criada'} com sucesso!`,
        'success'
    );
    closeModal();
    updateCharts();
};

const editExit = (exit) => {
    openModal('exit', 'edit', exit);
};

const viewExit = (exit) => {
    openModal('exit', 'view', exit);
};

const completeExit = (exit) => {
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja finalizar a saída #${exit.number || exit.id.substring(0, 8)}?`;
    confirmDialog.action = () => {
        // Create before snapshot for audit
        const beforeSnapshot = JSON.parse(JSON.stringify(exit));

        // Validate stock availability before finalizing
        for (const item of exit.items) {
            const product = products.value.find(p => p.id === item.productId);
            if (!product) {
                showNotification(`Produto ${getProductName(item.productId)} não encontrado`, 'error');
                confirmDialog.show = false;
                return;
            }
            if (product.stock < item.quantity) {
                showNotification(`Estoque insuficiente de ${product.name} (Disponível: ${product.stock})`, 'error');
                confirmDialog.show = false;
                return;
            }
        }

        // Reduce stock
        exit.items.forEach(item => {
            const product = products.value.find(p => p.id === item.productId);
            if (product) {
                product.stock -= item.quantity;
                if (product.stock < 0) product.stock = 0;
            }
        });

        exit.status = 'completed';
        exit.completedAt = new Date().toISOString();

        // Persist
        storage.set('exits', exits.value);
        storage.set('products', products.value);

        // After snapshot
        const afterSnapshot = JSON.parse(JSON.stringify(exit));

        addAuditLog('complete', 'exit', 
            `Saída #${exit.number || exit.id.substring(0, 8)} foi finalizada`, {
                before: beforeSnapshot,
                after: afterSnapshot
            });

        showNotification('Saída finalizada com sucesso!', 'success');
        confirmDialog.show = false;

        // Update charts
        updateCharts();
    };
};

const deleteExit = (exit) => {
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja excluir a saída #${exit.number || exit.id.substring(0, 8)}?`;
    confirmDialog.action = () => {
        const index = exits.value.findIndex(e => e.id === exit.id);
        if (index !== -1) {
            // Create a comprehensive before snapshot to keep in audit
            const beforeSnapshot = {
                ...exit,
                requesterDetails: people.value.find(p => p.id === exit.requesterId) || null,
                responsibleDetails: people.value.find(p => p.id === exit.responsibleId) || null,
                items: exit.items.map(item => {
                    const productDetails = products.value.find(p => p.id === item.productId);
                    return {
                        productId: item.productId,
                        quantity: item.quantity,
                        productDetails: productDetails ? { id: productDetails.id, name: productDetails.name, code: productDetails.code, unit: productDetails.unit } : null
                    };
                }),
                attachment: exit.attachment ? { ...exit.attachment } : null
            };

            // If exit was completed, restore stock
            if (exit.status === 'completed') {
                for (const item of exit.items) {
                    const product = products.value.find(p => p.id === item.productId);
                    if (product) {
                        product.stock += item.quantity;
                    }
                }
                storage.set('products', products.value);
            }

            exits.value.splice(index, 1);
            storage.set('exits', exits.value);

            addAuditLog('delete', 'exit', 
                `Saída #${exit.number || exit.id.substring(0, 8)} foi excluída`, {
                    before: beforeSnapshot
                });

            showNotification('Saída excluída com sucesso!', 'success');
            updateCharts();
        }
        confirmDialog.show = false;
    };
};

// Clear advanced filters for exits
const clearExitFilters = () => {
    exitsFilters.sector = '';
    exitsFilters.department = '';
    exitsFilters.productId = '';
    exitsFilters.dateFrom = '';
    exitsFilters.dateTo = '';
    exitsFilters.requesterId = '';
    exitsFilters.status = '';
};

const getPeopleSector = (personId) => {
    const p = people.value.find(x => x.id === personId);
    return p ? (p.sector || '-') : '-';
};

const getExitStatusName = (status) => {
    const map = {
        pending: 'Aberta',
        pending_delivery: 'Aguardando Entrega',
        completed: 'Concluída',
        canceled: 'Cancelada'
    };
    return map[status] || status;
};

// Requisitante assina eletronicamente sua requisição
const signExit = (exit) => {
    if (!currentUser.value || !currentUser.value.personId) {
        showNotification('Usuário não autenticado', 'error');
        return;
    }

    if (exit.requesterId !== currentUser.value.personId) {
        showNotification('Você só pode assinar suas próprias requisições', 'warning');
        return;
    }

    if (exit.signatureType !== 'electronic') {
        showNotification('Esta requisição não utiliza assinatura eletrônica', 'warning');
        return;
    }

    if (exit.signed) {
        showNotification('Requisição já assinada', 'info');
        return;
    }

    // create snapshots
    const beforeSnap = JSON.parse(JSON.stringify(exit));

    exit.signed = true;
    exit.signedAt = new Date().toISOString();
    exit.status = 'pending_delivery';

    const afterSnap = JSON.parse(JSON.stringify(exit));

    storage.set('exits', exits.value);

    addAuditLog('update', 'exit', `Requisição #${exit.number || exit.id.substring(0,8)} assinada eletronicamente`, {
        before: beforeSnap,
        after: afterSnap
    });

    showNotification('Requisição assinada com sucesso!', 'success');
    updateCharts();
};

// Usado pelo almoxarife/administrador para marcar como Aguardando Entrega (caso necessário)
const markPendingDelivery = (exit) => {
    if (!hasPermission('complete_exits')) {
        showNotification('Permissão negada', 'error');
        return;
    }
    exit.status = 'pending_delivery';
    storage.set('exits', exits.value);
    addAuditLog('update', 'exit', `Requisição #${exit.number || exit.id.substring(0,8)} marcada como Aguardando Entrega` , { after: exit });
    showNotification('Status atualizado para Aguardando Entrega', 'success');
};

const printExit = (exit) => {
    const printWindow = window.open('', '_blank');
    const requester = people.value.find(p => p.id === exit.requesterId);
    const responsible = people.value.find(p => p.id === exit.responsibleId);

    const items = exit.items.map(item => 
        `<tr>
            <td>${getProductName(item.productId)}</td>
            <td>${item.quantity}</td>
            <td>${getProductUnit(item.productId)}</td>
        </tr>`
    ).join('');

    const html = `
        <html>
            <head>
                <title>Requisição #${exit.number || exit.id.substring(0, 8)}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; font-size: 12px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
                    .info-section { border: 1px solid #ddd; padding: 15px; }
                    .info-section h4 { margin-top: 0; margin-bottom: 10px; font-size: 14px; }
                    .info-item { margin-bottom: 5px; }
                    .info-item strong { font-weight: bold; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                    .signatures { margin-top: 50px; display: flex; justify-content: space-between; }
                    .signature { text-align: center; width: 45%; }
                    .signature-line { border-top: 1px solid #000; margin-top: 40px; padding-top: 5px; }
                    .confirmation { margin-top: 30px; }
                    .date-field { margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>REQUISIÇÃO DE MATERIAL</h1>
                    <h2>#${exit.number || exit.id.substring(0, 8)}</h2>
                    <p><strong>Data:</strong> ${formatDate(exit.date)} ${exit.time || ''}</p>
                </div>

                <div class="info-grid">
                    <div class="info-section">
                        <h4>DADOS DO REQUISITANTE</h4>
                        <div class="info-item"><strong>Nome:</strong> ${requester?.name || 'N/A'}</div>
                        <div class="info-item"><strong>Matrícula:</strong> ${requester?.matricula || 'N/A'}</div>
                        <div class="info-item"><strong>Cargo:</strong> ${requester?.position || 'N/A'}</div>
                        <div class="info-item"><strong>Setor:</strong> ${requester?.sector || 'N/A'}</div>
                        <div class="info-item"><strong>Departamento:</strong> ${requester?.department || 'N/A'}</div>
                    </div>

                    <div class="info-section">
                        <h4>DADOS DO RESPONSÁVEL</h4>
                        <div class="info-item"><strong>Nome:</strong> ${responsible?.name || 'N/A'}</div>
                        <div class="info-item"><strong>Matrícula:</strong> ${responsible?.matricula || 'N/A'}</div>
                        <div class="info-item"><strong>Cargo:</strong> ${responsible?.position || 'N/A'}</div>
                        <div class="info-item"><strong>Setor:</strong> ${responsible?.sector || 'N/A'}</div>
                        <div class="info-item"><strong>Departamento:</strong> ${responsible?.department || 'N/A'}</div>
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>PRODUTO</th>
                            <th>QUANTIDADE</th>
                            <th>UNIDADE</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items}
                    </tbody>
                </table>

                ${exit.notes ? `<div style="margin-top: 20px;"><strong>Observações:</strong><br>${exit.notes}</div>` : ''}
                
                <div class="confirmation">
                    <p><strong>Confirmo o recebimento dos itens acima descritos.</strong></p>
                    <div class="date-field">
                        <strong>Data do Recebimento:</strong> ____/____/______
                    </div>
                </div>

                <div class="signatures">
                    <div class="signature">
                        <div class="signature-line">
                            ${requester?.name || 'N/A'}<br>
                            Matrícula: ${requester?.matricula || 'N/A'}
                        </div>
                        <div><strong>Requisitante</strong></div>
                    </div>
                    <div class="signature">
                        <div class="signature-line">
                            ${responsible?.name || 'N/A'}<br>
                            Matrícula: ${responsible?.matricula || 'N/A'}
                        </div>
                        <div><strong>Responsável pela Entrega</strong></div>
                    </div>
                </div>

                <script>window.print();</script>
            </body>
        </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
};

// Exit items management
const addExitItem = () => {
    showAddItemForm.value = true;
};

const resetNewExitItem = () => {
    newExitItem.productId = '';
    newExitItem.quantity = 1;
};

const cancelAddItem = () => {
    showAddItemForm.value = false;
    resetNewExitItem();
};

const confirmAddItem = () => {
    if (!newExitItem.productId || newExitItem.quantity < 1) {
        showNotification('Selecione um produto e quantidade válida', 'warning');
        return;
    }

    const existingItem = forms.exit.items.find(item => 
        item.productId === newExitItem.productId
    );

    if (existingItem) {
        showNotification('Este produto já foi adicionado', 'warning');
        return;
    }

    const product = products.value.find(p => p.id === newExitItem.productId);
    if (!product || product.stock < newExitItem.quantity) {
        showNotification('Estoque insuficiente', 'error');
        return;
    }

    forms.exit.items.push({
        productId: newExitItem.productId,
        quantity: newExitItem.quantity
    });

    showAddItemForm.value = false;
    resetNewExitItem();
};

const removeExitItem = (index) => {
    forms.exit.items.splice(index, 1);
};

// People
const savePerson = () => {
    const isEdit = !!forms.person.id;

    if (isEdit) {
        const index = people.value.findIndex(p => p.id === forms.person.id);
        if (index !== -1) {
            people.value[index] = { ...forms.person };

            addAuditLog('update', 'person', 
                `Pessoa ${forms.person.name} foi atualizada`);
        }
    } else {
        const newPerson = {
            ...forms.person,
            id: generateId()
        };
        people.value.push(newPerson);

        addAuditLog('create', 'person', 
            `Pessoa ${newPerson.name} foi criada`);
    }

    storage.set('people', people.value);

    showNotification(
        `Pessoa ${isEdit ? 'atualizada' : 'criada'} com sucesso!`, 
        'success'
    );
    closeModal();
};

const editPerson = (person) => {
    openModal('person', 'edit', person);
};

const deletePerson = (person) => {
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja excluir a pessoa "${person.name}"?`;
    confirmDialog.action = () => {
        const index = people.value.findIndex(p => p.id === person.id);
        if (index !== -1) {
            people.value.splice(index, 1);
            storage.set('people', people.value);

            addAuditLog('delete', 'person', 
                `Pessoa ${person.name} foi excluída`);

            showNotification('Pessoa excluída com sucesso!', 'success');
        }
        confirmDialog.show = false;
    };
};

// Users
const saveUser = () => {
    const isEdit = !!forms.user.id;

    if (isEdit) {
        const index = users.value.findIndex(u => u.id === forms.user.id);
        if (index !== -1) {
            const userData = { ...forms.user };

            users.value[index] = userData;

            addAuditLog('update', 'user', 
                `Usuário ${forms.user.username} foi atualizado`);
        }
    } else {
        if (users.value.some(u => u.username === forms.user.username)) {
            showNotification('Nome de usuário já existe', 'error');
            return;
        }

        const newUser = {
            ...forms.user,
            id: generateId()
        };
        users.value.push(newUser);

        addAuditLog('create', 'user', 
            `Usuário ${newUser.username} foi criado`);
    }

    storage.set('users', users.value);

    showNotification(
        `Usuário ${isEdit ? 'atualizado' : 'criado'} com sucesso!`, 
        'success'
    );
    closeModal();
};

const editUser = (user) => {
    openModal('user', 'edit', user);
};

const deleteUser = (user) => {
    confirmDialog.show = true;
    confirmDialog.message = `Tem certeza que deseja excluir o usuário "${user.username}"?`;
    confirmDialog.action = () => {
        const index = users.value.findIndex(u => u.id === user.id);
        if (index !== -1) {
            users.value.splice(index, 1);
            storage.set('users', users.value);

            addAuditLog('delete', 'user', 
                `Usuário ${user.username} foi excluído`);

            showNotification('Usuário excluído com sucesso!', 'success');
        }
        confirmDialog.show = false;
    };
};

// ===== REPORTS =====
const generateReport = (type) => {
    let title = '';
    let content = '';

    switch (type) {
        case 'stock':
            title = 'Relatório de Estoque Atual';
            content = generateStockReport();
            break;
        case 'lowStock':
            title = 'Relatório de Estoque Baixo';
            content = generateLowStockReport();
            break;
        case 'movements':
            title = 'Relatório de Movimentações';
            content = generateMovementsReport();
            break;
        case 'people':
            title = 'Relatório de Pessoas';
            content = generatePeopleReport();
            break;
        case 'pendingExits':
            title = 'Relatório de Saídas Pendentes';
            content = generatePendingExitsReport();
            break;
        case 'completedExits':
            title = 'Relatório de Saídas Concluídas';
            content = generateCompletedExitsReport();
            break;
    }

    printReport(title, content);
};

const generateStockReport = () => {
    const rows = products.value.map(product => 
        `<tr${product.stock <= product.minStock ? ' class="low-stock"' : ''}>
            <td>${product.code}</td>
            <td>${product.name}</td>
            <td>${product.stock}</td>
            <td>${product.minStock}</td>
            <td>${product.unit}</td>
            <td>${product.location || '-'}</td>
            <td>${product.stock <= product.minStock ? 'CRÍTICO' : 'NORMAL'}</td>
        </tr>`
    ).join('');

    return `
        <style>
            .low-stock { background-color: #ffebee !important; color: #c62828; font-weight: bold; }
        </style>
        <table>
            <thead>
                <tr>
                    <th>Código</th>
                    <th>Produto</th>
                    <th>Estoque</th>
                    <th>Mínimo</th>
                    <th>Unidade</th>
                    <th>Localização</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Produtos:</strong> ${products.value.length}</p>
            <p><strong>Produtos com Estoque Baixo:</strong> ${lowStockProducts.value.length}</p>
        </div>
    `;
};

const generateLowStockReport = () => {
    const rows = lowStockProducts.value.map(product => 
        `<tr>
            <td>${product.code}</td>
            <td>${product.name}</td>
            <td style="color: red; font-weight: bold;">${product.stock}</td>
            <td>${product.minStock}</td>
            <td>${product.unit}</td>
            <td>${product.location || '-'}</td>
        </tr>`
    ).join('');

    return `
        <table>
            <thead>
                <tr>
                    <th>Código</th>
                    <th>Produto</th>
                    <th>Estoque Atual</th>
                    <th>Estoque Mínimo</th>
                    <th>Unidade</th>
                    <th>Localização</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Produtos com Estoque Baixo:</strong> ${lowStockProducts.value.length}</p>
        </div>
    `;
};

const generateMovementsReport = () => {
    const movements = [];

    entries.value.forEach(entry => {
        movements.push({
            date: entry.date,
            type: 'Entrada',
            product: getProductName(entry.productId),
            quantity: entry.quantity,
            unit: getProductUnit(entry.productId),
            responsible: getPersonName(entry.responsibleId),
            document: entry.document || '-'
        });
    });

    completedExits.value.forEach(exit => {
        exit.items.forEach(item => {
            movements.push({
                date: exit.completedAt || exit.date,
                type: 'Saída',
                product: getProductName(item.productId),
                quantity: item.quantity,
                unit: getProductUnit(item.productId),
                responsible: getPersonName(exit.responsibleId),
                document: `REQ #${exit.number || exit.id.substring(0, 8)}`
            });
        });
    });

    movements.sort((a, b) => new Date(b.date) - new Date(a.date));

    const rows = movements.slice(0, 100).map(movement => 
        `<tr>
            <td>${formatDate(movement.date)}</td>
            <td><span class="badge badge-${movement.type === 'Entrada' ? 'success' : 'warning'}">${movement.type}</span></td>
            <td>${movement.product}</td>
            <td>${movement.quantity}</td>
            <td>${movement.unit}</td>
            <td>${movement.responsible}</td>
            <td>${movement.document}</td>
        </tr>`
    ).join('');

    return `
        <style>
            .badge { padding: 2px 6px; border-radius: 4px; font-size: 10px; font-weight: bold; }
            .badge-success { background: #e8f5e8; color: #2e7d32; }
            .badge-warning { background: #fff3e0; color: #f57c00; }
        </style>
        <table>
            <thead>
                <tr>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Produto</th>
                    <th>Quantidade</th>
                    <th>Unidade</th>
                    <th>Responsável</th>
                    <th>Documento</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Movimentações:</strong> ${movements.length}</p>
            <p><strong>Entradas:</strong> ${entries.value.length}</p>
            <p><strong>Saídas Concluídas:</strong> ${completedExits.value.length}</p>
        </div>
    `;
};

const generatePeopleReport = () => {
    const rows = people.value.map(person => 
        `<tr>
            <td>${person.name}</td>
            <td>${person.email || '-'}</td>
            <td>${person.phone || '-'}</td>
            <td>${person.position || '-'}</td>
            <td>${person.department || '-'}</td>
        </tr>`
    ).join('');

    return `
        <table>
            <thead>
                <tr>
                    <th>Nome</th>
                    <th>Email</th>
                    <th>Telefone</th>
                    <th>Cargo</th>
                    <th>Departamento</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Pessoas:</strong> ${people.value.length}</p>
        </div>
    `;
};

const generatePendingExitsReport = () => {
    const rows = pendingExits.value.map(exit => {
        const itemsText = exit.items.map(item => 
            `${item.quantity} ${getProductUnit(item.productId)} de ${getProductName(item.productId)}`
        ).join(', ');

        return `<tr>
            <td>#${exit.number || exit.id.substring(0, 8)}</td>
            <td>${formatDate(exit.date)}</td>
            <td>${getPersonName(exit.requesterId)}</td>
            <td>${getPersonName(exit.responsibleId)}</td>
            <td>${exit.items.length}</td>
            <td style="font-size: 12px;">${itemsText}</td>
            <td>${exit.notes || '-'}</td>
        </tr>`;
    }).join('');

    return `
        <table>
            <thead>
                <tr>
                    <th>Número</th>
                    <th>Data</th>
                    <th>Requisitante</th>
                    <th>Responsável</th>
                    <th>Qtd Itens</th>
                    <th>Itens</th>
                    <th>Observações</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Saídas Pendentes:</strong> ${pendingExits.value.length}</p>
        </div>
    `;
};

const generateCompletedExitsReport = () => {
    const rows = completedExits.value.map(exit => {
        const itemsText = exit.items.map(item => 
            `${item.quantity} ${getProductUnit(item.productId)} de ${getProductName(item.productId)}`
        ).join(', ');

        return `<tr>
            <td>#${exit.number || exit.id.substring(0, 8)}</td>
            <td>${formatDate(exit.date)}</td>
            <td>${formatDate(exit.completedAt)}</td>
            <td>${getPersonName(exit.requesterId)}</td>
            <td>${getPersonName(exit.responsibleId)}</td>
            <td>${exit.items.length}</td>
            <td style="font-size: 12px;">${itemsText}</td>
        </tr>`;
    }).join('');

    return `
        <table>
            <thead>
                <tr>
                    <th>Número</th>
                    <th>Data Requisição</th>
                    <th>Data Conclusão</th>
                    <th>Requisitante</th>
                    <th>Responsável</th>
                    <th>Qtd Itens</th>
                    <th>Itens</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="summary">
            <p><strong>Total de Saídas Concluídas:</strong> ${completedExits.value.length}</p>
        </div>
    `;
};

const printReport = (title, content) => {
    const printWindow = window.open('', '_blank');
    const html = `
        <html>
            <head>
                <title>${title}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #007bff; padding-bottom: 20px; }
                    .header h1 { color: #007bff; margin-bottom: 10px; font-size: 24px; }
                    .header p { color: #666; margin: 5px 0; }
                    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                    th, td { border: 1px solid #ddd; padding: 12px; text-align: left; font-size: 12px; }
                    th { background-color: #f8f9fa; font-weight: 600; color: #495057; }
                    tr:nth-child(even) { background-color: #f8f9fa; }
                    .summary { margin-top: 30px; padding: 20px; background-color: #e9ecef; border-radius: 5px; }
                    .summary p { margin: 5px 0; font-weight: 500; }
                    .footer { margin-top: 40px; text-align: center; color: #666; font-size: 11px; border-top: 1px solid #ddd; padding-top: 20px; }
                    @media print {
                        body { margin: 0; }
                        .no-print { display: none; }
                    }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>${title}</h1>
                    <p><strong>Sistema de Almoxarifado</strong></p>
                    <p>Gerado em: ${formatDateTime(new Date().toISOString())}</p>
                    <p>Usuário: ${currentUser.value ? getPersonName(currentUser.value.personId) : 'Sistema'}</p>
                </div>

                ${content}

                <div class="footer">
                    <p>Sistema de Almoxarifado - Relatório gerado automaticamente</p>
                    <p> 2024 - Todos os direitos reservados</p>
                </div>

                <script>
                    window.onload = function() {
                        window.print();
                    };
                </script>
            </body>
        </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
};

const generateFilteredReport = () => {
    const reportData = getFilteredReportData();
    const titleMap = {
        stock: 'Relatório de Estoque Filtrado',
        movements: 'Relatório de Movimentações Filtradas',
        exits: 'Relatório de Saídas Filtradas',
        entries: 'Relatório de Entradas Filtradas'
    };

    const title = titleMap[reportFilters.type] || 'Relatório';
    generateCustomReport(title, reportData);
    updateCharts();
};

const getFilteredReportData = () => {
    const type = reportFilters.type;
    const dateFrom = reportFilters.dateFrom;
    const dateTo = reportFilters.dateTo;
    const productId = reportFilters.productId;
    const personId = reportFilters.personId;
    const year = reportFilters.year;

    if (type === 'stock') {
        let data = products.value;
        if (productId) data = data.filter(p => p.id === productId);
        return data;
    }

    if (type === 'entries') {
        let data = entries.value.slice();
        if (productId) data = data.filter(e => e.productId === productId);
        if (personId) data = data.filter(e => e.responsibleId === personId);
        if (dateFrom) data = data.filter(e => e.date >= dateFrom);
        if (dateTo) data = data.filter(e => e.date <= dateTo);
        if (year) data = data.filter(e => new Date(e.date).getFullYear() === Number(year));
        return data;
    }

    if (type === 'exits') {
        let data = exits.value.slice();
        if (productId) data = data.filter(ex => ex.items.some(i => i.productId === productId));
        if (personId) data = data.filter(ex => ex.requesterId === personId || ex.responsibleId === personId);
        if (dateFrom) data = data.filter(ex => ex.date >= dateFrom);
        if (dateTo) data = data.filter(ex => ex.date <= dateTo);
        if (reportFilters.status) data = data.filter(ex => ex.status === reportFilters.status);
        if (year) data = data.filter(ex => new Date(ex.date).getFullYear() === Number(year));
        return data;
    }

    if (type === 'movements') {
        // Return both entries and completed exits filtered
        const filteredEntries = entries.value.filter(e => {
            if (productId && e.productId !== productId) return false;
            if (personId && e.responsibleId !== personId) return false;
            if (dateFrom && e.date < dateFrom) return false;
            if (dateTo && e.date > dateTo) return false;
            if (year && new Date(e.date).getFullYear() !== Number(year)) return false;
            return true;
        });

        let filteredExits = exits.value.filter(e => e.status === 'completed');
        filteredExits = filteredExits.filter(ex => {
            if (productId && !ex.items.some(i => i.productId === productId)) return false;
            if (personId && ex.requesterId !== personId && ex.responsibleId !== personId) return false;
            if (dateFrom && (ex.completedAt || ex.date) < dateFrom) return false;
            if (dateTo && (ex.completedAt || ex.date) > dateTo) return false;
            if (year && new Date(ex.completedAt || ex.date).getFullYear() !== Number(year)) return false;
            return true;
        });

        return { entries: filteredEntries, exits: filteredExits };
    }

    return [];
};

const availableYears = computed(() => {
    const years = new Set();
    entries.value.forEach(e => years.add(new Date(e.date).getFullYear()));
    exits.value.forEach(e => years.add(new Date(e.date).getFullYear()));
    return Array.from(years).sort((a,b) => b - a);
});

const exportReportCSV = (type) => {
    const data = getFilteredReportData();
    let csv = '';

    if (type === 'stock') {
        csv += 'Código;Nome;Estoque;Mínimo;Unidade;Localização;Ativo\n';
        data.forEach(p => {
            csv += `${p.code || ''};${p.name || ''};${p.stock || 0};${p.minStock || 0};${p.unit || ''};${p.location || ''};${p.active ? 'Sim' : 'Não'}\n`;
        });
    } else if (type === 'entries') {
        csv += 'Data;Produto;Quantidade;Unidade;Documento;Responsável\n';
        data.forEach(e => {
            csv += `${formatDate(e.date)};${getProductName(e.productId)};${e.quantity};${getProductUnit(e.productId)};${e.document || ''};${getPersonName(e.responsibleId)}\n`;
        });
    } else if (type === 'exits') {
        csv += 'Número;Data;Status;Requisitante;Responsável;Itens;Observações\n';
        data.forEach(ex => {
            const itemsText = ex.items.map(i => `${i.quantity} ${getProductUnit(i.productId)} ${getProductName(i.productId)}`).join(' | ');
            csv += `#${ex.number || ex.id.substring(0,8)};${formatDate(ex.date)};${ex.status};${getPersonName(ex.requesterId)};${getPersonName(ex.responsibleId)};"${itemsText}";${ex.notes || ''}\n`;
        });
    } else if (type === 'movements') {
        csv += 'Data;Tipo;Produto;Quantidade;Unidade;Responsável;Documento\n';
        data.entries.forEach(en => {
            csv += `${formatDate(en.date)};Entrada;${getProductName(en.productId)};${en.quantity};${getProductUnit(en.productId)};${getPersonName(en.responsibleId)};${en.document || ''}\n`;
        });
        data.exits.forEach(ex => {
            ex.items.forEach(it => {
                csv += `${formatDate(ex.completedAt || ex.date)};Saída;${getProductName(it.productId)};${it.quantity};${getProductUnit(it.productId)};${getPersonName(ex.responsibleId)};REQ #${ex.number || ex.id.substring(0,8)}\n`;
            });
        });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio_${type}_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

// Export filtered dashboard products as CSV
const exportDashboardCSV = () => {
    const data = filteredDashboardProducts.value;
    let csv = 'Código;Nome;Unidade;Estoque;Mínimo;Categoria;Ativo\n';
    data.forEach(p => {
        csv += `${p.code || ''};${p.name || ''};${p.unit || ''};${p.stock || 0};${p.minStock || 0};${p.category || ''};${p.active ? 'Sim' : 'Não'}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dashboard_products_${Date.now()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};

const filteredStockData = () => {
    let data = products.value;

    if (reportFilters.productId) {
        data = data.filter(p => p.id === reportFilters.productId);
    }

    return data;
};

const filteredMovementsData = () => {
    const movements = [];

    let filteredEntries = entries.value;
    if (reportFilters.dateFrom) {
        filteredEntries = filteredEntries.filter(e => e.date >= reportFilters.dateFrom);
    }
    if (reportFilters.dateTo) {
        filteredEntries = filteredEntries.filter(e => e.date <= reportFilters.dateTo);
    }
    if (reportFilters.productId) {
        filteredEntries = filteredEntries.filter(e => e.productId === reportFilters.productId);
    }
    if (reportFilters.personId) {
        filteredEntries = filteredEntries.filter(e => e.responsibleId === reportFilters.personId);
    }

    let filteredExits = exits.value.filter(e => e.status === 'completed');
    if (reportFilters.dateFrom) {
        filteredExits = filteredExits.filter(e => e.date >= reportFilters.dateFrom);
    }
    if (reportFilters.dateTo) {
        filteredExits = filteredExits.filter(e => e.date <= reportFilters.dateTo);
    }
    if (reportFilters.personId) {
        filteredExits = filteredExits.filter(e => e.requesterId === reportFilters.personId || e.responsibleId === reportFilters.personId);
    }

    return { entries: filteredEntries, exits: filteredExits };
};

const clearReportFilters = () => {
    reportFilters.type = 'stock';
    reportFilters.dateFrom = '';
    reportFilters.dateTo = '';
    reportFilters.productId = '';
    reportFilters.personId = '';
    reportFilters.status = '';
};

const updateCharts = () => {
    // Use Chart.js if available to draw charts. Fallback to placeholder if Chart not loaded.
    setTimeout(() => {
        const stockCanvas = document.getElementById('stockChart');
        const movementsCanvas = document.getElementById('movementsChart');

        // Apply dashboard filters when present
        let chartProducts = products.value.slice();
        if (dashboardFilters.productId) {
            chartProducts = chartProducts.filter(p => p.id === dashboardFilters.productId);
        }

        const productLabels = chartProducts.map(p => p.name);
        const productStocks = chartProducts.map(p => p.stock);

        // Prepare monthly aggregates for last 12 months
        const months = [];
        const now = new Date();
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            months.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`);
        }

        const entriesByMonth = months.map(m => 0);
        const exitsByMonth = months.map(m => 0);

        entries.value.forEach(en => {
            if (dashboardFilters.dateFrom && en.date < dashboardFilters.dateFrom) return;
            if (dashboardFilters.dateTo && en.date > dashboardFilters.dateTo) return;
            if (dashboardFilters.productId && en.productId !== dashboardFilters.productId) return;
            const key = `${new Date(en.date).getFullYear()}-${String(new Date(en.date).getMonth()+1).padStart(2,'0')}`;
            const idx = months.indexOf(key);
            if (idx !== -1) entriesByMonth[idx] += Number(en.quantity) || 0;
        });

        exits.value.forEach(ex => {
            if (!ex.completedAt && ex.status !== 'completed') return;
            const date = ex.completedAt || ex.date;
            if (dashboardFilters.dateFrom && date < dashboardFilters.dateFrom) return;
            if (dashboardFilters.dateTo && date > dashboardFilters.dateTo) return;
            const key = `${new Date(date).getFullYear()}-${String(new Date(date).getMonth()+1).padStart(2,'0')}`;
            const idx = months.indexOf(key);
            if (idx !== -1) {
                ex.items.forEach(it => {
                    if (dashboardFilters.productId && it.productId !== dashboardFilters.productId) return;
                    exitsByMonth[idx] += Number(it.quantity) || 0;
                });
            }
        });

        const categoryCanvas = document.getElementById('categoryChart');
        const lowStockCanvas = document.getElementById('lowStockChart');

        // Compute category distribution and low-stock series
        const categoryCounts = {};
        chartProducts.forEach(p => {
            const cat = p.category || 'Sem Categoria';
            categoryCounts[cat] = (categoryCounts[cat] || 0) + (Number(p.stock) || 0);
        });
        const categoryLabels = Object.keys(categoryCounts);
        const categoryValues = categoryLabels.map(k => categoryCounts[k]);

        const topN = Number(dashboardTopN.value) || 10;
        const lowProducts = chartProducts
            .filter(p => (Number(p.stock) || 0) <= (Number(p.minStock) || 0))
            .sort((a,b) => (Number(a.stock) - Number(b.stock)))
            .slice(0, topN);
        const lowLabels = lowProducts.map(p => p.name);
        const lowValues = lowProducts.map(p => p.stock);

        // If Chart is available, draw charts
        if (window.Chart) {
            // Destroy previous instances
            if (chartStockInstance) { try { chartStockInstance.destroy(); } catch(e){} }
            if (chartMovementsInstance) { try { chartMovementsInstance.destroy(); } catch(e){} }
            if (chartCategoryInstance) { try { chartCategoryInstance.destroy(); } catch(e){} }
            if (chartLowStockInstance) { try { chartLowStockInstance.destroy(); } catch(e){} }

            if (stockCanvas) {
                const ctx = stockCanvas.getContext('2d');
                const useHorizontal = productLabels.length > 8;
                const stockType = 'bar';
                const stockOptions = {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
                    scales: {}
                };
                if (useHorizontal) {
                    stockOptions.indexAxis = 'y';
                    stockOptions.scales = { x: { beginAtZero: true }, y: { ticks: { autoSkip: false } } };
                } else {
                    stockOptions.scales = { y: { beginAtZero: true } };
                }

                // Truncate labels for display on axis but keep full names for tooltips
                const maxLabelLen = 25;
                const displayLabels = productLabels.map(n => n && n.length > maxLabelLen ? (n.slice(0, maxLabelLen - 3) + '...') : n);

                // Tooltip callbacks to show full product name
                stockOptions.plugins.tooltip = stockOptions.plugins.tooltip || {};
                stockOptions.plugins.tooltip.callbacks = {
                    title: (items) => {
                        if (!items || items.length === 0) return '';
                        const idx = items[0].dataIndex;
                        return productLabels[idx] || items[0].label || '';
                    },
                    label: (ctx) => {
                        return `Estoque: ${ctx.raw}`;
                    }
                };

                // If horizontal, customize y ticks to use truncated labels index
                if (stockOptions.indexAxis === 'y') {
                    stockOptions.scales.y = stockOptions.scales.y || {};
                    stockOptions.scales.y.ticks = stockOptions.scales.y.ticks || {};
                    stockOptions.scales.y.ticks.callback = function(value, index) {
                        return displayLabels[index] || value;
                    };
                }

                chartStockInstance = new Chart(ctx, {
                    type: stockType,
                    data: {
                        labels: displayLabels,
                        datasets: [{
                            label: 'Estoque Atual',
                            data: productStocks,
                            backgroundColor: productStocks.map(v => v <= 0 ? '#dc3545' : (v <= 5 ? '#ffc107' : '#007bff'))
                        }]
                    },
                    options: stockOptions
                });
            }

            if (movementsCanvas) {
                const ctx2 = movementsCanvas.getContext('2d');
                chartMovementsInstance = new Chart(ctx2, {
                    type: 'line',
                    data: {
                        labels: months.map(m => m.replace('-', '/')),
                        datasets: [
                            { label: 'Entradas', data: entriesByMonth, borderColor: '#28a745', backgroundColor: 'rgba(40,167,69,0.1)', fill: true },
                            { label: 'Saídas', data: exitsByMonth, borderColor: '#dc3545', backgroundColor: 'rgba(220,53,69,0.1)', fill: true }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: { y: { beginAtZero: true } }
                    }
                });
            }

            if (categoryCanvas) {
                const ctx3 = categoryCanvas.getContext('2d');
                chartCategoryInstance = new Chart(ctx3, {
                    type: 'pie',
                    data: {
                        labels: categoryLabels,
                        datasets: [{ data: categoryValues, backgroundColor: categoryLabels.map((_,i) => `hsl(${(i*60)%360},70%,50%)`) }]
                    },
                    options: { responsive: true, maintainAspectRatio: false }
                });
            }

            if (lowStockCanvas) {
                const ctx4 = lowStockCanvas.getContext('2d');
                chartLowStockInstance = new Chart(ctx4, {
                    type: 'bar',
                    data: { labels: lowLabels, datasets: [{ label: 'Estoque Atual', data: lowValues, backgroundColor: lowValues.map(v => v <= 0 ? '#dc3545' : '#ffc107') }] },
                    options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true } } }
                });
            }
            // ensure canvases resize nicely
        } else {
            // Fallback simple drawing if Chart.js not loaded
            if (stockCanvas) {
                const ctx = stockCanvas.getContext('2d');
                ctx.clearRect(0,0,stockCanvas.width,stockCanvas.height);
                ctx.fillStyle = '#007bff';
                ctx.fillRect(10, 10, Math.min(200, productStocks[0] || 0), 20);
            }
            if (movementsCanvas) {
                const ctx = movementsCanvas.getContext('2d');
                ctx.clearRect(0,0,movementsCanvas.width,movementsCanvas.height);
                ctx.fillStyle = '#28a745';
                ctx.fillRect(10, 10, 100, 20);
            }
        }
    }, 100);
};

const generateCustomReport = (title, data) => {
    // Custom report generation goes here
    console.log(title, data);
};

// ===== AUDIT =====
const clearAuditFilters = () => {
    auditFilters.search = '';
    auditFilters.action = '';
    auditFilters.type = '';
    auditFilters.dateFrom = '';
    auditFilters.dateTo = '';
    currentAuditPage.value = 1;
};

// Export audit as printable HTML (includes attachments inline when available)
const exportAudit = () => {
    const logs = filteredAuditLogs.value;
    let html = `<!doctype html><html><head><meta charset="utf-8"><title>Exportação de Auditoria</title>
    <style>body{font-family:Arial,Helvetica,sans-serif;padding:20px} .log{border-bottom:1px solid #ddd;padding:12px 0} .meta{color:#666;font-size:12px} .desc{margin:8px 0} img.attachment{max-width:300px;display:block;margin-top:8px;border:1px solid #ccc;padding:4px}</style>
    </head><body><h1>Registro de Auditoria - Exportação</h1><p>Registros: ${logs.length}</p>`;

    logs.forEach(l => {
        html += `<div class="log"><div class="meta"><strong>ID:</strong> ${l.id} &nbsp; <strong>Data:</strong> ${formatDateTime(l.timestamp)} &nbsp; <strong>Usuário:</strong> ${getUserName(l.userId)} &nbsp; <strong>Ação:</strong> ${l.action} &nbsp; <strong>Tipo:</strong> ${l.type}</div>`;
        html += `<div class="desc"><strong>Descrição:</strong> ${l.description || ''}</div>`;

        if (l.data) {
            if (l.data.before) html += `<div><strong>Antes:</strong><pre>${escapeHtml(JSON.stringify(l.data.before, null, 2))}</pre></div>`;
            if (l.data.after) html += `<div><strong>Depois:</strong><pre>${escapeHtml(JSON.stringify(l.data.after, null, 2))}</pre></div>`;

            // Inline attachments if present (scan known fields)
            const attachments = [];
            try {
                const scan = (obj) => {
                    if (!obj || typeof obj !== 'object') return;
                    Object.keys(obj).forEach(k => {
                        const v = obj[k];
                        if (v && typeof v === 'string' && v.startsWith('data:')) attachments.push(v);
                        else if (Array.isArray(v)) v.forEach(i => scan(i));
                        else if (typeof v === 'object') scan(v);
                    });
                };
                scan(l.data.before);
                scan(l.data.after);
            } catch (e) {}

            attachments.forEach(a => {
                // show image if it's an image data URI
                if (a.startsWith('data:image')) {
                    html += `<div><strong>Anexo (imagem):</strong><img class="attachment" src="${a}"/></div>`;
                } else {
                    html += `<div><strong>Anexo:</strong> <a href="${a}" target="_blank">Abrir anexo</a></div>`;
                }
            });
        }

        html += `</div>`;
    });

    html += `</body></html>`;

    const w = window.open('', '_blank');
    if (w) {
        w.document.write(html);
        w.document.close();
    } else {
        showNotification('Não foi possível abrir nova janela para exportação. Verifique o bloqueador de pop-ups.', 'error');
    }
};

// Helper to escape HTML in pre blocks
const escapeHtml = (unsafe) => {
    return String(unsafe)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
};

// Normalize stored products adding missing fields (category, active)
const normalizeStorage = () => {
    const allProducts = products.value.slice();
    let changed = 0;
    allProducts.forEach(p => {
        if (p.category === undefined) { p.category = ''; changed++; }
        if (p.active === undefined) { p.active = true; changed++; }
    });
    if (changed > 0) {
        products.value = allProducts;
        storage.set('products', products.value);
        addAuditLog('update', 'system', `Normalização de armazenamento aplicada: ${changed} campos adicionados em produtos` , { affectedCount: changed });
        showNotification(`Normalização concluída. Campos adicionados: ${changed}`, 'success');
    } else {
        showNotification('Normalização não encontrou alterações necessárias.', 'info');
    }
};

const clearDashboardFilters = () => {
    dashboardFilters.productId = '';
    dashboardFilters.dateFrom = '';
    dashboardFilters.dateTo = '';
    updateCharts();
};

const clearAuditHistory = () => {
    // A ação de limpar histórico foi desativada para garantir que nada seja apagado da auditoria.
    showNotification('Por segurança, o histórico de auditoria não pode ser apagado. Use a limpeza de filtros.', 'warning');
};

const viewAuditDetails = (log) => {
    auditDetailModal.show = true;
    auditDetailModal.log = log;
};

const closeAuditDetail = () => {
    auditDetailModal.show = false;
    auditDetailModal.log = null;
};

const compareChanges = (log) => {
    if (log.data && log.data.before && log.data.after) {
        changesModal.changes = getFormattedChanges(log.data);
        changesModal.show = true;
    }
};

const closeChangesModal = () => {
    changesModal.show = false;
    changesModal.changes = [];
};

const getFormattedChanges = (data) => {
    const changes = [];
    const before = data.before;
    const after = data.after;

    if (!before || !after) return changes;

    // Compare all fields with enhanced logic for exit requisitions
    const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);
    
    allKeys.forEach(key => {
        if (key === 'id' || key === 'updatedAt' || key === 'datetime') return;

        const beforeValue = before[key];
        const afterValue = after[key];

        // Handle different types of comparisons
        if (key === 'items') {
            // Compare items using JSON stringify to detect changes
            if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
                changes.push({
                    field: key,
                    label: 'Itens da Requisição',
                    icon: 'fas fa-list',
                    before: formatItemsDetailed(beforeValue || []),
                    after: formatItemsDetailed(afterValue || [])
                });
            }
        } else if (key === 'attachment') {
            if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
                changes.push({
                    field: key,
                    label: 'Anexo',
                    icon: 'fas fa-paperclip',
                    before: formatAttachment(beforeValue),
                    after: formatAttachment(afterValue)
                });
            }
        } else if (key === 'requesterId') {
            if (beforeValue !== afterValue) {
                changes.push({
                    field: key,
                    label: 'Requisitante',
                    icon: 'fas fa-user',
                    before: formatPersonDetails(before.requesterDetails || beforeValue),
                    after: formatPersonDetails(after.requesterDetails || afterValue)
                });
            }
        } else if (key === 'responsibleId') {
            if (beforeValue !== afterValue) {
                changes.push({
                    field: key,
                    label: 'Responsável pela Entrega',
                    icon: 'fas fa-user-check',
                    before: formatPersonDetails(before.responsibleDetails || beforeValue),
                    after: formatPersonDetails(after.responsibleDetails || afterValue)
                });
            }
        } else if (key === 'requesterDetails' || key === 'responsibleDetails') {
            // Skip these as they are handled by the ID fields above
            return;
        } else if (beforeValue !== afterValue) {
            changes.push({
                field: key,
                label: getFieldLabel(key),
                icon: getFieldIcon(key),
                before: formatFieldValue(key, beforeValue),
                after: formatFieldValue(key, afterValue)
            });
        }
    });

    return changes;
};

const formatItemsDetailed = (items) => {
    if (!items || items.length === 0) {
        return '<span class="empty-value">Nenhum item</span>';
    }

    return items.map(item => {
        let productName, productCode, productUnit;
        
        // Use productDetails if available (from audit snapshots)
        if (item.productDetails) {
            productName = item.productDetails.name;
            productCode = item.productDetails.code;
            productUnit = item.productDetails.unit;
        } else {
            // Fallback to current product lookup only if productDetails not available
            const product = products.value.find(p => p.id === item.productId);
            productName = product ? product.name : 'Produto não encontrado';
            productCode = product ? product.code : 'N/A';
            productUnit = product ? product.unit : 'UN';
        }

        return `<div class="item-entry-detailed">
                    <div class="item-header">
                        <span class="product-code">${productCode}</span>
                        <span class="item-quantity">${item.quantity} ${productUnit}</span>
                    </div>
                    <div class="product-name">${productName}</div>
                </div>`;
    }).join('');
};

const formatPersonDetails = (personData) => {
    if (!personData) {
        if (typeof personData === 'string') {
            // It's just an ID, try to find the person
            const person = people.value.find(p => p.id === personData);
            if (person) {
                return `<div class="person-details">
                            <div class="person-name">${person.name}</div>
                            <div class="person-info">Matrícula: ${person.matricula || 'N/A'}</div>
                            <div class="person-info">Cargo: ${person.position || 'N/A'}</div>
                            <div class="person-info">Setor: ${person.sector || 'N/A'}</div>
                        </div>`;
            }
        }
        return '<span class="empty-value">Pessoa não encontrada</span>';
    }

    return `<div class="person-details">
                <div class="person-name">${personData.name}</div>
                <div class="person-info">Matrícula: ${personData.matricula || 'N/A'}</div>
                <div class="person-info">Cargo: ${personData.position || 'N/A'}</div>
                <div class="person-info">Setor: ${personData.sector || 'N/A'}</div>
                <div class="person-info">Departamento: ${personData.department || 'N/A'}</div>
            </div>`;
};

const getFormattedData = (data) => {
    const items = [];
    const record = data.after || data.before;
    
    if (!record) return items;

    // Enhanced data formatting for exit requisitions
    const fieldsToShow = [
        'number', 'date', 'status', 'notes', 'createdAt', 'completedAt'
    ];

    fieldsToShow.forEach(key => {
        const value = record[key];
        if (value !== null && value !== undefined && value !== '') {
            items.push({
                field: key,
                label: getFieldLabel(key),
                value: formatFieldValue(key, value)
            });
        }
    });

    // Add requester details
    if (record.requesterDetails || record.requesterId) {
        items.push({
            field: 'requester',
            label: 'Requisitante',
            value: formatPersonDetails(record.requesterDetails || record.requesterId)
        });
    }

    // Add responsible details
    if (record.responsibleDetails || record.responsibleId) {
        items.push({
            field: 'responsible',
            label: 'Responsável pela Entrega',
            value: formatPersonDetails(record.responsibleDetails || record.responsibleId)
        });
    }

    // Add items - use the items from the record directly to preserve historical data
    if (record.items) {
        items.push({
            field: 'items',
            label: 'Itens da Requisição',
            value: formatItemsDetailed(record.items)
        });
    }

    // Add attachment
    if (record.attachment) {
        items.push({
            field: 'attachment',
            label: 'Anexo',
            value: formatAttachment(record.attachment)
        });
    }

    return items;
};

const getFieldLabel = (field) => {
    const labels = {
        name: 'Nome',
        code: 'Código',
        description: 'Descrição',
        unit: 'Unidade',
        stock: 'Estoque',
        minStock: 'Estoque Mínimo',
        location: 'Localização',
        date: 'Data da Requisição',
        quantity: 'Quantidade',
        document: 'Documento',
        notes: 'Observações',
        status: 'Status',
        productId: 'Produto',
        responsibleId: 'Responsável',
        requesterId: 'Requisitante',
        personId: 'Pessoa',
        number: 'Número da Requisição',
        email: 'Email',
        phone: 'Telefone',
        position: 'Cargo',
        sector: 'Setor',
        department: 'Departamento',
        matricula: 'Matrícula',
        username: 'Nome de Usuário',
        role: 'Nível de Acesso',
        completedAt: 'Data de Finalização',
        items: 'Itens da Requisição',
        attachment: 'Anexo',
        time: 'Hora',
        createdAt: 'Criado em',
        updatedAt: 'Atualizado em'
    };
    return labels[field] || field.charAt(0).toUpperCase() + field.slice(1);
};

const getFieldIcon = (field) => {
    const icons = {
        name: 'fas fa-tag',
        code: 'fas fa-barcode',
        description: 'fas fa-align-left',
        unit: 'fas fa-ruler',
        stock: 'fas fa-warehouse',
        minStock: 'fas fa-exclamation-triangle',
        location: 'fas fa-map-marker-alt',
        date: 'fas fa-calendar',
        quantity: 'fas fa-hashtag',
        document: 'fas fa-file-alt',
        notes: 'fas fa-sticky-note',
        status: 'fas fa-flag',
        productId: 'fas fa-box',
        responsibleId: 'fas fa-user-check',
        requesterId: 'fas fa-user',
        personId: 'fas fa-user',
        number: 'fas fa-hashtag',
        email: 'fas fa-envelope',
        phone: 'fas fa-phone',
        position: 'fas fa-briefcase',
        sector: 'fas fa-building',
        department: 'fas fa-sitemap',
        matricula: 'fas fa-id-card',
        username: 'fas fa-user-circle',
        role: 'fas fa-shield-alt',
        completedAt: 'fas fa-check-circle'
    };
    return icons[field] || 'fas fa-info';
};

const formatFieldValue = (field, value) => {
    if (value === null || value === undefined || value === '') {
        return '<span class="empty-value">Não informado</span>';
    }

    // Handle special field types with proper formatting
    if (field.includes('Id')) {
        if (field === 'productId') {
            const product = products.value.find(p => p.id === value);
            return product ? `<span class="product-reference">${product.code} - ${product.name}</span>` : 
                   '<span class="error-value">Produto não encontrado</span>';
        } else if (field === 'responsibleId' || field === 'requesterId' || field === 'personId') {
            const person = people.value.find(p => p.id === value);
            return person ? `<span class="person-reference">${person.name} (${person.matricula || 'Sem matrícula'})</span>` : 
                   '<span class="error-value">Pessoa não encontrada</span>';
        }
    } else if (field === 'date' || field === 'completedAt' || field === 'createdAt' || field === 'updatedAt') {
        return `<span class="date-value">${formatDateTime(value)}</span>`;
    } else if (field === 'status') {
        const statusText = value === 'pending' ? 'Pendente' : 'Finalizada';
        const statusClass = value === 'pending' ? 'status-pending' : 'status-completed';
        return `<span class="status-badge ${statusClass}">${statusText}</span>`;
    } else if (field === 'role') {
        return `<span class="role-badge">${getRoleName(value)}</span>`;
    } else if (field === 'items') {
        return formatItemsDetailed(value);
    } else if (field === 'attachment') {
        return formatAttachment(value);
    }

    return `<span class="field-value">${String(value)}</span>`;
};

const formatItems = (items) => {
    if (!items || items.length === 0) {
        return '<span class="empty-value">Nenhum item</span>';
    }

    return items.map(item => {
        const productName = getProductName(item.productId);
        const productUnit = getProductUnit(item.productId);
        return `<div class="item-entry">
                    <strong>${item.quantity}</strong> ${productUnit} de 
                    <span class="product-name">${productName}</span>
                </div>`;
    }).join('');
};

const formatAttachment = (attachment) => {
    if (!attachment) {
        return '<span class="empty-value">Nenhum anexo</span>';
    }

    const size = attachment.size ? (attachment.size / 1024).toFixed(1) + ' KB' : 'Tamanho desconhecido';
    let html = `<div class="attachment-info">
                    <i class="fas fa-paperclip"></i>
                    <strong>${attachment.name}</strong><br>
                    <span class="attachment-size">${size}</span>
                </div>`;

    if (attachment.data) {
        html += `<button onclick="window.__viewAttachment && window.__viewAttachment('${encodeURIComponent(JSON.stringify(attachment))}')" 
                        class="btn-view-attachment">
                    <i class="fas fa-eye"></i> Visualizar Anexo
                 </button>`;
    }

    return html;
};

const printAuditDetail = () => {
    const log = auditDetailModal.log;
    if (!log) return;

    const printWindow = window.open('', '_blank');
    const changesHtml = log.action === 'update' && log.data.before && log.data.after
        ? getFormattedChanges(log.data).map(change => `
            <div class="change-item">
                <h4>${change.label}</h4>
                <div class="change-comparison">
                    <div class="before">
                        <strong>Antes:</strong> ${change.before}
                    </div>
                    <div class="after">
                        <strong>Depois:</strong> ${change.after}
                    </div>
                </div>
            </div>
        `).join('')
        : '';

    const dataHtml = log.data && (log.data.after || log.data.before)
        ? getFormattedData(log.data).map(item => `
            <div class="data-item">
                <strong>${item.label}:</strong> ${item.value}
            </div>
        `).join('')
        : '';

    const html = `
        <html>
            <head>
                <title>Detalhes da Auditoria - ${log.id}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; line-height: 1.6; }
                    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #007bff; padding-bottom: 20px; }
                    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 30px; }
                    .info-item { padding: 10px; background: #f8f9fa; border-radius: 5px; }
                    .info-item strong { color: #495057; }
                    .change-item { margin-bottom: 20px; padding: 15px; background: #fff3cd; border-radius: 5px; }
                    .change-comparison { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 10px; }
                    .before { background: #ffebee; padding: 10px; border-radius: 4px; }
                    .after { background: #e8f5e8; padding: 10px; border-radius: 4px; }
                    .data-item { margin-bottom: 10px; padding: 8px; background: #e3f2fd; border-radius: 3px; }
                    .empty-value { color: #6c757d; font-style: italic; }
                    @media print { .no-print { display: none; } }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Detalhes da Auditoria</h1>
                    <p>Sistema de Almoxarifado - Registro ${log.id}</p>
                </div>

                <div class="info-grid">
                    <div class="info-item">
                        <strong>Data/Hora:</strong><br>
                        ${formatDateTime(log.timestamp)}
                    </div>
                    <div class="info-item">
                        <strong>Usuário:</strong><br>
                        ${getUserName(log.userId)}
                    </div>
                    <div class="info-item">
                        <strong>Ação:</strong><br>
                        ${getActionName(log.action)}
                    </div>
                    <div class="info-item">
                        <strong>Tipo:</strong><br>
                        ${getTypeName(log.type)}
                    </div>
                </div>

                <div class="info-item" style="margin-bottom: 30px;">
                    <strong>Descrição:</strong><br>
                    ${log.description}
                </div>

                ${changesHtml ? `<h2>Alterações Realizadas</h2>${changesHtml}` : ''}
                ${dataHtml ? `<h2>Dados do Registro</h2>${dataHtml}` : ''}

                <script>window.print();</script>
            </body>
        </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
};

// ===== FILE HANDLING =====
const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            forms.exit.attachment = {
                name: file.name,
                type: file.type,
                size: file.size,
                data: e.target.result
            };
        };
        reader.readAsDataURL(file);
    }
};

const removeAttachment = () => {
    forms.exit.attachment = null;
    const fileInput = document.getElementById('file-upload');
    if (fileInput) fileInput.value = '';
};

const viewAttachment = (exit) => {
    if (exit.attachment && exit.attachment.data) {
        const newWindow = window.open('', '_blank');
        
        if (exit.attachment.type.startsWith('image/')) {
            newWindow.document.write(`
                <html>
                    <head><title>${exit.attachment.name}</title></head>
                    <body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f0f0f0;">
                        <img src="${exit.attachment.data}" style="max-width:100%;max-height:100vh;" alt="${exit.attachment.name}">
                    </body>
                </html>
            `);
        } else if (exit.attachment.type === 'application/pdf') {
            newWindow.document.write(`
                <html>
                    <head><title>${exit.attachment.name}</title></head>
                    <body style="margin:0;">
                        <embed src="${exit.attachment.data}" type="application/pdf" width="100%" height="100%"/>
                    </body>
                </html>
            `);
        } else {
            // Download other file types
            const a = document.createElement('a');
            a.href = exit.attachment.data;
            a.download = exit.attachment.name;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            newWindow.close();
        }
        
        newWindow.document.close();
    }
};

// =========== Enhanced global attachment viewer ===============
window.__viewAttachment = (encoded) => {
    try {
        const file = JSON.parse(decodeURIComponent(encoded));
        if (file.data) {
            const newWindow = window.open('', '_blank');
            
            if (file.type.startsWith('image/')) {
                newWindow.document.write(`
                    <html>
                        <head><title>${file.name}</title></head>
                        <body style="margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;background:#f0f0f0;">
                            <img src="${file.data}" style="max-width:100%;max-height:100vh;" alt="${file.name}">
                        </body>
                    </html>
                `);
            } else if (file.type === 'application/pdf') {
                newWindow.document.write(`
                    <html>
                        <head><title>${file.name}</title></head>
                        <body style="margin:0;">
                            <embed src="${file.data}" type="application/pdf" width="100%" height="100%"/>
                        </body>
                    </html>
                `);
            } else {
                // Download other file types
                const a = document.createElement('a');
                a.href = file.data;
                a.download = file.name;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                newWindow.close();
            }
            
            newWindow.document.close();
        }
    } catch (err) {
        alert("Erro ao exibir o arquivo: " + err.message);
    }
};

// ===== CONFIRM ACTIONS =====
const confirmAction = () => {
    if (confirmDialog.action) {
        confirmDialog.action();
    }
};

// ===== INITIALIZATION =====
const initializeSystem = () => {
    products.value = storage.get('products', []);
    entries.value = storage.get('entries', []);
    exits.value = storage.get('exits', []);
    people.value = storage.get('people', []);
    users.value = storage.get('users', []);
    auditLogs.value = storage.get('auditLogs', []);

    const savedUser = storage.get('currentUser', null);
    if (savedUser) {
        currentUser.value = savedUser;
        isAuthenticated.value = true;
    }

    if (users.value.length === 0) {
        const adminPerson = {
            id: generateId(),
            name: 'Administrador',
            matricula: '',
            email: 'admin@sistema.com',
            phone: '',
            position: 'Administrador do Sistema',
            sector: '',
            department: 'TI'
        };

        const adminUser = {
            id: generateId(),
            username: 'admin',
            password: 'admin',
            personId: adminPerson.id,
            role: 'master',
            lastLogin: null
        };

        people.value.push(adminPerson);
        users.value.push(adminUser);

        storage.set('people', people.value);
        storage.set('users', users.value);

        addAuditLog('create', 'system', 'Sistema inicializado com usuário administrador padrão');
    }

    // Initialize charts after data load
    // setTimeout(() => updateCharts(), 100);
};

// ===== COMPUTED PROPERTIES =====

// ===== VUE APP =====
createApp({
    setup() {
        onMounted(() => {
            initializeSystem();
        });

        return {
            // Authentication
            isAuthenticated,
            currentUser,
            currentUserName,
            hasPermission,
            login,
            logout,

            // Navigation
        sidebarCollapsed,
        isMobileSidebarOpen,
        activeView,
        userMenuOpen,
        notification,
            setActiveView,
            toggleSidebar,
            toggleUserMenu,

            // Data
            products,
            entries,
            exits,
            people,
            users,
            auditLogs,

            // Computed
            filteredProducts,
            filteredEntries,
            filteredPeople,
            pendingExits,
            completedExits,
            filteredPendingExits,
            filteredCompletedExits,
            lowStockProducts,
            criticalStockProducts,
            zeroStockProducts,
            recentMovements,
            productsWithStock,
            availablePeople,
            filteredAuditLogs,
            hasActiveFilters,
            paginatedAuditLogs,
            totalAuditPages,
            expirationFilterDays,
            expiringEntries,

            // Dashboard filters
            dashboardFilters,
            filteredDashboardProducts,
            dashboardCategories,
            dashboardTopN,
            exportDashboardCSV,

            // UI State
            notification,
            notificationIcon,
            showNotification,
            hideNotification,
            modal,
            modalTitle,
            modalIcon,
            confirmDialog,
            searchTerms,
            exitTab,
            showAddItemForm,
            newExitItem,
            auditFilters,
            reportFilters,

            // Forms
            loginForm,
            forms,

            // Modal management
            openModal,
            closeModal,

            // CRUD operations
            saveProduct,
            editProduct,
            deleteProduct,
            saveEntry,
            editEntry,
            viewEntry,
            deleteEntry,
            saveExit,
            editExit,
            viewExit,
            completeExit,
            deleteExit,
            printExit,
            addExitItem,
            cancelAddItem,
            confirmAddItem,
            removeExitItem,
            savePerson,
            editPerson,
            deletePerson,
            saveUser,
            editUser,
            deleteUser,

            // Exits advanced
            exitsFilters,
            filteredOpenExits,
            filteredPendingSignatureExits,
            filteredPendingDeliveryExits,
            filteredCanceledExits,
            filteredAllExits,
            clearExitFilters,
            getPeopleSector,
            getExitStatusName,
            signExit,
            markPendingDelivery,

            // Product history & units
            UNITS,
            productHistoryModal,
            viewProductHistory,
            closeProductHistory,
            printProductHistory,

            // Proof modal
            proofModal,
            viewProof,
            closeProofModal,

            // File handling
            handleFileUpload,
            removeAttachment,
            viewAttachment,

            // Reports
            generateReport,
            generateFilteredReport,
            getFilteredReportData,
            exportReportCSV,
            clearReportFilters,
            updateCharts,
            availableYears,

            // Audit exports & storage maintenance
            exportAudit,
            normalizeStorage,

            // Audit
            viewAuditDetails,
            closeAuditDetail,
            compareChanges,
            closeChangesModal,
            printAuditDetail,
            clearAuditFilters,
            clearAuditHistory,

            // Enhanced audit system
            auditDetailModal,
            changesModal,
            currentAuditPage,

            // Enhanced audit functions
            getActionIcon,
            getTypeIcon,
            formatAuditTime,

            // Dashboard helpers
            clearDashboardFilters,

            // Helpers
            formatDate,
            formatDateTime,
            createDateTime,
            getProductName,
            getProductUnit,
            getProductStock,
            getPersonName,
            getUserName,
            getRoleName,
            getActionName,
            getTypeName,
            getFormattedChanges,
            getFormattedData,
            formatItems,
            formatAttachment,
            getFieldLabel,
            getFieldIcon,
            formatFieldValue,

            // Confirm actions
            confirmAction
        };
    }
}).mount('#app');