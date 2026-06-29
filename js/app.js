// State
let tasks = JSON.parse(localStorage.getItem('taskflow_tasks')) || [];
let currentFilter = 'all';
let currentPriorityFilter = 'all';
let currentCategoryFilter = null;
let editingTaskId = null;
let notifiedTasks = JSON.parse(localStorage.getItem('taskflow_notified')) || [];

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    updateGreeting();
    updateDateDisplay();
    renderTasks();
    updateStats();
    updateBadges();
    loadTheme();
    initHamburgerMenu();
    
    // Set default date in modal
    document.getElementById('task-date').valueAsDate = new Date();

    // Request notification permission on mobile
    requestNotificationPermission();

    // Check for upcoming tasks every 30 seconds (faster on mobile)
    checkUpcomingTasks();
    setInterval(checkUpcomingTasks, 30000);
});

// Request notification permission
function requestNotificationPermission() {
    if ('Notification' in window) {
        if (Notification.permission === 'default') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    showToast('success', 'Notifications Enabled', 'You will receive task reminders');
                }
            });
        }
    }
}

// Hamburger Menu
function initHamburgerMenu() {
    const hamburger = document.getElementById('hamburger');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (!hamburger) return;

    hamburger.addEventListener('click', () => {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
    });

    overlay.addEventListener('click', () => {
        sidebar.classList.remove('active');
        overlay.classList.remove('active');
    });

    // Close sidebar when a nav item is clicked
    document.querySelectorAll('.nav-item, .theme-toggle').forEach(item => {
        item.addEventListener('click', () => {
            sidebar.classList.remove('active');
            overlay.classList.remove('active');
        });
    });
}

// Notifications for Upcoming Tasks
function checkUpcomingTasks() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    tasks.forEach(task => {
        if (task.completed) return;

        const taskDate = new Date(task.date);
        taskDate.setHours(0, 0, 0, 0);
        
        const daysUntilDue = Math.floor((taskDate - today) / (1000 * 60 * 60 * 24));
        
        // Check if task is due within 1 day and hasn't been notified yet
        if (daysUntilDue >= 0 && daysUntilDue <= 1 && !notifiedTasks.includes(task.id)) {
            sendTaskNotification(task, daysUntilDue);
            notifiedTasks.push(task.id);
            localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
        }
    });
}

function sendTaskNotification(task, daysUntilDue) {
    let message = '';
    
    if (daysUntilDue === 0) {
        message = `"${task.title}" is due today!`;
    } else if (daysUntilDue === 1) {
        message = `"${task.title}" is due tomorrow!`;
    }

    // Try browser notification first
    if ('Notification' in window && Notification.permission === 'granted') {
        try {
            new Notification('TaskFlow - Task Due Soon', {
                body: message,
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect fill="%236366f1" width="40" height="40" rx="8"/><path fill="white" d="M12 20l4 4 12-12" stroke="white" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
                badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="%236366f1" d="M20 0a20 20 0 1 1 0 40A20 20 0 0 1 20 0z"/></svg>',
                tag: `task-${task.id}`,
                requireInteraction: daysUntilDue === 0
            });
        } catch (e) {
            // Fallback to toast if notification fails
            showToast('info', 'Task Due Soon!', message);
        }
    } else {
        // Always show toast as well (mobile compatibility)
        showToast('info', 'Task Due Soon!', message);
    }
}

// Reset notifications at midnight
function resetDailyNotifications() {
    const lastReset = localStorage.getItem('taskflow_last_reset');
    const today = new Date().toDateString();
    
    if (lastReset !== today) {
        notifiedTasks = [];
        localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
        localStorage.setItem('taskflow_last_reset', today);
    }
}

// Run reset check on page load
resetDailyNotifications();

