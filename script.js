document.addEventListener('DOMContentLoaded', () => {
    // --- Global Variables & Constants ---
    const apiBaseUrl = 'http://localhost:3000/api';
    let currentEditData = { resource: null, id: null };
    const { jsPDF } = window.jspdf;

    // --- DOM Element References ---
    const body = document.body;
    const signinForm = document.getElementById('signinForm');
    const logoutBtn = document.getElementById('logout-btn');
    const navLinks = document.querySelectorAll('.nav-link');
    const pages = document.querySelectorAll('.page-content');
    const tableBodies = {
        orders: document.getElementById('ordersTable').querySelector('tbody'),
        products: document.getElementById('productTable').querySelector('tbody'),
        categories: document.getElementById('categoryTable').querySelector('tbody'),
        customers: document.getElementById('customersTable').querySelector('tbody'),
        receipts: document.getElementById('receiptTable').querySelector('tbody')
    };
    const modals = {
        addCategory: document.getElementById('addCategoryModal'),
        editCategory: document.getElementById('editCategoryModal'),
        addCustomer: document.getElementById('addCustomerModal'),
        editCustomer: document.getElementById('editCustomerModal'),
        addProduct: document.getElementById('addProductModal'),
        editProduct: document.getElementById('editProductModal'),
        addOrder: document.getElementById('addOrderModal'),
        viewOrder: document.getElementById('viewOrderModal'),
        addReceipt: document.getElementById('addReceiptModal')
    };

    // --- API Communication ---
    async function apiRequest(endpoint, method = 'GET', body = null) {
        try {
            const options = {
                method,
                headers: { 'Content-Type': 'application/json' }
            };
            if (body) {
                options.body = JSON.stringify(body);
            }
            const response = await fetch(`${apiBaseUrl}/${endpoint}`, options);
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }
            if (response.status === 204) return { success: true }; // Success, no content to parse
            return response.json(); // Success, with JSON content
        } catch (error) {
            console.error(`API request failed for ${method} ${endpoint}:`, error);
            alert(`An error occurred: ${error.message}. Check the console for details.`);
            return null;
        }
    }
    
    // --- Render Functions ---
    const renderTable = (data, tableBody, renderRow) => {
        if (!data) return;
        tableBody.innerHTML = '';
        data.forEach(item => {
            const row = tableBody.insertRow();
            row.innerHTML = renderRow(item);
        });
        updateDashboardCounts();
    };

    const renderOrders = item => `<td>${item.id}</td><td>${item.customer}</td><td>${new Date(item.order_date).toLocaleDateString()}</td><td>${item.status}</td><td>$${parseFloat(item.total).toFixed(2)}</td><td><button class="btn-action view" data-id="${item.id}" data-resource="orders">View</button><button class="btn-action delete" data-id="${item.id}" data-resource="orders">Delete</button></td>`;
    const renderProducts = item => `<td>${item.id}</td><td>${item.name}</td><td>${item.category}</td><td>${item.stock}</td><td>$${parseFloat(item.price).toFixed(2)}</td><td><button class="btn-action edit" data-id="${item.id}" data-resource="products">Edit</button><button class="btn-action delete" data-id="${item.id}" data-resource="products">Delete</button></td>`;
    const renderCategories = item => `<td>${item.id}</td><td>${item.name}</td><td>${item.description}</td><td><button class="btn-action edit" data-id="${item.id}" data-resource="categories">Edit</button><button class="btn-action delete" data-id="${item.id}" data-resource="categories">Delete</button></td>`;
    const renderCustomers = item => `<td>${item.id}</td><td>${item.name}</td><td>${item.contact}</td><td>${item.email}</td><td>${item.address}</td><td><button class="btn-action edit" data-id="${item.id}" data-resource="customers">Edit</button><button class="btn-action delete" data-id="${item.id}" data-resource="customers">Delete</button></td>`;
    const renderReceipts = item => `<td>${item.id}</td><td>${item.order_id}</td><td>${item.customer}</td><td>${new Date(item.receipt_date).toLocaleDateString()}</td><td>$${parseFloat(item.amount).toFixed(2)}</td><td><button class="btn-action print" data-id="${item.id}" data-resource="receipts">Print PDF</button><button class="btn-action delete" data-id="${item.id}" data-resource="receipts">Delete</button></td>`;

    // --- Data Loading ---
    async function loadAllData() {
        const resources = [
            { name: 'orders', render: renderOrders },
            { name: 'products', render: renderProducts },
            { name: 'categories', render: renderCategories },
            { name: 'customers', render: renderCustomers },
            { name: 'receipts', render: renderReceipts }
        ];
        await Promise.all(resources.map(async (res) => {
            const data = await apiRequest(res.name);
            renderTable(data, tableBodies[res.name], res.render);
        }));
    }
    
    // --- UI Logic (Sign-in, Navigation, Dashboard) ---
    function updateDashboardCounts() {
        document.getElementById('total-orders').textContent = `Total Orders: ${tableBodies.orders.rows.length}`;
        document.getElementById('total-products').textContent = `Total Products: ${tableBodies.products.rows.length}`;
        document.getElementById('total-categories').textContent = `Total Categories: ${tableBodies.categories.rows.length}`;
        document.getElementById('total-customers').textContent = `Registered Customers: ${tableBodies.customers.rows.length}`;
        document.getElementById('total-receipts').textContent = `Recent Receipts: ${tableBodies.receipts.rows.length}`;
    }

    function showPage(pageId) {
        pages.forEach(page => page.classList.remove('active'));
        navLinks.forEach(link => link.classList.remove('active'));
        const activePage = document.getElementById(pageId);
        const activeLink = document.querySelector(`.nav-link[href="#${pageId}"]`);
        if (activePage) activePage.classList.add('active');
        if (activeLink) activeLink.classList.add('active');
    }

    signinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        body.classList.add('app-active');
        showPage('dashboard');
        loadAllData();
    });

    logoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        body.classList.remove('app-active');
    });
    
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const pageId = link.getAttribute('href').substring(1);
            showPage(pageId);
        });
    });

    // --- Event Delegation for Action Buttons ---
    document.querySelector('.main-content').addEventListener('click', async (e) => {
        const target = e.target.closest('.btn-action');
        if (!target) return;
        
        const { id, resource } = target.dataset;
        
        if (target.classList.contains('delete')) await handleDelete(id, resource);
        if (target.classList.contains('edit')) await handleEdit(id, resource);
        if (target.classList.contains('view')) await handleView(id, resource);
        if (target.classList.contains('print')) await handlePrint(id, resource);
    });

    // --- Action Handlers ---
    async function handleDelete(id, resource) {
        if (!confirm(`Are you sure you want to delete this item from ${resource}?`)) return;
        const result = await apiRequest(`${resource}/${id}`, 'DELETE');
        // **FIX:** The result from a successful DELETE is { success: true }
        if (result && result.success) {
            await loadAllData();
        }
    }
    
    async function handleEdit(id, resource) {
        console.log(`EDIT action for resource: ${resource}, id: ${id}`);
        const itemData = await apiRequest(`${resource}/${id}`);
        if (!itemData) {
            alert(`Could not fetch details for item ${id}. See console for more information.`);
            return;
        }
        
        currentEditData = { resource, id };
        
        const resourceMap = {
            categories: 'Category',
            products: 'Product',
            customers: 'Customer'
        };
        const modalKey = `edit${resourceMap[resource]}`;
        const modal = modals[modalKey];
        if (!modal) {
            console.error(`Could not find a modal with key: ${modalKey}`);
            return;
        }
        
        const form = modal.querySelector('form');
        
        for (const key in itemData) {
            if (form.elements[key]) {
                const element = form.elements[key];
                if (element.type === 'date' && itemData[key]) {
                    element.value = new Date(itemData[key]).toISOString().split('T')[0];
                } else {
                    element.value = itemData[key];
                }
            }
        }
        modal.style.display = 'flex';
    }

    async function handleView(id, resource) {
        const itemData = await apiRequest(`${resource}/${id}`);
        if (!itemData) return;
        
        document.getElementById('viewOrderId').textContent = itemData.id;
        document.getElementById('viewOrderCustomer').textContent = itemData.customer;
        document.getElementById('viewOrderDate').textContent = new Date(itemData.order_date).toLocaleDateString();
        document.getElementById('viewOrderStatus').textContent = itemData.status;
        document.getElementById('viewOrderTotal').textContent = `$${parseFloat(itemData.total).toFixed(2)}`;
        modals.viewOrder.style.display = 'flex';
    }

    async function handlePrint(id, resource) {
        const receiptData = await apiRequest(`${resource}/${id}`);
        if (!receiptData) return;
        
        const doc = new jsPDF();
        doc.setFontSize(22).text("Receipt", 105, 20, { align: "center" });
        doc.setFontSize(12);
        doc.text(`Receipt ID: ${receiptData.id}`, 14, 40);
        doc.text(`Order ID: ${receiptData.order_id}`, 14, 48);
        doc.text(`Date: ${new Date(receiptData.receipt_date).toLocaleDateString()}`, 14, 56);
        doc.text(`Customer: ${receiptData.customer}`, 14, 64);
        doc.setLineWidth(0.5).line(14, 75, 196, 75);
        doc.setFontSize(16);
        doc.text("Total Amount:", 14, 85);
        doc.text(`$${parseFloat(receiptData.amount).toFixed(2)}`, 196, 85, { align: "right" });
        doc.line(14, 95, 196, 95);
        doc.setFontSize(10).text("Thank you for your business!", 105, 110, { align: "center" });
        doc.save(`Receipt-${receiptData.id}.pdf`);
    }

    // --- Form Submission Handlers ---
    async function handleFormSubmit(e, resource, isEdit = false) {
        e.preventDefault();
        const form = e.target;
        const formData = Object.fromEntries(new FormData(form).entries());
        const endpoint = isEdit ? `${resource}/${currentEditData.id}` : resource;
        const method = isEdit ? 'PUT' : 'POST';
        
        const result = await apiRequest(endpoint, method, formData);
        
        if (result) {
            form.closest('.modal').style.display = 'none';
            form.reset();
            await loadAllData();
        }
    }

    // Attach form submission listeners
    document.getElementById('addCategoryForm').addEventListener('submit', (e) => handleFormSubmit(e, 'categories'));
    document.getElementById('editCategoryForm').addEventListener('submit', (e) => handleFormSubmit(e, 'categories', true));
    document.getElementById('addCustomerForm').addEventListener('submit', (e) => handleFormSubmit(e, 'customers'));
    document.getElementById('editCustomerForm').addEventListener('submit', (e) => handleFormSubmit(e, 'customers', true));
    document.getElementById('addProductForm').addEventListener('submit', (e) => handleFormSubmit(e, 'products'));
    document.getElementById('editProductForm').addEventListener('submit', (e) => handleFormSubmit(e, 'products', true));
    document.getElementById('addOrderForm').addEventListener('submit', (e) => handleFormSubmit(e, 'orders'));
    document.getElementById('addReceiptForm').addEventListener('submit', (e) => handleFormSubmit(e, 'receipts'));

    // --- Initial Setup ---
    showPage('dashboard');
    
    // Close modals when clicking outside
    Object.values(modals).forEach(modal => {
        if(modal) {
            modal.addEventListener('click', (e) => { 
                if (e.target === modal) modal.style.display = 'none'; 
            });
        }
    });
});