// Theme
function loadTheme() {
    const theme = localStorage.getItem('taskflow_theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    updateThemeIcon(theme);
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('taskflow_theme', next);
    updateThemeIcon(next);
}

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-icon');
    const text = document.getElementById('theme-text');
    if (theme === 'dark') {
        icon.className = 'fas fa-sun';
        text.textContent = 'Light Mode';
    } else {
        icon.className = 'fas fa-moon';
        text.textContent = 'Dark Mode';
    }
}

// Greeting
function updateGreeting() {
    const hour = new Date().getHours();
    let greeting = 'Good Morning!';
    if (hour >= 12 && hour < 17) greeting = 'Good Afternoon!';
    else if (hour >= 17) greeting = 'Good Evening!';
    document.getElementById('greeting').textContent = greeting;
}

function updateDateDisplay() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('date-display').textContent = new Date().toLocaleDateString('en-US', options);
}

// Filters
function setFilter(filter) {
    currentFilter = filter;
    currentCategoryFilter = null;
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    document.querySelector(`[data-filter="${filter}"]`)?.classList.add('active');
    updateSectionTitle();
    renderTasks();
}

function setCategoryFilter(category) {
    currentCategoryFilter = category;
    currentFilter = 'category';
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    event.currentTarget.classList.add('active');
    updateSectionTitle();
    renderTasks();
}

function setPriorityFilter(priority) {
    currentPriorityFilter = priority;
    document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-priority="${priority}"]`)?.classList.add('active');
    renderTasks();
}

function updateSectionTitle() {
    const titles = {
        'all': 'All Tasks',
        'today': "Today's Tasks",
        'upcoming': 'Upcoming Tasks',
        'completed': 'Completed Tasks',
        'category': currentCategoryFilter ? currentCategoryFilter.charAt(0).toUpperCase() + currentCategoryFilter.slice(1) + ' Tasks' : 'All Tasks'
    };
    document.getElementById('section-title').textContent = titles[currentFilter] || 'All Tasks';
}

// Search
function searchTasks() {
    renderTasks();
}

// Task Management
function getFilteredTasks() {
    let filtered = [...tasks];
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Apply filter
    switch (currentFilter) {
        case 'today':
            filtered = filtered.filter(t => {
                const d = new Date(t.date);
                d.setHours(0, 0, 0, 0);
                return d.getTime() === today.getTime() && !t.completed;
            });
            break;
        case 'upcoming':
            filtered = filtered.filter(t => {
                const d = new Date(t.date);
                d.setHours(0, 0, 0, 0);
                return d > today && !t.completed;
            });
            break;
        case 'completed':
            filtered = filtered.filter(t => t.completed);
            break;
        case 'category':
            filtered = filtered.filter(t => t.category === currentCategoryFilter);
            break;
        default:
            filtered = filtered.filter(t => !t.completed);
            // Also show completed at bottom for 'all'
            const completed = tasks.filter(t => t.completed);
            if (currentFilter === 'all') filtered = [...filtered, ...completed];
    }

    // Apply priority filter
    if (currentPriorityFilter !== 'all') {
        filtered = filtered.filter(t => t.priority === currentPriorityFilter);
    }

    // Apply search
    if (searchTerm) {
        filtered = filtered.filter(t =>
            t.title.toLowerCase().includes(searchTerm) ||
            (t.description && t.description.toLowerCase().includes(searchTerm))
        );
    }

    // Sort: pending first, then by date, then by priority
    return filtered.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const dateA = new Date(a.date);
        const dateB = new Date(b.date);
        if (dateA.getTime() !== dateB.getTime()) return dateA - dateB;
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
}

function renderTasks() {
    const list = document.getElementById('task-list');
    const filtered = getFilteredTasks();

    if (filtered.length === 0) {
        list.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-state-icon">
                            <i class="fas fa-clipboard-check"></i>
                        </div>
                        <h3>No tasks found</h3>
                        <p>Get started by adding your first task above</p>
                    </div>
                `;
        return;
    }

    list.innerHTML = filtered.map(task => {
        const isOverdue = !task.completed && new Date(task.date) < new Date(new Date().setHours(0, 0, 0, 0));
        const dateStr = formatDate(task.date);
        const priorityIcon = { high: 'fa-arrow-up', medium: 'fa-minus', low: 'fa-arrow-down' };

        return `
                    <div class="task-item ${task.completed ? 'completed' : ''}" data-id="${task.id}">
                        <div class="task-checkbox ${task.completed ? 'checked' : ''}" onclick="toggleComplete('${task.id}')">
                            <i class="fas fa-check"></i>
                        </div>
                        <div class="task-content">
                            <div class="task-text">${escapeHtml(task.title)}</div>
                            <div class="task-meta">
                                <span class="task-tag tag-${task.category}">${task.category}</span>
                                <span class="task-priority priority-${task.priority}">
                                    <i class="fas ${priorityIcon[task.priority]}"></i>
                                    ${task.priority}
                                </span>
                                <span class="task-date ${isOverdue ? 'overdue' : ''}">
                                    <i class="fas fa-calendar"></i>
                                    ${isOverdue ? 'Overdue: ' : ''}${dateStr}
                                </span>
                            </div>
                        </div>
                        <div class="task-actions">
                            <button class="action-btn" onclick="editTask('${task.id}')" title="Edit">
                                <i class="fas fa-pen"></i>
                            </button>
                            <button class="action-btn delete" onclick="deleteTask('${task.id}')" title="Delete">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </div>
                `;
    }).join('');
}

function formatDate(dateStr) {
    const date = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    date.setHours(0, 0, 0, 0);

    if (date.getTime() === today.getTime()) return 'Today';
    if (date.getTime() === tomorrow.getTime()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Quick Add
function handleQuickAdd(event) {
    if (event.key === 'Enter') quickAddTask();
}

function quickAddTask() {
    const input = document.getElementById('quick-add-input');
    const title = input.value.trim();
    if (!title) return;

    const task = {
        id: Date.now().toString(),
        title: title,
        description: '',
        date: new Date().toISOString().split('T')[0],
        priority: document.getElementById('quick-priority').value,
        category: document.getElementById('quick-category').value,
        completed: false,
        createdAt: new Date().toISOString()
    };

    tasks.push(task);
    saveTasks();
    input.value = '';
    renderTasks();
    updateStats();
    updateBadges();
    
    // Show toast and trigger notification immediately if due today
    showToast('success', 'Task Added', 'Your new task has been created successfully');
    
    // Check if task is due today and send immediate notification
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const taskDate = new Date(task.date);
    taskDate.setHours(0, 0, 0, 0);
    
    if (taskDate.getTime() === today.getTime()) {
        setTimeout(() => {
            sendTaskNotification(task, 0);
            notifiedTasks.push(task.id);
            localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
        }, 500);
    }
}

// Modal
function openModal(taskId = null) {
    editingTaskId = taskId;
    const modal = document.getElementById('modal');
    const title = document.getElementById('modal-title');
    const submit = document.getElementById('modal-submit');
    const dateInput = document.getElementById('task-date');

    if (taskId) {
        const task = tasks.find(t => t.id === taskId);
        title.textContent = 'Edit Task';
        submit.textContent = 'Update Task';
        document.getElementById('task-id').value = task.id;
        document.getElementById('task-title').value = task.title;
        document.getElementById('task-desc').value = task.description || '';
        document.getElementById('task-date').value = task.date;
        document.getElementById('task-priority').value = task.priority;
        document.getElementById('task-category').value = task.category;
        // Allow editing past dates
        dateInput.removeAttribute('min');
    } else {
        title.textContent = 'Add New Task';
        submit.textContent = 'Add Task';
        document.getElementById('task-form').reset();
        document.getElementById('task-id').value = '';
        
        // Set today as default date
        const today = new Date();
        document.getElementById('task-date').valueAsDate = today;
        
        // Prevent selecting dates before today
        const minDate = today.toISOString().split('T')[0];
        dateInput.setAttribute('min', minDate);
    }

    modal.classList.add('active');
}

function closeModal() {
    document.getElementById('modal').classList.remove('active');
    editingTaskId = null;
}

function handleFormSubmit(event) {
    event.preventDefault();

    const title = document.getElementById('task-title').value.trim();
    const description = document.getElementById('task-desc').value.trim();
    const date = document.getElementById('task-date').value;
    const priority = document.getElementById('task-priority').value;
    const category = document.getElementById('task-category').value;

    if (editingTaskId) {
        const task = tasks.find(t => t.id === editingTaskId);
        task.title = title;
        task.description = description;
        task.date = date;
        task.priority = priority;
        task.category = category;
        showToast('info', 'Task Updated', 'Your task has been updated successfully');
    } else {
        const task = {
            id: Date.now().toString(),
            title,
            description,
            date,
            priority,
            category,
            completed: false,
            createdAt: new Date().toISOString()
        };
        tasks.push(task);
        showToast('success', 'Task Added', 'Your new task has been created successfully');
        
        // Check if task is due today and send immediate notification
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const taskDate = new Date(task.date);
        taskDate.setHours(0, 0, 0, 0);
        
        if (taskDate.getTime() === today.getTime()) {
            setTimeout(() => {
                sendTaskNotification(task, 0);
                notifiedTasks.push(task.id);
                localStorage.setItem('taskflow_notified', JSON.stringify(notifiedTasks));
            }, 500);
        }
    }

    saveTasks();
    closeModal();
    renderTasks();
    updateStats();
    updateBadges();
}

// Task Actions
function toggleComplete(id) {
    const task = tasks.find(t => t.id === id);
    task.completed = !task.completed;
    saveTasks();
    renderTasks();
    updateStats();
    updateBadges();

    if (task.completed) {
        showToast('success', 'Task Completed', 'Great job! Keep it up!');
    }
}

function editTask(id) {
    openModal(id);
}

function deleteTask(id) {
    const item = document.querySelector(`[data-id="${id}"]`);
    item.classList.add('removing');

    setTimeout(() => {
        tasks = tasks.filter(t => t.id !== id);
        notifiedTasks = notifiedTasks.filter(notifiedId => notifiedId !== id);
        saveTasks();
        renderTasks();
        updateStats();
        updateBadges();
        showToast('error', 'Task Deleted', 'Task has been removed from your list');
    }, 300);
}

// Stats & Badges
function updateStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    document.getElementById('stat-total').textContent = tasks.length;
    document.getElementById('stat-pending').textContent = tasks.filter(t => !t.completed).length;
    document.getElementById('stat-completed').textContent = tasks.filter(t => t.completed).length;
    document.getElementById('stat-overdue').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return !t.completed && d < today;
    }).length;
}

function updateBadges() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    document.getElementById('badge-all').textContent = tasks.filter(t => !t.completed).length;
    document.getElementById('badge-today').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return d.getTime() === today.getTime() && !t.completed;
    }).length;
    document.getElementById('badge-upcoming').textContent = tasks.filter(t => {
        const d = new Date(t.date);
        d.setHours(0, 0, 0, 0);
        return d > today && !t.completed;
    }).length;
    document.getElementById('badge-completed').textContent = tasks.filter(t => t.completed).length;
}

// Storage
function saveTasks() {
    localStorage.setItem('taskflow_tasks', JSON.stringify(tasks));
}

// Toast
function showToast(type, title, message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const iconMap = { success: 'fa-check', error: 'fa-trash', info: 'fa-bell' };

    toast.innerHTML = `
                <div class="toast-icon"><i class="fas ${iconMap[type]}"></i></div>
                <div class="toast-content">
                    <div class="toast-title">${title}</div>
                    <div class="toast-message">${message}</div>
                </div>
            `;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(20px)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Close modal on overlay click
document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target === document.getElementById('modal')) closeModal();
});

// Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeModal();
});